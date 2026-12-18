import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { getStudentDashboard } from "@/lib/services/dashboard.service";
import { authError } from "@/lib/http";

export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const data = await getStudentDashboard(auth.user);
  return ok(data);
}
