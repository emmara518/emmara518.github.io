import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { authError } from "@/lib/http";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";

/**
 * The audit trail, readable.
 *
 * Every write already records who did it (`audit_logs`), but nothing could read
 * the table back: answering "who created this exam, and from which account"
 * meant opening the database by hand. This is a read-only window onto it.
 */
export async function GET(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:read")) return err(403, "FORBIDDEN", "لا تملك صلاحية القراءة");

  const url = new URL(request.url);
  const entity = url.searchParams.get("entity");
  const entityId = url.searchParams.get("entityId");
  const action = url.searchParams.get("action");
  const limit = Math.min(Number(url.searchParams.get("limit") || 100), 500);

  try {
    const filters = [
      entity ? eq(auditLogs.entity, entity) : undefined,
      entityId ? eq(auditLogs.entityId, entityId) : undefined,
      action ? eq(auditLogs.action, action) : undefined,
    ].filter(Boolean);
    const rows = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        meta: auditLogs.meta,
        createdAt: auditLogs.createdAt,
        actorId: auditLogs.actorId,
        actorName: users.name,
        actorEmail: users.email,
        actorRole: users.role,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
    return ok({ logs: rows });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
