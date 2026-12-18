import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  auditLogs,
  centerGroups,
  centerStudents,
  centers,
  couponRedemptions,
  coupons,
  courses,
  grades,
  orders,
  subscriptions,
  users,
} from "@/db/schema";
import { ServiceError } from "../errors";
import { hashPassword, type SessionUser } from "../auth";

/**
 * Study centers — the physical centers that sell course cards.
 *
 * A center card is a `course_access` coupon (one course per card), tagged with
 * the center and group it was printed for. The student record in
 * `center_students` ties the student, the center, the group and the card
 * together, and keeps the history of a replaced card.
 *
 * Money rules: the card is what pays for the course, so a card application
 * opens the course subscription and every replacement cancels the previous
 * subscription and opens the new one in the same transaction — the student
 * never loses access, and nothing is ever double-charged.
 */

const SUBSCRIPTION_DAYS = 30;

/** Second reference to `centers` for the card's own center in the students list. */
const cardCenter = alias(centers, "card_center");

export interface CenterRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  managerName: string | null;
  discountPercent: number;
  notes: string;
  isActive: boolean;
  groupsCount: number;
  studentsCount: number;
  createdAt: string;
}

export interface CenterGroupRow {
  id: string;
  centerId: string;
  centerName: string;
  name: string;
  gradeId: string | null;
  gradeName: string | null;
  teacherName: string | null;
  scheduleNote: string | null;
  capacity: number;
  studentsCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface CenterStudentRow {
  id: string;
  centerId: string;
  centerName: string;
  groupId: string | null;
  groupName: string | null;
  userId: string;
  studentName: string;
  studentPhone: string | null;
  studentEmail: string;
  cardCode: string | null;
  /** Center the current card was printed for — differs from centerId when the
   *  student moved centers with a card from the new one. */
  cardCenterId: string | null;
  cardCenterName: string | null;
  couponId: string | null;
  courseId: string | null;
  courseTitle: string | null;
  subscriptionStatus: string | null;
  subscriptionEndsAt: string | null;
  status: string;
  joinedAt: string;
  replacedFromCode: string | null;
  replacedAt: string | null;
}

export interface CenterStatRow {
  centerId: string;
  centerName: string;
  students: number;
  activeSubscriptions: number;
  cancelledSubscriptions: number;
  revenueCents: number;
  /** Estimated face value of the cards the center's students consumed
   *  (course price × cards). Not money collected — orders are the revenue. */
  cardsValueCents: number;
  cardsUsed: number;
  groups: number;
}

async function audit(
  actor: SessionUser,
  action: string,
  entity: string,
  entityId: string | null,
  meta?: Record<string, unknown>
) {
  await db.insert(auditLogs).values({ actorId: actor.id, action, entity, entityId, meta });
}

/* ── centers ─────────────────────────────────────────────────────────────── */

export async function listCentersAdmin(): Promise<CenterRow[]> {
  const rows = await db.select().from(centers).orderBy(desc(centers.createdAt));
  const groupCounts = await db
    .select({ centerId: centerGroups.centerId, value: sql<number>`count(*)::int` })
    .from(centerGroups)
    .groupBy(centerGroups.centerId);
  const studentCounts = await db
    .select({ centerId: centerStudents.centerId, value: sql<number>`count(*)::int` })
    .from(centerStudents)
    .where(eq(centerStudents.status, "active"))
    .groupBy(centerStudents.centerId);

  const groups = new Map(groupCounts.map((r) => [r.centerId, r.value]));
  const students = new Map(studentCounts.map((r) => [r.centerId, r.value]));

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    address: c.address,
    managerName: c.managerName,
    discountPercent: c.discountPercent,
    notes: c.notes,
    isActive: c.isActive,
    groupsCount: groups.get(c.id) ?? 0,
    studentsCount: students.get(c.id) ?? 0,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function createCenter(
  actor: SessionUser,
  input: { name: string; phone?: string; address?: string; managerName?: string; discountPercent?: number; notes?: string }
) {
  const [created] = await db
    .insert(centers)
    .values({
      name: input.name.trim(),
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      managerName: input.managerName?.trim() || null,
      discountPercent: input.discountPercent ?? 0,
      notes: input.notes?.trim() ?? "",
    })
    .returning();
  await audit(actor, "centers.create", "centers", created.id, { name: created.name });
  return created;
}

export async function updateCenter(
  actor: SessionUser,
  id: string,
  input: Partial<{ name: string; phone: string | null; address: string | null; managerName: string | null; discountPercent: number; notes: string; isActive: boolean }>
) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) patch[key] = value;
  }
  await db.update(centers).set(patch).where(eq(centers.id, id));
  await audit(actor, "centers.update", "centers", id, input as Record<string, unknown>);
  return { id };
}

