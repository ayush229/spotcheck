import { explain, UserFacingError } from "@/lib/ai/client";
import { extract } from "@/lib/ingest";
import { LIMITS } from "@/lib/limits";
import { allow, sameOrigin } from "@/lib/server/guard";
import { getViewer } from "@/lib/session";

export const maxDuration = 300;

const reply = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply(403, "This request came from another site.");
  const viewer = await getViewer();
  if (!viewer) return reply(401, "Sign in to continue.");
  if (Number(request.headers.get("content-length") ?? 0) > LIMITS.fileBytes + 64_000) {
    return reply(413, "That file is larger than 15 MB.");
  }
  if (!(await allow(`extract:${viewer.id}`, 60, 10 * 60_000))) {
    return reply(429, "That’s a lot of files at once. Wait a few minutes, then try again.");
  }
  try {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return reply(400, "Choose a file to upload.");
    return Response.json(await extract(viewer.id, file));
  } catch (error) {
    if (!(error instanceof UserFacingError)) {
      console.error("[extract]", error instanceof Error ? `${error.name}: ${error.message}` : error);
    }
    return reply(422, explain(error));
  }
}
