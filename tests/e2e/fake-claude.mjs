// A stand-in for the Claude API with the same wire format. It rejects requests the real
// API would reject, so the tests cover how requests are built as well as how answers are used.
import http from "node:http";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const keyOf = (headers) => headers["x-api-key"] ?? (headers.authorization ?? "").replace("Bearer ", "");

function validate(body, headers) {
  const bad = (message) => ({ status: 400, message });
  if (!keyOf(headers) || keyOf(headers).includes("rejected")) return { status: 401, message: "invalid key" };
  if (!headers["anthropic-version"]) return bad("anthropic-version is required");
  if (!["claude-opus-5-5", "claude-sonnet-5-5"].includes(body.model)) return bad(`unknown model ${body.model}`);
  for (const field of ["temperature", "top_p", "top_k", "output_format"]) {
    if (field in body) return bad(`${field} is not supported`);
  }
  if (body.thinking?.type === "disabled" || body.thinking?.budget_tokens) return bad("thinking");
  if (["any", "tool"].includes(body.tool_choice?.type)) return bad("tool_choice");
  if (!["low", "medium", "high", "xhigh", "max"].includes(body.output_config?.effort)) return bad("effort");
  if (body.fallbacks && !(headers["anthropic-beta"] ?? "").includes("server-side-fallback-2026-07-01")) {
    return bad("fallbacks needs its beta header");
  }
  if (body.messages.at(-1).role === "assistant" && body.messages.at(-1).content.at(-1)?.type === "text") {
    return bad("prefill");
  }
  const blocks = body.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : []));
  const cited = blocks.some((b) => b.citations?.enabled);
  const format = body.output_config?.format;
  if (cited && format) return bad("citations can't be combined with structured output");
  if (format) {
    const walk = (node) => {
      if (!node || typeof node !== "object") return null;
      if (node.type === "object" && node.additionalProperties !== false) return "additionalProperties must be false";
      for (const key of ["minimum", "maximum", "minLength", "maxLength", "maxItems"]) {
        if (key in node && typeof node[key] === "number") return `${key} is not supported`;
      }
      for (const child of Object.values(node)) {
        const problem = walk(child);
        if (problem) return problem;
      }
      return null;
    };
    const problem = walk(format.schema);
    if (problem) return bad(problem);
  }
  return null;
}

const textOf = (body) =>
  body.messages
    .flatMap((m) => (typeof m.content === "string" ? [m.content] : m.content.map((b) => b.text ?? "")))
    .join("\n");
const inside = (name, text) => new RegExp(`<${name}>\\n([\\s\\S]*?)\\n</${name}>`).exec(text)?.[1] ?? "";

export const PLAN = {
  title: "Harbour kiosk proposal",
  claims: [
    { id: "c1", quote: "The kiosk sold 4,800 coffees in May", statement: "May sales were 4,800 coffees.", kind: "number", stakes: 5, stakes_reason: "The forecast is built on it.", verifiability: 5, depends_on: [], public_fact: false, check_hint: "Compare with the till report." },
    { id: "c2", quote: "Each cup costs us 90 cents", statement: "A cup costs 90 cents to make.", kind: "number", stakes: 3, stakes_reason: "Sets the margin.", verifiability: 5, depends_on: [], public_fact: false, check_hint: "Compare with the till report." },
    { id: "c3", quote: "The ferry terminal handles two million passengers a year", statement: "The terminal has two million passengers a year.", kind: "fact", stakes: 4, stakes_reason: "Explains the demand.", verifiability: 4, depends_on: [], public_fact: true, check_hint: "Look it up." },
    { id: "c4", quote: "We should open a second kiosk in August", statement: "Open a second kiosk in August.", kind: "recommendation", stakes: 5, stakes_reason: "This is the decision.", verifiability: 2, depends_on: ["c1", "c3"], public_fact: false, check_hint: "Check the sales first." },
  ],
  summary: "A proposal to open a second coffee kiosk.",
  conclusion: "Open a second kiosk in August.",
  missing: ["What the second kiosk would cost"],
};

function cite(documents, needle) {
  for (const [index, d] of documents.entries()) {
    const at = d.source.data.indexOf(needle);
    if (at >= 0) {
      return {
        type: "char_location", cited_text: needle, document_index: index, document_title: d.title,
        start_char_index: at, end_char_index: at + needle.length, file_id: null,
      };
    }
  }
  throw new Error(`fake source text missing: ${needle}`);
}