export async function deleteCenter(actor: SessionUser, id: string) {
  await db.delete(centers).where(eq(centers.id, id));
  await audit(actor, "centers.delete", "centers", id);
  return { deleted: true };
}

/* ── center groups ───────────────────────────────────────────────────────── */

export async function listCenterGroupsAdmin(): Promise<CenterGroupRow[]> {
  const rows = await db
    .select({
      id: centerGroups.id,
      centerId: centerGroups.centerId,
      centerName: centers.name,
      name: centerGroups.name,
      gradeId: centerGroups.gradeId,
      gradeName: grades.name,
      teacherName: centerGroups.teacherName,
      scheduleNote: centerGroups.scheduleNote,
      capacity: centerGroups.capacity,
      isActive: centerGroups.isActive,
      createdAt: centerGroups.createdAt,
    })
    .from(centerGroups)
    .leftJoin(centers, eq(centerGroups.centerId, centers.id))
    .leftJoin(grades, eq(centerGroups.gradeId, grades.id))
    .orderBy(desc(centerGroups.createdAt));

  const counts = await db
    .select({ groupId: centerStudents.groupId, value: sql<number>`count(*)::int` })
    .from(centerStudents)
    .where(eq(centerStudents.status, "active"))
    .groupBy(centerStudents.groupId);
  const byGroup = new Map(counts.map((r) => [r.groupId, r.value]));

  return rows.map((g) => ({
    id: g.id,
    centerId: g.centerId,
    centerName: g.centerName ?? "",
    name: g.name,
    gradeId: g.gradeId,
    gradeName: g.gradeName,
    teacherName: g.teacherName,
    scheduleNote: g.scheduleNote,
    capacity: g.capacity,
    studentsCount: byGroup.get(g.id) ?? 0,
    isActive: g.isActive,
    createdAt: g.createdAt.toISOString(),
  }));
}

export async function createCenterGroup(
  actor: SessionUser,
  input: { centerId: string; name: string; gradeId?: string | null; teacherName?: string; scheduleNote?: string; capacity?: number }
) {
  const [created] = await db
    .insert(centerGroups)
    .values({
      centerId: input.centerId,
      name: input.name.trim(),
      gradeId: input.gradeId || null,
      teacherName: input.teacherName?.trim() || null,
      scheduleNote: input.scheduleNote?.trim() || null,
      capacity: input.capacity ?? 0,
    })
    .returning();
  await audit(actor, "center_groups.create", "center_groups", created.id, { centerId: created.centerId, name: created.name });
  return created;
}

export async function updateCenterGroup(
  actor: SessionUser,
  id: string,
  input: Partial<{ name: string; gradeId: string | null; teacherName: string | null; scheduleNote: string | null; capacity: number; isActive: boolean }>
) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) patch[key] = value;
  }
  await db.update(centerGroups).set(patch).where(eq(centerGroups.id, id));
  await audit(actor, "center_groups.update", "center_groups", id, input as Record<string, unknown>);
  return { id };
}

export async function deleteCenterGroup(actor: SessionUser, id: string) {
  await db.delete(centerGroups).where(eq(centerGroups.id, id));
  await audit(actor, "center_groups.delete", "center_groups", id);
  return { deleted: true };
}

/* ── center students ─────────────────────────────────────────────────────── */

