/**
 * Liveness/readiness endpoint for Railway and other platforms.
 *
 * Always dynamic so the check reaches the database instead of a cached
 * response. Returns 503 with `database: "down"` when the probe fails.
 */
import { pingDatabase } from "@/lib/store";

// Railway (and any other platform) can hit this to verify the app and database.
/** Force the probe to run on every request instead of being cached at build. */
export const dynamic = "force-dynamic";

/** Liveness/readiness probe: 200 when MongoDB answers, 503 otherwise. */
export async function GET() {
  try {
    await pingDatabase();
    return Response.json({ ok: true, database: "up" });
  } catch (error) {
    console.error("Health check failed:", error);
    return Response.json({ ok: false, database: "down" }, { status: 503 });
  }
}
