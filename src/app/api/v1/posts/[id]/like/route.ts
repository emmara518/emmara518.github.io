import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { likePost } from "@/lib/services/community.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const { id } = await params;
  try {
    const result = await likePost(auth.user, id);
    return ok(result);
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
