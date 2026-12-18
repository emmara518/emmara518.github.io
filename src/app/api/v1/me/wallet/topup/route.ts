import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { topUpSchema } from "@/lib/contracts";
import { topUpWallet } from "@/lib/services/billing.service";
import { authError } from "@/lib/http";

/**
 * Demo top-up (no payment taken).
 *
 * This credits a wallet out of thin air, so it is OFF by default and only runs
 * when DEMO_TOPUP_ENABLED=true on a demo/staging install. Production credit comes
 * from the reviewed transfer-request flow: POST /api/v1/me/payment-requests
 * (student uploads the transfer receipt, admin approves and issues the code).
 */
export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "wallet:use")) return err(403, "FORBIDDEN", "لا تملك استخدام المحفظة");
  if (process.env.DEMO_TOPUP_ENABLED !== "true") {
    return err(
      403,
      "TOPUP_DISABLED",
      "الشحن المباشر غير متاح. حوّل المبلغ ثم ارفع صورة الإيصال من صفحة المحفظة، وسيراجعه الأدمن.",
    );
  }

  const parsed = await parseJson(request, topUpSchema);
  if ("response" in parsed) return parsed.response;

  const result = await topUpWallet(auth.user.id, Math.round(parsed.data.amountEgp * 100));
  return ok({ balanceCents: result.balanceCents });
}
