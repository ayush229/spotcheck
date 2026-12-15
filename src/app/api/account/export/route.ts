import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/server/queries";
import { getViewer } from "@/lib/session";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const [reviews, drills, settings] = await Promise.all([
    db.query.reviews.findMany({
      where: eq(schema.reviews.userId, viewer.id),
      columns: { userId: false, leaseUntil: false, attempts: false, revision: false, progress: false },
      with: { sources: true, panel: true, claims: { with: { evidence: true, opinions: true } } },
    }),
    db.query.drills.findMany({
      where: eq(schema.drills.userId, viewer.id),
      columns: { userId: false },
    }),
    getSettings(viewer.id),
  ]);
  const body = { exportedAt: new Date().toISOString(), name: viewer.name, email: viewer.email, settings, reviews, practice: drills };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="spotcheck-export.json"',
      "Cache-Control": "no-store",
    },
  });
}