export async function listCenterStudentsAdmin(): Promise<CenterStudentRow[]> {
  const rows = await db
    .select({
      id: centerStudents.id,
      centerId: centerStudents.centerId,
      centerName: centers.name,
      groupId: centerStudents.groupId,
      groupName: centerGroups.name,
      userId: centerStudents.userId,
      studentName: users.name,
      studentPhone: users.phone,
      studentEmail: users.email,
      cardCode: centerStudents.cardCode,
      couponId: centerStudents.couponId,
      courseId: coupons.courseId,
      courseTitle: courses.title,
      cardCenterId: coupons.centerId,
      cardCenterName: cardCenter.name,
      status: centerStudents.status,
      joinedAt: centerStudents.joinedAt,
      replacedFromCode: centerStudents.replacedFromCode,
      replacedAt: centerStudents.replacedAt,
    })
    .from(centerStudents)
    .leftJoin(centers, eq(centerStudents.centerId, centers.id))
    .leftJoin(centerGroups, eq(centerStudents.groupId, centerGroups.id))
    .leftJoin(users, eq(centerStudents.userId, users.id))
    .leftJoin(coupons, eq(centerStudents.couponId, coupons.id))
    .leftJoin(courses, eq(coupons.courseId, courses.id))
    .leftJoin(cardCenter, eq(coupons.centerId, cardCenter.id))
    .orderBy(desc(centerStudents.joinedAt));

  const userIds = rows.map((r) => r.userId);
  const subs = userIds.length
    ? await db
        .select({
          userId: subscriptions.userId,
          courseId: subscriptions.courseId,
          status: subscriptions.status,
          endsAt: subscriptions.endsAt,
        })
        .from(subscriptions)
        .where(inArray(subscriptions.userId, userIds))
    : [];
  const subKey = new Map(subs.map((s) => [`${s.userId}:${s.courseId}`, s]));

  return rows.map((r) => {
    const sub = r.courseId ? subKey.get(`${r.userId}:${r.courseId}`) : undefined;
    return {
      id: r.id,
      centerId: r.centerId,
      centerName: r.centerName ?? "",
      groupId: r.groupId,
      groupName: r.groupName,
      userId: r.userId,
      studentName: r.studentName ?? "",
      studentPhone: r.studentPhone,
      studentEmail: r.studentEmail ?? "",
      cardCode: r.cardCode,
      cardCenterId: r.cardCenterId,
      cardCenterName: r.cardCenterName,
      couponId: r.couponId,
      courseId: r.courseId,
      courseTitle: r.courseTitle,
      subscriptionStatus: sub?.status ?? null,
      subscriptionEndsAt: sub?.endsAt ? sub.endsAt.toISOString() : null,
      status: r.status,
      joinedAt: r.joinedAt.toISOString(),
      replacedFromCode: r.replacedFromCode,
      replacedAt: r.replacedAt ? r.replacedAt.toISOString() : null,
    };
  });
}

/** Validates a card and returns it, or throws the reason it cannot be used. */
async function requireUsableCard(code: string, tx: typeof db) {
  const normalized = code.trim().toUpperCase();
  const [card] = await tx.select().from(coupons).where(eq(coupons.code, normalized)).limit(1);
  if (!card) throw new ServiceError(404, "CARD_NOT_FOUND", "كود الكارت غير موجود");
  if (card.kind !== "course_access") throw new ServiceError(422, "CARD_WRONG_KIND", "هذا الكود ليس كارت كورس");
  if (!card.isActive) throw new ServiceError(422, "CARD_INACTIVE", "هذا الكارت غير مفعل");
  if (card.expiresAt && card.expiresAt <= new Date()) throw new ServiceError(422, "CARD_EXPIRED", "انتهت صلاحية هذا الكارت");
  if (card.usedCount >= card.maxUses) throw new ServiceError(422, "CARD_EXHAUSTED", "تم استهلاك هذا الكارت");
  if (!card.courseId) throw new ServiceError(422, "CARD_NO_COURSE", "هذا الكارت غير مرتبط بكورس");
  return card;
}

