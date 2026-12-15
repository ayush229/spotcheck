// Runs the production build in a real browser against a stand-in for Claude.
// Usage: npm run build && npm run test:e2e
// Set E2E_DATABASE_URL to run against a Postgres server instead of the embedded database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { zipSync, strToU8 } from "fflate";
import { startFakeClaude } from "./fake-claude.mjs";

const PORT = 3100;
const base = `http://localhost:${PORT}`;
const shots = process.env.E2E_SHOTS;
const data = mkdtempSync(path.join(tmpdir(), "spotcheck-e2e-"));
const claude = await startFakeClaude(4010);

const command = process.env.E2E_SERVER?.split(" ") ?? ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)];
const server = spawn(process.execPath, command, {
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: "production",
    APP_URL: base,
    APP_SECRET: "e2e-secret-that-is-long-enough-to-pass-0123456789",
    DATABASE_URL: process.env.E2E_DATABASE_URL ?? "",
    PGLITE_DIR: data,
    ANTHROPIC_API_KEY: "",
    ANTHROPIC_BASE_URL: "http://localhost:4010",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

const DOCUMENT = `# Harbour kiosk proposal

The kiosk sold 4,800 coffees in May, our best month so far. Each cup costs us 90 cents and sells for $3.50.

The ferry terminal handles two million passengers a year, and most of them walk past the empty unit by gate four. Our queue reaches the doors on most mornings, and staff tell us that people give up and leave.

We should open a second kiosk in August. The unit is free from the first of the month, and the port has offered us the same terms as the current one. Two of our baristas have asked for more hours and could run it between them on weekdays, with help at weekends from the main shop on Quay Street.

The current kiosk opens at six and closes at three. We'd keep the same hours at the new one for the first season, then look again at whether the evening sailings make a later close worthwhile. Nothing else about the menu or the prices would change.`;

const TILL = "Till report\nCoffees sold in May: 3,900\nCost per cup: $0.90\nPrice per cup: $3.50";

let passed = 0;
const step = async (name, work) => {
  await work();
  passed++;
  console.log(`  ok  ${name}`);
};
const until = async (check, what, ms = 20_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${what}`);
};

let browser;
try {
  await until(async () => (await fetch(`${base}/api/health`).catch(() => null))?.ok, "the server", 40_000);
  browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const watch = (p) => {
    p.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    p.on("pageerror", (e) => consoleErrors.push(e.message));
  };
  watch(page);
  const snap = async (name) => shots && (await page.screenshot({ path: path.join(shots, `${name}.png`) }));
  const email = "robin@example.com";
  const password = "a-long-enough-password";
  const signUp = async (p, name, address) => {
    await p.goto(`${base}/sign-up`, { waitUntil: "networkidle" });
    await p.getByLabel("Name").fill(name);
    await p.getByLabel("Work email").fill(address);
    await p.getByLabel("Password", { exact: true }).fill(password);
    await p.getByRole("button", { name: "Create account" }).click();
    await p.waitForURL(`${base}/app`);
  };

  await step("signed-out visitors are sent to sign in, and back again afterwards", async () => {
    await page.goto(`${base}/app/practice`);
    assert.match(page.url(), /\/sign-in\?next=%2Fapp%2Fpractice/);
    assert.equal((await fetch(`${base}/api/account/export`)).status, 401);
  });

  await step("security headers are set and scripts need a nonce", async () => {
    const response = await fetch(base);
    const policy = response.headers.get("content-security-policy");
    assert.match(policy, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    assert.doesNotMatch(policy, /unsafe-eval/);
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("x-powered-by"), null);
  });

  await step("a new account starts with the example review", async () => {
    await signUp(page, "Robin Vale", email);
    await page.getByRole("link", { name: /Moving our delivery fleet/ }).waitFor();
  });

  await step("a bad key is refused and a good one is stored", async () => {
    await page.goto(`${base}/app/settings`, { waitUntil: "networkidle" });
    await page.getByLabel("API key").fill("sk-ant-rejected-000000000000000000000000");
    await page.getByRole("button", { name: "Connect Claude" }).click();
    await page.getByText("Claude rejected the API key").waitFor();
    await page.getByLabel("API key").fill("sk-ant-test-0000000000000000000000001234");
    await page.getByRole("button", { name: "Connect Claude" }).click();
    await page.getByText("using the key sk-ant-…1234").waitFor();
  });

  let reviewUrl;
  await step("a document and sources go in, including a Word file and a photo", async () => {
    await page.goto(`${base}/app/new`, { waitUntil: "networkidle" });
    const paragraphs = DOCUMENT.split("\n\n").map((p) =>
      p.startsWith("# ")
        ? `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${p.slice(2)}</w:t></w:r></w:p>`
        : `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`,
    );
    const docx = zipSync({
      "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
      "_rels/.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
      "word/document.xml": strToU8(`<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join("")}</w:body></w:document>`),
    });
    const files = page.locator("input[type=file]");
    await files.nth(0).setInputFiles({ name: "Kiosk proposal.docx", mimeType: "application/octet-stream", buffer: Buffer.from(docx) });
    await page.getByText("Kiosk proposal.docx").waitFor();
    const printer = await context.newPage();
    await printer.setContent(TILL.split("\n").map((l) => `<p>${l}</p>`).join("") + "<p>Printed from the register at the end of the month.</p>");
    const till = await printer.pdf();
    await printer.close();
    const photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#fff" } }).png().toBuffer();
    await files.nth(2).setInputFiles([
      { name: "till.pdf", mimeType: "application/pdf", buffer: till },
      { name: "note.png", mimeType: "image/png", buffer: photo },
    ]);
    await page.getByRole("button", { name: "Remove note.png" }).waitFor();
    await page.getByLabel("What do you have to decide?").fill("Whether to open a second kiosk");
    await page.getByLabel("Who sent it?").fill("Dana Whitlock");
    await snap("composer");
    claude.state.failPanelOnce = true;
    await page.getByRole("button", { name: "Start the review" }).click();
    await page.waitForURL("**/app/reviews/**");
    reviewUrl = page.url();
  });

  await step("a failure part way is explained, and a retry keeps the finished work", async () => {
    await page.getByText("run out of credit").waitFor({ timeout: 30_000 });
    const before = claude.state.requests.length;
    await page.getByRole("button", { name: "Try again" }).click();
    await until(() => page.getByRole("button", { name: "Sign off" }).isEnabled(), "the retry to finish", 30_000);
    await page.getByRole("heading", { name: /Check these in 10 min/ }).waitFor();
    assert.equal(claude.state.requests.length - before, 1, "only the failed reader should run again");
    await snap("review");
  });

  const open = async (statement) => {
    await page.getByRole("tab", { name: "Checklist" }).click().catch(() => {});
    await page.getByRole("button", { name: new RegExp(`^.*${statement}`) }).first().click();
  };

  await step("the source comes before the verdict, and the verdict after a decision", async () => {
    await open("May sales were 4,800");
    await page.getByText("Coffees sold in May: 3,900").first().waitFor();
    assert.equal(await page.getByText("Contradicted").count(), 0);
    await page.getByRole("button", { name: "I doubt it" }).click();
    await page.getByText("Contradicted").waitFor();
    await page.getByText("Your first call matches the evidence.").waitFor();
    await page.getByRole("button", { name: "Ask the author" }).click();
    await page.getByRole("button", { name: "Back" }).click();
  });

  await step("a verdict with no citation behind it isn't believed", async () => {
    await open("Open a second kiosk in August");
    await page.getByRole("button", { name: "Can’t tell" }).click();
    await page.getByText("Not verified").waitFor();
    await page.getByRole("button", { name: "Back" }).click();
  });

  await step("public facts are looked up on the web, across a paused turn", async () => {
    await open("two million passengers");
    await page.getByRole("link", { name: /Port annual report/ }).waitFor();
    await page.getByRole("button", { name: "It holds" }).click();
    await page.getByText("Only partly backed").waitFor();
    await page.getByRole("button", { name: "Accept it" }).click();
    await page.getByRole("button", { name: "Back" }).click();
  });

  await step("decisions survive a reload", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("2 of 3 done").waitFor();
  });

  await step("questions become one message, and Claude can rewrite it", async () => {
    await page.getByRole("tab", { name: /Reply/ }).click();
    assert.match(await page.getByRole("textbox", { name: "Message" }).inputValue(), /Hi Dana,[\s\S]*3,900/);
    await page.getByRole("button", { name: "Shorter" }).click();
    await until(async () => (await page.getByRole("textbox", { name: "Subject" }).inputValue()) === "Quick questions", "the rewrite");
  });

  await step("signing off makes a receipt that can be shared and withdrawn", async () => {
    await page.getByRole("button", { name: "Sign off" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign off" }).click();
    await page.waitForURL("**/receipt");
    await page.getByText("2 of 4").waitFor();
    await page.getByRole("button", { name: "Share" }).click();
    await page.getByLabel("Link is off").click();
    await page.getByRole("button", { name: "Copy link" }).waitFor();
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "Copy link" }).click();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    const stranger = await browser.newContext();
    const visitor = await stranger.newPage();
    assert.equal((await visitor.goto(url)).status(), 200);
    await visitor.getByText("Robin Vale").waitFor();
    await page.getByLabel("Link is on").click();
    await page.getByText("Link is off").waitFor();
    assert.equal((await visitor.goto(url)).status(), 404);
    await stranger.close();
    await page.keyboard.press("Escape");
  });

  await step("a signed review is locked", async () => {
    await page.goto(reviewUrl, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "View receipt" }).waitFor();
    await open("A cup costs 90 cents").catch(() => {});
    await page.getByRole("button", { name: /claims? you can skip/ }).click();
    await page.getByRole("button", { name: /A cup costs 90 cents/ }).click();
    assert.equal(await page.getByRole("button", { name: "Accept it" }).isDisabled(), true);
  });

  await step("another account can't see it", async () => {
    const other = await browser.newContext();
    const intruder = await other.newPage();
    await signUp(intruder, "Alex Frost", "alex@example.com");
    const cookies = (await other.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const leaked = await (await intruder.goto(reviewUrl)).text();
    assert.doesNotMatch(leaked, /Harbour|coffees|Dana/);
    await intruder.getByRole("heading", { name: /nothing at this address/ }).waitFor();
    const id = reviewUrl.split("/").at(-1);
    assert.equal((await fetch(`${base}/api/reviews/${id}/stream`, { headers: { cookie: cookies } })).status, 404);
    const crossSite = await fetch(`${base}/api/extract`, {
      method: "POST",
      headers: { cookie: cookies, origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    });
    assert.equal(crossSite.status, 403);
    await other.close();
  });

  await step("a draft gets its reading cost and a one-page version", async () => {
    await page.goto(`${base}/app/new`, { waitUntil: "networkidle" });
    await page.getByRole("radio", { name: "My own draft" }).click();
    await page.getByLabel("Document", { exact: true }).fill(DOCUMENT);
    await page.getByRole("button", { name: "Check my draft" }).click();
    await page.getByText(/This would cost your reader \d+ minutes?/).waitFor({ timeout: 30_000 });
    await page.getByText("[add source]").waitFor();
    await snap("draft");
  });

  await step("practice hides mistakes, keeps the answers back, then scores", async () => {
    await page.goto(`${base}/app/practice`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Office move proposal/ }).click();
    await page.waitForURL("**/practice/**");
    const source = await (await context.request.get(page.url())).text();
    assert.doesNotMatch(source, /altered|"why"/);
    await page.getByRole("checkbox").nth(3).click();
    await page.getByRole("checkbox").nth(5).click();
    await page.getByRole("button", { name: "See the answers" }).click();
    await page.getByRole("heading", { name: /You caught|got past you/ }).waitFor();
    await snap("practice");
  });

  await step("practice works on your own document", async () => {
    await page.goto(`${base}/app/practice`, { waitUntil: "networkidle" });
    await page.locator("input[type=file]").setInputFiles({ name: "kiosk.txt", mimeType: "text/plain", buffer: Buffer.from(DOCUMENT) });
    await page.waitForURL("**/practice/**");
    await page.getByRole("checkbox").first().waitFor();
    const text = await page.locator("article").innerText();
    assert.match(text, /8,400 coffees|9 cents|two billion/);
  });

  await step("export contains the work and leaves out the key", async () => {
    const body = await (await context.request.get(`${base}/api/account/export`)).text();
    assert.match(body, /Harbour kiosk proposal/);
    assert.doesNotMatch(body, /apiKeyCipher|sk-ant-test/);
  });

  await step("deleting the account ends the session and removes the login", async () => {
    await page.goto(`${base}/app/settings`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Your password").fill(password);
    await page.getByRole("button", { name: "Delete everything" }).click();
    await page.waitForURL(`${base}/`);
    await page.goto(`${base}/sign-in`, { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText("don’t match").waitFor();
  });

  const unexpected = consoleErrors.filter((e) => !/status of (401|404)/.test(e));
  assert.deepEqual(unexpected, [], "the browser console should be clean");
  console.log(`\n${passed} checks passed`);
} catch (error) {
  console.error("\nFAILED:", error);
  console.error(log.slice(-3000));
  const page = browser?.contexts()[0]?.pages()[0];
  if (page && shots) await page.screenshot({ path: path.join(shots, "failure.png") });
  process.exitCode = 1;
} finally {
  await browser?.close();
  claude.close();
  const stopped = new Promise((r) => server.once("exit", r));
  server.kill();
  await stopped;
  try {
    rmSync(data, { recursive: true, force: true });
  } catch {}
}
