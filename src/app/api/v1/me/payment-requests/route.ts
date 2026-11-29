import crypto from "node:crypto";
import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { applyRateLimit, err, ok } from "@/lib/http";
import { getValidPaymentMethodIds } from "@/lib/platform-payments";
import { createPaymentRequest, listMyPaymentRequests } from "@/lib/services/payment-requests.service";
import { putPrivateObject } from "@/lib/storage";
import { toEnvelope } from "@/lib/errors";

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const MIN_AMOUNT = 50;
const MAX_AMOUNT = 50000;

export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "سجل الدخول مطلوب");
  const requests = await listMyPaymentRequests(auth.user.id);
  return ok({ requests });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "سجل الدخول مطلوب");
  if (!can(auth.user.role, "wallet:use")) return err(403, "FORBIDDEN", "غير مسموح لك بطلبات الشحن");
  const limited = await applyRateLimit(request, "upload", `payment-request:${auth.user.id}`);
  if (limited) return limited;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return err(400, "BAD_REQUEST", "صيغة الطلب غير صالحة");
  }

  const amountEgp = Number(form.get("amountEgp"));
  const method = String(form.get("method") ?? "");
  const senderName = String(form.get("senderName") ?? "").trim().slice(0, 120);
  const screenshot = form.get("screenshot");

  if (!Number.isFinite(amountEgp) || amountEgp < MIN_AMOUNT || amountEgp > MAX_AMOUNT) {
    return err(422, "INVALID_AMOUNT", `المبلغ يجب أن يكون بين ${MIN_AMOUNT} و ${MAX_AMOUNT} ج.م`);
  }
  const validMethods = await getValidPaymentMethodIds();
  if (!validMethods.includes(method)) {
    return err(422, "INVALID_METHOD", "طريقة الدفع غير معروفة أو غير مفعّلة");
  }
  if (!(screenshot instanceof File) || screenshot.size === 0) {
    return err(422, "SCREENSHOT_REQUIRED", "أرفق صورة إيصال التحويل");
  }
  if (!ALLOWED_MIME.has(screenshot.type)) {
    return err(422, "INVALID_FILE_TYPE", "الصورة يجب أن تكون PNG أو JPG أو WEBP");
  }
  if (screenshot.size > MAX_SCREENSHOT_BYTES) {
    return err(422, "FILE_TOO_LARGE", "حجم الصورة يجب ألا يتجاوز 5 ميجابايت");
  }

  const ext = screenshot.type === "image/png" ? "png" : screenshot.type === "image/webp" ? "webp" : "jpg";
  const key = `proofs/${crypto.randomUUID()}.${ext}`;
  try {
    await putPrivateObject(key, Buffer.from(await screenshot.arrayBuffer()), screenshot.type);
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }

  try {
    const row = await createPaymentRequest(auth.user.id, { amountEgp, method, senderName, screenshotKey: key });
    return ok(row, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