export async function addCenterStudent(
  actor: SessionUser,
  input: {
    centerId: string;
    groupId?: string | null;
    name: string;
    phone: string;
    email?: string;
    password: string;
    code: string;
  }
) {
  const passwordHash = await hashPassword(input.password);
  const email = (input.email?.trim() || `${input.phone.trim()}@center.local`).toLowerCase();
  const code = input.code.trim().toUpperCase();

  const result = await db.transaction(async (tx) => {
    const card = await requireUsableCard(code, tx as unknown as typeof db);

    const clash = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (clash[0]) throw new ServiceError(409, "EMAIL_TAKEN", "البريد الإلكتروني مستخدم بالفعل");

    const [student] = await tx
      .insert(users)
      .values({
        email,
        passwordHash,
        name: input.name.trim(),
        phone: input.phone.trim(),
        role: "student",
        mustChangePassword: true,
      })
      .returning();

    const existingLink = await tx
      .select({ id: centerStudents.id })
      .from(centerStudents)
      .where(and(eq(centerStudents.userId, student.id), eq(centerStudents.centerId, input.centerId)))
      .limit(1);
    if (existingLink[0]) throw new ServiceError(409, "ALREADY_IN_CENTER", "الطالب مسجل في هذا السنتر بالفعل");

    await tx.insert(couponRedemptions).values({ couponId: card.id, userId: student.id });
    await tx
      .update(coupons)
      .set({
        usedCount: sql`${coupons.usedCount} + 1`,
        isActive: card.usedCount + 1 >= card.maxUses ? false : undefined,
      })
      .where(eq(coupons.id, card.id));

    const endsAt = new Date(Date.now() + SUBSCRIPTION_DAYS * 86400000);
    const [sub] = await tx
      .insert(subscriptions)
      .values({ userId: student.id, courseId: card.courseId!, status: "active", endsAt })
      .onConflictDoUpdate({
        target: [subscriptions.userId, subscriptions.courseId],
        set: { status: "active", endsAt },
      })
      .returning();

    const [link] = await tx
      .insert(centerStudents)
      .values({
        centerId: input.centerId,
        groupId: input.groupId || null,
        userId: student.id,
        couponId: card.id,
        cardCode: code,
      })
      .returning();

    return { student, link, subscription: sub, card };
  });

  await audit(actor, "centers.add_student", "center_students", result.link.id, {
    centerId: input.centerId,
    userId: result.student.id,
    code,
    courseId: result.card.courseId,
  });

  return {
    id: result.link.id,
    userId: result.student.id,
    email: result.student.email,
    courseId: result.card.courseId,
  };
}

/**
 * Replaces a center card. The previous subscription is cancelled and the new
 * card's course is opened in the same transaction, so access never drops.
 */
export async function replaceCenterCard(
  actor: SessionUser,
  centerStudentId: string,
  newCode: string
) {
  const code = newCode.trim().toUpperCase();

  const result = await db.transaction(async (tx) => {
    const [link] = await tx.select().from(centerStudents).where(eq(centerStudents.id, centerStudentId)).limit(1);
    if (!link) throw new ServiceError(404, "NOT_FOUND", "سجل الطالب في السنتر غير موجود");

    const [oldCard] = link.couponId
      ? await tx.select().from(coupons).where(eq(coupons.id, link.couponId)).limit(1)
      : [];

    const card = await requireUsableCard(code, tx as unknown as typeof db);
    if (link.couponId && card.id === link.couponId) {
      throw new ServiceError(422, "SAME_CARD", "هذا نفس الكارت الحالي");
    }

    const dup = await tx
      .select({ id: couponRedemptions.id })
      .from(couponRedemptions)
      .where(and(eq(couponRedemptions.couponId, card.id), eq(couponRedemptions.userId, link.userId)))
      .limit(1);
    if (dup[0]) throw new ServiceError(409, "CARD_ALREADY_USED", "الطالب استخدم هذا الكارت من قبل");

    /* close the previous subscription of the old card's course */
    if (oldCard?.courseId) {
      await tx
        .update(subscriptions)
        .set({ status: "cancelled" })
        .where(and(eq(subscriptions.userId, link.userId), eq(subscriptions.courseId, oldCard.courseId)));
    }

    await tx.insert(couponRedemptions).values({ couponId: card.id, userId: link.userId });
    await tx
      .update(coupons)
      .set({
        usedCount: sql`${coupons.usedCount} + 1`,
        isActive: card.usedCount + 1 >= card.maxUses ? false : undefined,
      })
      .where(eq(coupons.id, card.id));

    const endsAt = new Date(Date.now() + SUBSCRIPTION_DAYS * 86400000);
    await tx
      .insert(subscriptions)
      .values({ userId: link.userId, courseId: card.courseId!, status: "active", endsAt })
      .onConflictDoUpdate({
        target: [subscriptions.userId, subscriptions.courseId],
        set: { status: "active", endsAt },
      });

    await tx
      .update(centerStudents)
      .set({
        couponId: card.id,
        cardCode: code,
        replacedFromCode: link.cardCode,
        replacedAt: new Date(),
        replacedBy: actor.id,
      })
      .where(eq(centerStudents.id, centerStudentId));

    return {
      from: link.cardCode,
      to: code,
      courseId: card.courseId,
      userId: link.userId,
      fromCenterId: oldCard?.centerId ?? link.centerId,
      toCenterId: card.centerId ?? link.centerId,
      movedCenter: Boolean(card.centerId && card.centerId !== link.centerId),
    };
  });

  await audit(actor, "centers.replace_code", "center_students", centerStudentId, {
    from: result.from,
    to: result.to,
    courseId: result.courseId,
    userId: result.userId,
    /* A student may move to another center with a card from that center — the
       move is allowed, but both ends are recorded. */
    fromCenterId: result.fromCenterId,
    toCenterId: result.toCenterId,
    movedCenter: result.movedCenter,
  });

  return result;
}

