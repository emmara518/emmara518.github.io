import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { EGYPT_PHONE_REGEX, loginSchema } from "@/lib/contracts";
import { createSession, rehashPasswordIfLegacy, verifyPassword } from "@/lib/auth";
import { err, ok, parseJson } from "@/lib/http";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const parsed = await parseJson(request, loginSchema);
  if ("response" in parsed) return parsed.response;
  const identifier = parsed.data.email.toLowerCase().trim();

  // Count FAILED attempts only, keyed by address + identity. A successful login
  // never consumes the budget, so an office behind one IP with several staff
  // accounts is not locked out by people simply signing in.
  const limitKey = `auth-fail:${getClientIp(request)}:${identifier}`;
  const gate = await rateLimit(limitKey, 10, 15 * 60_000, { peek: true });
  if (!gate.allowed) {
    return err(429, "RATE_LIMITED", "محاولات دخول كثيرة — جرّب تاني بعد ربع ساعة");
  }

  // Guardians log in with the guardian mobile number; everyone else by email/username.
  const isPhone = EGYPT_PHONE_REGEX.test(identifier);
  const rows = isPhone
    ? await db
        .select()
        .from(users)
        .where(and(eq(users.phone, identifier), eq(users.role, "parent")))
        .limit(1)
    : await db.select().from(users).where(eq(users.email, identifier)).limit(1);
  const user = rows[0];
  const valid = user && user.isActive && (await verifyPassword(parsed.data.password, user.passwordHash));
  if (!valid) {
    // record the failure against the address + identity window
    await rateLimit(limitKey, 10, 15 * 60_000, { consumeOnly: true });
    return err(401, "BAD_CREDENTIALS", "بيانات الدخول غير صحيحة");
  }

  await createSession(user.id, request.headers.get("user-agent"));
  // Transparent upgrade: a bcrypt hash becomes scrypt on the first good login.
  await rehashPasswordIfLegacy(user.id, parsed.data.password, user.passwordHash);
  return ok({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
