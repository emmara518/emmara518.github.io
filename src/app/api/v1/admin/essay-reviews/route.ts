import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { createEssayReview, listEssayReviewsAdmin } from "@/lib/services/essay-admin.service";

const createSchema = z.object({
  questionId: z.string().uuid("اختر السؤال"),
  studentId: z.string().uuid("اختر الطالب"),
  decision: z.enum(["pending", "approved", "rejected", "needs_revision"]),
  score: z.coerce.number().int().min(0).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  const questionId = new URL(request.url).searchParams.get("questionId") ?? undefined;
  try {
    return ok({ reviews: await listEssayReviewsAdmin(questionId) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية تسجيل مراجعة");
  const parsed = await parseJson(request, createSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok({ review: await createEssayReview(auth.user, parsed.data) }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
