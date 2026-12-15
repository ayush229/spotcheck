import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { joinLines } from "@/lib/ingest/join-lines";
import { normalise } from "@/lib/ingest/normalise";
import { readHtml, readSheets, readSlides } from "@/lib/ingest/office";

const zip = (files: Record<string, string>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));

describe("spreadsheets", () => {
  it("reads shared strings, numbers, percentages, dates and sheet names", () => {
    const text = readSheets(
      zip({
        "xl/workbook.xml": '<workbook><sheets><sheet name="Costs &amp; dates" sheetId="1"/></sheets></workbook>',
        "xl/sharedStrings.xml": "<sst><si><t>Item</t></si><si><r><t>Die</t></r><r><t>sel</t></r></si></sst>",
        "xl/styles.xml": '<styleSheet><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="9"/></cellXfs></styleSheet>',
        "xl/worksheets/sheet1.xml":
          '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Amount</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>84100</v></c><c r="C2" s="1"><v>46371</v></c><c r="D2" s="2"><v>0.125</v></c><c r="E2"/></row></sheetData></worksheet>',
      }),
    );
    expect(text).toBe("## Costs & dates\n\nItem | Amount\nDiesel | 84100 | 2026-12-15 | 12.5%");
  });
});

describe("slides", () => {
  it("keeps slides in order past nine", () => {
    const slide = (t: string) => `<p:sld><a:p><a:r><a:t>${t}</a:t></a:r></a:p><a:p><a:r><a:t>Point</a:t></a:r></a:p></p:sld>`;
    const text = readSlides(
      zip({ "ppt/slides/slide10.xml": slide("Ten"), "ppt/slides/slide2.xml": slide("Two &lt;3") }),
    );
    expect(text).toBe("## Two <3\n\nPoint\n\n## Ten\n\nPoint");
  });
});

describe("web pages and email", () => {
  it("drops scripts and keeps structure", () => {
    const text = normalise(
      readHtml("<head><title>x</title></head><h1>Hi</h1><script>alert(1)</script><p>One&nbsp;two</p><ul><li>a</li></ul><table><tr><td>k</td><td>v</td></tr></table>"),
    );
    expect(text).toBe("# Hi\n\nOne two\n\n- a\nk | v");
  });
});

describe("clean-up", () => {
  it("removes Markdown marks but leaves arithmetic alone", () => {
    expect(normalise("**Total:** 3 * 4 * 5 is *sixty*. See [the file](http://x.y).")).toBe(
      "Total: 3 * 4 * 5 is sixty. See the file.",
    );
    expect(normalise("| a | b |\n|---|---|\n| 1 | 2 |")).toBe("a | b\n1 | 2");
  });
  it("joins lines a PDF broke, and only those", () => {
    const text = "The savings are calculated against last year's total, which was\nhigher than expected.\nNext steps";
    expect(joinLines(text)).toBe(
      "The savings are calculated against last year's total, which was higher than expected.\nNext steps",
    );
  });
});
