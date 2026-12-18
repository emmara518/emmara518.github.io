import { z } from "zod";
import { cookies } from "next/headers";
import { requireApiUser, SESSION_COOKIE } from "@/lib/auth";
import { err, ok, parseJson } from "@/lib/http";
import { changeOwnPassword } from "@/lib/services/password-reset.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

/**
 * Changing your own password. This is the one endpoint a signed-in account may
 * call while it still has a temporary password — see requireApiUser.
 */
export async function POST(request: Request) {
  const auth = await requireApiUser(undefined, { allowPasswordChange: true });
  if (!("user" in auth)) return authError(auth.status);

  const parsed = await parseJson(request, schema);
  if ("response" in parsed) return parsed.response;

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;

  try {
    return ok(await changeOwnPassword(auth.user.id, parsed.data.currentPassword, parsed.data.newPassword, token));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
