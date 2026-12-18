import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { createEssayQuestion, listEssayQuestionsAdmin } from "@/lib/services/essay-admin.service";

const createSchema = z.object({
  prompt: z.string().trim().min(5, "نص السؤال قصير جداً").max(2000),
  maxScore: z.coerce.number().int().min(1).max(100).default(10),
  subjectId: z.string().uuid().nullable().optional(),
  examId: z.string().uuid().nullable().optional(),
  reviewDueAt: z.string().datetime().nullable().optional(),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ questions: await listEssayQuestionsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية إضافة أسئلة مقالية");
  const parsed = await parseJson(request, createSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok({ question: await createEssayQuestion(auth.user, parsed.data) }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
