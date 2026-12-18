import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  communityGroups,
  communityPosts,
  communityReplies,
  courses,
  notifications,
  users,
} from "@/db/schema";
import { ServiceError } from "../errors";
import type { SessionUser } from "../auth";

/**
 * Forum moderation, from the admin side.
 *
 * The reference panel keeps three views of the same table (`community_posts`):
 * what the admin team published, what an admin removed, and what passed
 * moderation. Removal is a soft delete (`deleted_at` / `deleted_by`) so the
 * post and its replies are never lost — restoring puts the post back exactly
 * as it was, and the public feed keeps using `status` as before.
 */

/** Roles whose posts count as "posted by the admin team". */
const TEAM_ROLES = ["admin", "teacher"] as const;

export type ForumView = "published" | "deleted" | "approved";

export interface ForumPostRow {
  id: string;
  body: string;
  status: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  courseTitle: string | null;
  groupName: string | null;
  likesCount: number;
  repliesCount: number;
  reviewedAt: string | null;
  deletedAt: string | null;
  deletedByName: string | null;
  createdAt: string;
}

export async function listForumPostsAdmin(view: ForumView, limit = 100): Promise<ForumPostRow[]> {
  const team = inArray(users.role, [...TEAM_ROLES]);
  const where =
    view === "deleted"
      ? isNotNull(communityPosts.deletedAt)
      : view === "approved"
        ? and(isNull(communityPosts.deletedAt), eq(communityPosts.status, "approved"), isNotNull(communityPosts.reviewedAt))
        : and(isNull(communityPosts.deletedAt), eq(communityPosts.status, "approved"), team);

  const rows = await db
    .select({
      id: communityPosts.id,
      body: communityPosts.body,
      status: communityPosts.status,
      authorId: communityPosts.userId,
      authorName: users.name,
      authorEmail: users.email,
      authorRole: users.role,
      courseTitle: courses.title,
      groupName: communityGroups.name,
      likesCount: communityPosts.likesCount,
      repliesCount: sql<number>`(SELECT count(*)::int FROM ${communityReplies} WHERE ${communityReplies.postId} = ${communityPosts.id})`,
      reviewedAt: communityPosts.reviewedAt,
      deletedAt: communityPosts.deletedAt,
      deletedByName: sql<
        string | null
      >`(SELECT u2.name FROM users u2 WHERE u2.id = ${communityPosts.deletedBy})`,
      createdAt: communityPosts.createdAt,
    })
    .from(communityPosts)
    .innerJoin(users, eq(communityPosts.userId, users.id))
    .leftJoin(courses, eq(communityPosts.courseId, courses.id))
    .leftJoin(communityGroups, eq(communityPosts.groupId, communityGroups.id))
    .where(where)
    .orderBy(desc(communityPosts.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    deletedAt: r.deletedAt ? r.deletedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export interface ForumCommentRow {
  id: string;
  postId: string;
  postBody: string;
  postAuthorName: string;
  body: string;
  mediaKind: string;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  createdAt: string;
}

/** Every published comment the admin team wrote, across all posts. */
export async function listForumCommentsAdmin(limit = 100): Promise<ForumCommentRow[]> {
  const rows = await db
    .select({
      id: communityReplies.id,
      postId: communityReplies.postId,
      postBody: communityPosts.body,
      postAuthorName: users.name,
      body: communityReplies.body,
      mediaKind: communityReplies.mediaKind,
      authorRole: users.role,
      createdAt: communityReplies.createdAt,
    })
    .from(communityReplies)
    .innerJoin(communityPosts, eq(communityReplies.postId, communityPosts.id))
    .innerJoin(users, eq(communityPosts.userId, users.id))
    .where(and(inArray(users.role, [...TEAM_ROLES]), isNull(communityPosts.deletedAt)))
    .orderBy(desc(communityReplies.createdAt))
    .limit(limit);

  /* The reply author is a second reference to `users`; resolve names in one query. */
  const ids = rows.map((r) => r.id);
  const authors = ids.length
    ? await db
        .select({ replyId: communityReplies.id, name: users.name, email: users.email, role: users.role })
        .from(communityReplies)
        .innerJoin(users, eq(communityReplies.userId, users.id))
        .where(inArray(communityReplies.id, ids))
    : [];
  const byReply = new Map(authors.map((a) => [a.replyId, a]));

  return rows.map((r) => ({
    id: r.id,
    postId: r.postId,
    postBody: r.postBody.slice(0, 160),
    postAuthorName: r.postAuthorName,
    body: r.body,
    mediaKind: r.mediaKind,
    authorName: byReply.get(r.id)?.name ?? "—",
    authorEmail: byReply.get(r.id)?.email ?? "",
    authorRole: byReply.get(r.id)?.role ?? "admin",
    createdAt: r.createdAt.toISOString(),
  }));
}

export interface ForumNotificationRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  createdAt: string;
}

export async function listForumNotificationsAdmin(limit = 100): Promise<ForumNotificationRow[]> {
  const rows = await db
    .select({
      id: notifications.id,
      userId: notifications.userId,
      userName: users.name,
      userEmail: users.email,
      title: notifications.title,
      body: notifications.body,
      kind: notifications.kind,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .innerJoin(users, eq(notifications.userId, users.id))
    .where(sql`${notifications.kind} LIKE 'community%'`)
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.userName,
    userEmail: r.userEmail,
    title: r.title,
    body: r.body,
    kind: r.kind,
    read: r.readAt !== null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export type ForumAudience = "post_authors" | "all_students";

/** Notify people about a forum post: everyone who ever posted, or every student. */
export async function broadcastForumNotification(
  actor: SessionUser,
  input: { title: string; body: string; audience: ForumAudience; postId?: string | null },
) {
  const recipients =
    input.audience === "post_authors"
      ? await db.selectDistinct({ id: users.id }).from(communityPosts).innerJoin(users, eq(communityPosts.userId, users.id))
      : await db.select({ id: users.id }).from(users).where(eq(users.role, "student"));

  if (recipients.length === 0) throw new ServiceError(400, "NO_RECIPIENTS", "لا يوجد مستلمون في هذا الاختيار");

  await db.insert(notifications).values(
    recipients.map((r) => ({
      userId: r.id,
      title: input.title,
      body: input.body,
      kind: "community_post",
    })),
  );

  await db.insert(auditLogs).values({
    actorId: actor.id,
    action: "forum.notification.broadcast",
    entity: "notifications",
    entityId: input.postId ?? "forum",
    meta: { audience: input.audience, recipients: recipients.length, title: input.title },
  });

  return { sent: recipients.length };
}

/** Remove a post (soft delete) or put it back. Both are audited. */
export async function moderatePost(actor: SessionUser, postId: string, action: "delete" | "restore") {
  const [post] = await db.select().from(communityPosts).where(eq(communityPosts.id, postId)).limit(1);
  if (!post) throw new ServiceError(404, "NOT_FOUND", "المنشور غير موجود");

  if (action === "delete") {
    if (post.deletedAt) return { ok: true, alreadyDeleted: true };
    await db
      .update(communityPosts)
      .set({ deletedAt: new Date(), deletedBy: actor.id, status: "rejected", reviewedAt: new Date() })
      .where(eq(communityPosts.id, postId));
  } else {
    if (!post.deletedAt) return { ok: true, alreadyLive: true };
    await db
      .update(communityPosts)
      .set({ deletedAt: null, deletedBy: null, status: "approved" })
      .where(eq(communityPosts.id, postId));
  }

  await db.insert(auditLogs).values({
    actorId: actor.id,
    action: action === "delete" ? "forum.post.delete" : "forum.post.restore",
    entity: "community_posts",
    entityId: postId,
    meta: { authorId: post.userId, previousStatus: post.status },
  });

  return { ok: true, deleted: action === "delete" };
}
