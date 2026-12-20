import { requireApiUser } from "@/lib/auth";
import { authError, err, ok, parseJson } from "@/lib/http";
import { postSchema } from "@/lib/contracts";
import { createGroupPost, listGroupPosts } from "@/lib/services/community.service";
import { toEnvelope } from "@/lib/errors";

export async function GET(_request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const { groupId } = await params;
  try {
    const posts = await listGroupPosts(auth.user, groupId);
    return ok({ posts });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const parsed = await parseJson(request, postSchema);
  if ("response" in parsed) return parsed.response;
  const { groupId } = await params;
  try {
    const result = await createGroupPost(auth.user, groupId, parsed.data.body);
    return ok(result, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
