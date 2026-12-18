import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, courseCategories, courseSections, courses } from "@/db/schema";
import { ServiceError } from "../errors";
import type { SessionUser } from "../auth";

/**
 * Course structure: the subscription categories a stage page groups courses by,
 * and the groups (المجموعات) inside each course.
 *
 * A category is not a free-form tag — it is the subscription type the reference
 * panel lists a stage under (إشتراك بالشهر / إشتراك بالحصة / Final Revision /
 * كورسات أخرى), carrying its own price and display order. A course belongs to
 * at most one category; removing the category never deletes a course.
 */

export type CategoryKind = "monthly" | "per_session" | "final_revision" | "other";

export interface CourseCategoryRow {
  id: string;
  name: string;
  slug: string;
  kind: CategoryKind;
  description: string | null;
  priceCents: number | null;
  sortOrder: number;
  isActive: boolean;
  coursesCount: number;
  createdAt: string;
}

export interface CourseSectionRow {
  id: string;
  courseId: string;
  courseTitle: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

async function audit(actor: SessionUser, action: string, entity: string, entityId: string, meta: Record<string, unknown>) {
  await db.insert(auditLogs).values({ actorId: actor.id, action, entity, entityId, meta });
}

function slugify(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s/]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .slice(0, 60) || `category-${Date.now()}`;
}

export async function listCourseCategoriesAdmin(): Promise<CourseCategoryRow[]> {
  const rows = await db.select().from(courseCategories).orderBy(asc(courseCategories.sortOrder), asc(courseCategories.name));
  const counts = await db
    .select({ categoryId: courses.categoryId, value: sql<number>`count(*)::int` })
    .from(courses)
    .groupBy(courses.categoryId);
  const byCategory = new Map(counts.map((c) => [c.categoryId, c.value]));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    kind: r.kind as CategoryKind,
    description: r.description,
    priceCents: r.priceCents,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
    coursesCount: byCategory.get(r.id) ?? 0,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createCourseCategory(
  actor: SessionUser,
  input: { name: string; kind: CategoryKind; description?: string; priceCents?: number; sortOrder?: number },
) {
  const name = input.name.trim();
  const [dupe] = await db.select({ id: courseCategories.id }).from(courseCategories).where(eq(courseCategories.name, name)).limit(1);
  if (dupe) throw new ServiceError(409, "CATEGORY_EXISTS", "فيه فئة بنفس الاسم بالفعل");

  const [created] = await db
    .insert(courseCategories)
    .values({
      name,
      slug: slugify(name),
      kind: input.kind,
      description: input.description?.trim() ?? "",
      priceCents: input.priceCents ?? 0,
      sortOrder: input.sortOrder ?? 0,
    })
    .returning({ id: courseCategories.id, name: courseCategories.name });

  await audit(actor, "course_category.create", "course_categories", created.id, { name: created.name, kind: input.kind });
  return created;
}

export async function updateCourseCategory(
  actor: SessionUser,
  id: string,
  input: Partial<{ name: string; kind: CategoryKind; description: string; priceCents: number; sortOrder: number; isActive: boolean }>,
) {
  const [existing] = await db.select().from(courseCategories).where(eq(courseCategories.id, id)).limit(1);
  if (!existing) throw new ServiceError(404, "NOT_FOUND", "الفئة غير موجودة");

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name !== existing.name) {
      const [dupe] = await db.select({ id: courseCategories.id }).from(courseCategories).where(eq(courseCategories.name, name)).limit(1);
      if (dupe) throw new ServiceError(409, "CATEGORY_EXISTS", "فيه فئة بنفس الاسم بالفعل");
      patch.name = name;
      patch.slug = slugify(name);
    }
  }
  if (input.kind !== undefined) patch.kind = input.kind;
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.priceCents !== undefined) patch.priceCents = input.priceCents;
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) patch.isActive = input.isActive;

  await db.update(courseCategories).set(patch).where(eq(courseCategories.id, id));
  await audit(actor, "course_category.update", "course_categories", id, { changes: Object.keys(patch).filter((k) => k !== "updatedAt") });
  return { ok: true };
}

export async function deleteCourseCategory(actor: SessionUser, id: string) {
  const [existing] = await db.select().from(courseCategories).where(eq(courseCategories.id, id)).limit(1);
  if (!existing) throw new ServiceError(404, "NOT_FOUND", "الفئة غير موجودة");
  const [{ value: attached }] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(courses)
    .where(eq(courses.categoryId, id));
  if (attached > 0) {
    throw new ServiceError(409, "CATEGORY_IN_USE", `الفئة عليها ${attached} كورس — انقلهم لفئة تانية الأول`);
  }
  await db.delete(courseCategories).where(eq(courseCategories.id, id));
  await audit(actor, "course_category.delete", "course_categories", id, { name: existing.name });
  return { ok: true };
}

