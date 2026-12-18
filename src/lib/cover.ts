/**
 * Course cover resolution: an admin-assigned cover always wins; otherwise the
 * platform's keyword heuristic picks one of the four subject artworks.
 * Shared by the public parity cards and the course page.
 */
export function courseCover(course: {
  slug?: string | null;
  title?: string | null;
  subjectName?: string | null;
  coverImageUrl?: string | null;
}): string {
  if (course.coverImageUrl) return course.coverImageUrl;

  const s = (course.slug || "").toLowerCase();
  const sub = (course.subjectName || "").toLowerCase();
  const t = (course.title || "").toLowerCase();

  if (s.includes("calculus") || sub.includes("تفاضل") || t.includes("تفاضل") || s.includes("diff")) {
    return "/images/courses/calculus.jpg";
  }
  if (s.includes("trig") || sub.includes("مثلثات") || t.includes("مثلثات")) {
    return "/images/courses/trigonometry.jpg";
  }
  if (s.includes("geom") || sub.includes("هندسة") || t.includes("هندسة") || s.includes("solid")) {
    return "/images/courses/geometry.jpg";
  }
  return "/images/courses/algebra.jpg";
}