export async function updateCenterStudent(
  actor: SessionUser,
  id: string,
  input: Partial<{ groupId: string | null; status: string; notes: string }>
) {
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) patch[key] = value;
  }
  if (Object.keys(patch).length === 0) throw new ServiceError(400, "BAD_REQUEST", "لا توجد تعديلات");
  await db.update(centerStudents).set(patch).where(eq(centerStudents.id, id));
  await audit(actor, "center_students.update", "center_students", id, input as Record<string, unknown>);
  return { id };
}

/* ── subscriber statistics ───────────────────────────────────────────────── */

export async function centerSubscriberStats(): Promise<CenterStatRow[]> {
  const centerRows = await db.select({ id: centers.id, name: centers.name }).from(centers);

  const students = await db
    .select({ centerId: centerStudents.centerId, userId: centerStudents.userId, status: centerStudents.status })
    .from(centerStudents);
  const groups = await db
    .select({ centerId: centerGroups.centerId, value: sql<number>`count(*)::int` })
    .from(centerGroups)
    .groupBy(centerGroups.centerId);

  const subs = await db
    .select({ userId: subscriptions.userId, status: subscriptions.status })
    .from(subscriptions);
  /* Cards consumed per center, priced at the course price on the card. */
  const cards = await db
    .select({ centerId: coupons.centerId, priceCents: courses.priceCents })
    .from(coupons)
    .leftJoin(courses, eq(coupons.courseId, courses.id))
    .where(and(eq(coupons.kind, "course_access"), sql`${coupons.centerId} is not null`));
  const revenue = await db
    .select({ userId: orders.userId, value: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int` })
    .from(orders)
    .where(eq(orders.status, "paid"))
    .groupBy(orders.userId);

  const revenueByUser = new Map(revenue.map((r) => [r.userId, r.value]));
  const subsByUser = new Map<string, string[]>();
  for (const s of subs) {
    const list = subsByUser.get(s.userId) ?? [];
    list.push(s.status);
    subsByUser.set(s.userId, list);
  }
  const groupsByCenter = new Map(groups.map((g) => [g.centerId, g.value]));
  const cardsByCenter = new Map<string, { value: number; count: number }>();
  for (const card of cards) {
    if (!card.centerId) continue;
    const entry = cardsByCenter.get(card.centerId) ?? { value: 0, count: 0 };
    entry.value += card.priceCents ?? 0;
    entry.count += 1;
    cardsByCenter.set(card.centerId, entry);
  }

  return centerRows.map((c) => {
    const members = students.filter((s) => s.centerId === c.id && s.status === "active");
    let active = 0;
    let cancelled = 0;
    let money = 0;
    for (const m of members) {
      const statuses = subsByUser.get(m.userId) ?? [];
      if (statuses.includes("active")) active += 1;
      else if (statuses.includes("cancelled")) cancelled += 1;
      money += revenueByUser.get(m.userId) ?? 0;
    }
    return {
      centerId: c.id,
      centerName: c.name,
      students: members.length,
      activeSubscriptions: active,
      cancelledSubscriptions: cancelled,
      revenueCents: money,
      cardsValueCents: cardsByCenter.get(c.id)?.value ?? 0,
      cardsUsed: cardsByCenter.get(c.id)?.count ?? 0,
      groups: groupsByCenter.get(c.id) ?? 0,
    };
  });
}
