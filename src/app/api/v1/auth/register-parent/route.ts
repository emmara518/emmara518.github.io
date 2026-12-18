import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, parentLinks, users } from "@/db/schema";
import { parentRegisterSchema } from "@/lib/contracts";
import { createSession, hashPassword } from "@/lib/auth";
import { err, ok, parseJson, applyRateLimit } from "@/lib/http";
import { studentsMatchingInvite } from "@/lib/services/parent-invite.service";

/**
 * Parent self-registration.
 *
 * Two things must match before an account exists: the student's guardian mobile
 * AND the six-digit invite code that student can see (and regenerate) in their
 * settings. The number alone used to be enough, which meant anyone who knew a
 * student's number could open a parent account and read their grades.
 *
 * Every failure — unknown number, wrong code, no student on that number — comes
 * back as the same 403 INVALID_INVITE, so the endpoint cannot be used to find
 * out whether a number belongs to a student. Five attempts an hour per IP.
 */
export async function POST(request: Request) {
  const rateLimitResponse = await applyRateLimit(request, "parentInvite");
  if (rateLimitResponse) return rateLimitResponse;

  const parsed = await parseJson(request, parentRegisterSchema);
  if ("response" in parsed) return parsed.response;
  const phone = parsed.data.phone.trim();
  const inviteCode = parsed.data.inviteCode.trim();

  const invalid = () =>
    err(403, "INVALID_INVITE", "الرقم أو كود الدعوة غير صحيح. اطلب من ابنك الكود من إعدادات حسابه.");

  const students = await studentsMatchingInvite(phone, inviteCode);
  if (!students.length) return invalid();

  // One parent account per guardian mobile.
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.phone, phone), eq(users.role, "parent")))
    .limit(1);
  if (existing[0]) return err(409, "PHONE_TAKEN", "هذا الرقم مسجل بالفعل لحساب ولي أمر — جرّب تسجيل الدخول");

  const email = `${phone}@parents.dros-math.com`;
  const emailTaken = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (emailTaken[0]) return err(409, "PHONE_TAKEN", "هذا الرقم مسجل بالفعل لحساب ولي أمر — جرّب تسجيل الدخول");

  const hashed = await hashPassword(parsed.data.password);
  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash: hashed,
      name: parsed.data.name.trim(),
      phone,
      role: "parent",
    })
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role });

  // Only the students whose code was actually presented — not every student on
  // that number.
  await db
    .insert(parentLinks)
    .values(students.map((s) => ({ parentId: user.id, studentId: s.id })))
    .onConflictDoNothing();

  await db.insert(notifications).values([
    {
      userId: user.id,
      title: "أهلًا بك في بوابة ولي الأمر",
      body: `تم ربط حسابك بـ ${students.map((s) => `«${s.name}»`).join(" و ")}. تابع نتائجه واختباراته أولًا بأول.`,
      kind: "parent",
    },
    ...students.map((s) => ({
      userId: s.id,
      title: "تم ربط حسابك بولي الأمر",
      body: `ولي الأمر «${user.name}» يستطيع الآن متابعة نتائجك واختباراتك.`,
      kind: "parent",
    })),
  ]);

  await createSession(user.id, request.headers.get("user-agent"));
  return ok({ user }, { status: 201 });
}
