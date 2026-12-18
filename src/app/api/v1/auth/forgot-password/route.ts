import { z } from "zod";
import { err, ok, parseJson } from "@/lib/http";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/lib/services/password-reset.service";
import { toEnvelope } from "@/lib/errors";

const schema = z.object({ identifier: z.string().trim().min(4).max(160) });

/**
 * Public "I forgot my password" endpoint. Always answers the same way, so the
 * form cannot be used to discover which emails or numbers have accounts.
 */
export async function POST(request: Request) {
  const parsed = await parseJson(request, schema);
  if ("response" in parsed) return parsed.response;

  const gate = await rateLimit(`forgot-password:${getClientIp(request)}`, 5, 60 * 60_000);
  if (!gate.allowed) {
    return err(429, "RATE_LIMITED", "طلبات كتير — جرّب تاني بعد ساعة");
  }

  try {
    await requestPasswordReset(parsed.data.identifier);
    return ok({ received: true }, { status: 202 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