/** Returns the content blocks for a request. */
function answer(body, state) {
  const system = body.system.replaceAll("\u2019", "'");
  const text = textOf(body);
  const json = (value) => [{ type: "text", text: JSON.stringify(value) }];

  if (system.startsWith("You prepare a document")) return json(PLAN);

  if (system.startsWith("You check one claim from a document")) {
    const documents = body.messages[0].content.filter((b) => b.type === "document");
    const claim = inside("claim", text);
    if (claim.startsWith("May sales")) {
      return [
        { type: "text", text: "VERDICT: CONTRADICTED\n" },
        { type: "text", text: "The till report shows 3,900 coffees in May.", citations: [cite(documents, "Coffees sold in May: 3,900")] },
      ];
    }
    if (claim.startsWith("A cup")) {
      return [{ type: "text", text: "VERDICT: SUPPORTED\nThe till report gives the same cost.", citations: [cite(documents, "Cost per cup: $0.90")] }];
    }
    // Says "supported" without pointing at anything, which must not be believed.
    if (claim.startsWith("Open a second")) return [{ type: "text", text: "VERDICT: SUPPORTED\nIt sounds reasonable." }];
    return [{ type: "text", text: "VERDICT: NOT_FOUND\nThe till report doesn't mention passengers." }];
  }

  if (system.startsWith("You check one claim about the outside world")) {
    if (body.tools?.[0]?.type !== "web_search_20260318") throw new Error("web tool");
    if (body.messages.length === 1) {
      return { pause: true, blocks: [{ type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "ferry terminal passengers" } }] };
    }
    return [
      { type: "text", text: "Let me look at the figures. VERDICT: NOT_FOUND was my first thought.\n\n" },
      { type: "text", text: "VERDICT: PARTIAL\n" },
      {
        type: "text", text: "The port counted 1.6 million passengers last year.",
        citations: [{ type: "web_search_result_location", url: "https://www.example.com/port/annual-report", title: "Port annual report", cited_text: "1.6 million passengers used the terminal", encrypted_index: "x" }],
      },
    ];
  }

  if (system.includes("You are reading a document on your own")) {
    const refs = inside("claims", text).split("\n").map((l) => l.split(":")[0]);
    const level = system.startsWith("You are a fact") ? 3 : system.startsWith("You are the exec") ? 1 : 0;
    if (level === 1 && state.failPanelOnce) {
      state.failPanelOnce = false;
      return { status: 400, message: "Your credit balance is too low to access the Claude API." };
    }
    return json({
      opinions: [...refs.map((claim, i) => ({ claim, concern: i ? 0 : level, note: i || !level ? "" : "The figure looks off." })), { claim: "c99", concern: 9, note: "" }],
      stance: level === 3 ? "reject" : level ? "revise" : "accept",
      overall: "The sales figure needs another look before anyone signs this.",
    });
  }

  if (system.startsWith("Rewrite the author's document")) {
    return json({ text: "# Second kiosk\n\nWe'd like to open a second kiosk in August [add source]." });
  }
  if (system.startsWith("Rewrite a reviewer's message")) {
    return json({ subject: "Quick questions", body: `${inside("draft", text).split("\n\n").slice(1).join("\n\n")}\n\n(rewritten)` });
  }
  if (system.startsWith("You set proofreading")) {
    return json({
      swaps: [
        { original: "4,800 coffees in May", altered: "8,400 coffees in May", why: "Later the document says 4,800." },
        { original: "costs us 90 cents", altered: "costs us 9 cents", why: "The margin doesn't fit." },
        { original: "two million passengers", altered: "two billion passengers", why: "No terminal is that busy." },
        { original: "not in the document", altered: "x", why: "ignored" },
      ],
    });
  }
  if (system.startsWith("Copy out all the text")) {
    return [{ type: "text", text: "# Scanned note\n\nCoffees sold in May: 3,900" }];
  }
  throw new Error(`No canned answer for: ${system.slice(0, 80)}`);
}

export function startFakeClaude(port, { chunkDelay = 6 } = {}) {
  const state = { requests: [], failPanelOnce: false };
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const fail = (status, message) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ type: "error", error: { type: status === 401 ? "authentication_error" : "invalid_request_error", message } }));
    };
    if (req.url.startsWith("/v1/models")) {
      if (keyOf(req.headers).includes("rejected")) return fail(401, "invalid key");
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ data: [], has_more: false, first_id: null, last_id: null }));
    }
    const body = JSON.parse(raw);
    state.requests.push(body);
    const problem = validate(body, req.headers);
    if (problem) {
      console.error("[fake claude] rejected:", problem.message);
      return fail(problem.status, problem.message);
    }
    let result;
    try {
      result = answer(body, state);
    } catch (error) {
      console.error("[fake claude]", error.message);
      return fail(400, error.message);
    }
    if (result.status) return fail(result.status, result.message);
    const blocks = result.blocks ?? result;

    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    const usage = { input_tokens: 900, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    send("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } });
    for (const [index, block] of blocks.entries()) {
      if (block.type === "text") {
        send("content_block_start", { index, content_block: { type: "text", text: "", citations: null } });
        for (let i = 0; i < block.text.length; i += 24) {
          send("content_block_delta", { index, delta: { type: "text_delta", text: block.text.slice(i, i + 24) } });
          await wait(chunkDelay);
        }
        for (const citation of block.citations ?? []) {
          send("content_block_delta", { index, delta: { type: "citations_delta", citation } });
        }
      } else {
        send("content_block_start", { index, content_block: { ...block, input: {} } });
        send("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) } });
      }
      send("content_block_stop", { index });
    }
    send("message_delta", { delta: { stop_reason: result.pause ? "pause_turn" : "end_turn", stop_sequence: null }, usage: { output_tokens: 120 } });
    send("message_stop", {});
    res.end();
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ state, close: () => server.close() })));
}
