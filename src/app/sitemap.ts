import type { MetadataRoute } from "next";
import { listCourses } from "@/lib/services/catalog.service";

const base = process.env.NEXT_PUBLIC_APP_URL || "https://mr-mohamed-saeed-academy.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await listCourses().catch(() => []);
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/courses`, changeFrequency: "weekly", priority: 0.9 },
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
