import { eq } from "drizzle-orm";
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

  /* A mobile number is a valid identifier for every role, not only guardians:
     a student registered with a phone could not sign in at all. The same number
     can belong to more than one account (a guardian and their child), so the
     password decides which one is signing in. */
  const isPhone = EGYPT_PHONE_REGEX.test(identifier);
  const rows = isPhone
    ? await db.select().from(users).where(eq(users.phone, identifier)).limit(5)
    : await db.select().from(users).where(eq(users.email, identifier)).limit(1);
  let user: (typeof rows)[number] | null = null;
  for (const candidate of rows) {
    if (!candidate.isActive) continue;
    if (await verifyPassword(parsed.data.password, candidate.passwordHash)) {
      user = candidate;
      break;
    }
  }
  if (!user) {
    // record the failure against the address + identity window
    await rateLimit(limitKey, 10, 15 * 60_000, { consumeOnly: true });
    return err(401, "BAD_CREDENTIALS", "بيانات الدخول غير صحيحة");
  }

  const signedIn = user;
  await createSession(signedIn.id, request.headers.get("user-agent"));
  // Transparent upgrade: a bcrypt hash becomes scrypt on the first good login.
  await rehashPasswordIfLegacy(signedIn.id, parsed.data.password, signedIn.passwordHash);
  return ok({
    user: { id: signedIn.id, name: signedIn.name, email: signedIn.email, role: signedIn.role },
  });
}
