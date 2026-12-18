import { ok } from "@/lib/http";
import { catalogQuerySchema } from "@/lib/contracts";
import { parseQuery } from "@/lib/http";
import { listCourses } from "@/lib/services/catalog.service";

export async function GET(request: Request) {
  const query = parseQuery(request, catalogQuerySchema) ?? {};
  const courses = await listCourses({
    gradeSlug: query.grade || undefined,
    subjectSlug: query.subject || undefined,
    q: query.q || undefined,
  });
  const res = ok({ courses });
  // Public, non-personal read: let the CDN answer the next burst for a few
  // seconds while it revalidates in the background.
  res.headers.set("cache-control", "public, s-maxage=30, stale-while-revalidate=120");
  return res;
}
