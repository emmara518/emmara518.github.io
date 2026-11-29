import type { SessionUser } from "./auth";
import { getAssistantPermissionSet } from "./assistant-permissions";
import { hasGranularPermission, type GranularPermission } from "./rbac";

/**
 * Staff content access.
 *
 * `isAdminRole` answers "may this account open the console shell?" — it is NOT
 * an authorization decision for student content. Assistants start with zero
 * grants, so treating every assistant as a content admin would let a
 * zero-permission account read course files, private community groups and
 * assignment lists through the API.
 *
 * Admin and teacher are trusted teaching roles. An assistant must hold the
 * exact granular permission for the operation.
 */
export async function hasStaffPermission(
  user: SessionUser,
  permission: GranularPermission,
): Promise<boolean> {
  if (user.role === "admin" || user.role === "teacher") return true;
  if (user.role !== "assistant") return false;
  const granted = await getAssistantPermissionSet(user.id);
  return hasGranularPermission(user.role, granted, permission);
}
