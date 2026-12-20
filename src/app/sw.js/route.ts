import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Serves the service worker with the build's own id baked into its cache names.
 *
 * The worker used to keep fixed cache names (dros-static-v1), so a deploy
 * updated the code but left the previous build's cache in place and a visitor
 * could keep seeing the old page. With the build id in the name, every deploy
 * opens a fresh cache and `activate` deletes the rest.
 */
export const dynamic = "force-dynamic";

const BUILD =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.NEXT_PUBLIC_BUILD_ID ||
  process.env.NEXT_BUILD_ID ||
  "dev";

export async function GET() {
  const file = path.join(process.cwd(), "src", "service-worker-source.js");
  const source = await readFile(file, "utf8");
  const body = source.replaceAll("__BUILD__", BUILD.slice(0, 12));
  return new Response(body, {
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      /* The worker itself must never be cached, or an update is never seen. */
      "cache-control": "no-cache, no-store, must-revalidate",
      "service-worker-allowed": "/",
    },
  });
}