export async function listCourseSectionsAdmin(courseId?: string): Promise<CourseSectionRow[]> {
  const rows = await db
    .select({
      id: courseSections.id,
      courseId: courseSections.courseId,
      courseTitle: courses.title,
      name: courseSections.name,
      description: courseSections.description,
      sortOrder: courseSections.sortOrder,
      isActive: courseSections.isActive,
      createdAt: courseSections.createdAt,
    })
    .from(courseSections)
    .innerJoin(courses, eq(courseSections.courseId, courses.id))
    .where(courseId ? eq(courseSections.courseId, courseId) : undefined)
    .orderBy(asc(courses.title), asc(courseSections.sortOrder), asc(courseSections.name));

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function createCourseSection(
  actor: SessionUser,
  input: { courseId: string; name: string; description?: string; sortOrder?: number },
) {
  const [course] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, input.courseId)).limit(1);
  if (!course) throw new ServiceError(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  const name = input.name.trim();
  const [dupe] = await db
    .select({ id: courseSections.id })
    .from(courseSections)
    .where(and(eq(courseSections.courseId, input.courseId), eq(courseSections.name, name)))
    .limit(1);
  if (dupe) throw new ServiceError(409, "SECTION_EXISTS", "فيه مجموعة بنفس الاسم في الكورس ده");

  const [created] = await db
    .insert(courseSections)
    .values({
      courseId: input.courseId,
      name,
      description: input.description?.trim() ?? "",
      sortOrder: input.sortOrder ?? 0,
    })
    .returning({ id: courseSections.id });
  await audit(actor, "course_section.create", "course_sections", created.id, { courseId: input.courseId, name });
  return created;
}

export async function updateCourseSection(
  actor: SessionUser,
  id: string,
  input: Partial<{ name: string; description: string; sortOrder: number; isActive: boolean }>,
) {
  const [existing] = await db.select().from(courseSections).where(eq(courseSections.id, id)).limit(1);
  if (!existing) throw new ServiceError(404, "NOT_FOUND", "المجموعة غير موجودة");

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) patch.isActive = input.isActive;

  await db.update(courseSections).set(patch).where(eq(courseSections.id, id));
  await audit(actor, "course_section.update", "course_sections", id, { changes: Object.keys(patch).filter((k) => k !== "updatedAt") });
  return { ok: true };
}

export async function deleteCourseSection(actor: SessionUser, id: string) {
  const [existing] = await db.select().from(courseSections).where(eq(courseSections.id, id)).limit(1);
  if (!existing) throw new ServiceError(404, "NOT_FOUND", "المجموعة غير موجودة");
  await db.delete(courseSections).where(eq(courseSections.id, id));
  await audit(actor, "course_section.delete", "course_sections", id, { courseId: existing.courseId, name: existing.name });
  return { ok: true };
}

/** Move (or copy) groups from one course to another in one transaction. */
export async function moveCourseSections(
  actor: SessionUser,
  input: { fromCourseId: string; toCourseId: string; sectionIds: string[]; mode: "move" | "copy" },
) {
  if (input.fromCourseId === input.toCourseId) {
    throw new ServiceError(400, "SAME_COURSE", "اختر كورس مختلف عن المصدر");
  }
  if (input.sectionIds.length === 0) throw new ServiceError(400, "NO_SECTIONS", "اختر مجموعة واحدة على الأقل");

  const [target] = await db.select({ id: courses.id, title: courses.title }).from(courses).where(eq(courses.id, input.toCourseId)).limit(1);
  if (!target) throw new ServiceError(404, "COURSE_NOT_FOUND", "الكورس الهدف غير موجود");

  const rows = await db
    .select()
    .from(courseSections)
    .where(and(eq(courseSections.courseId, input.fromCourseId), inArray(courseSections.id, input.sectionIds)));
  if (rows.length === 0) throw new ServiceError(404, "NOT_FOUND", "مفيش مجموعات بالمعرّفات دي في الكورس المصدر");

  const existingNames = new Set(
    (
      await db.select({ name: courseSections.name }).from(courseSections).where(eq(courseSections.courseId, input.toCourseId))
    ).map((r) => r.name),
  );

  let moved = 0;
  let copied = 0;
  const skipped: string[] = [];

  await db.transaction(async (tx) => {
    for (const row of rows) {
      if (existingNames.has(row.name)) {
        skipped.push(row.name);
        continue;
      }
      if (input.mode === "move") {
        await tx
          .update(courseSections)
          .set({ courseId: input.toCourseId, updatedAt: new Date() })
          .where(eq(courseSections.id, row.id));
        moved += 1;
      } else {
        await tx.insert(courseSections).values({
          courseId: input.toCourseId,
          name: row.name,
          description: row.description,
          sortOrder: row.sortOrder,
          isActive: row.isActive,
        });
        copied += 1;
      }
      existingNames.add(row.name);
    }
  });

  await audit(actor, `course_section.${input.mode}`, "courses", input.toCourseId, {
    fromCourseId: input.fromCourseId,
    toCourseId: input.toCourseId,
    sectionIds: input.sectionIds,
    moved,
    copied,
    skipped,
  });

  return { moved, copied, skipped };
}
