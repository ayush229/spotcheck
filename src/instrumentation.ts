export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ready } = await import("@/lib/db");
  await ready();
  const { startSweeper } = await import("@/lib/server/runner");
  startSweeper();
}
