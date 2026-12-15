import { getLiveReview, getRevision } from "@/lib/server/queries";
import { getViewer } from "@/lib/session";

export const maxDuration = 300;

const POLL_MS = 350;
const MAX_MS = 280_000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends the review whenever its revision changes. State lives in the database, so any
 * server instance can answer, and a dropped connection resumes with the latest version.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!(await getRevision(viewer.id, id))) return new Response(null, { status: 404 });

  const encoder = new TextEncoder();
  const started = Date.now();
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => open && controller.enqueue(encoder.encode(text));
      let seen = -1;
      let quiet = 0;
      try {
        while (open && !request.signal.aborted && Date.now() - started < MAX_MS) {
          const state = await getRevision(viewer.id, id);
          if (!state) break;
          if (state.revision !== seen) {
            const live = await getLiveReview(viewer.id, id);
            if (!live) break;
            seen = live.revision;
            quiet = 0;
            send(`data: ${JSON.stringify(live)}\n\n`);
            if (live.status === "ready" || live.status === "failed") {
              send("event: end\ndata: {}\n\n");
              break;
            }
          } else if (++quiet % 40 === 0) send(": keep-alive\n\n");
          await wait(POLL_MS);
        }
      } catch {
        // The browser reconnects and gets the current state.
      } finally {
        if (open) {
          open = false;
          try {
            controller.close();
          } catch {}
        }
      }
    },
    cancel() {
      open = false;
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
