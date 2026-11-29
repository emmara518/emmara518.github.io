import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (relative: string) => fs.readFileSync(path.join(process.cwd(), relative), "utf8");
const exists = (relative: string) => fs.existsSync(path.join(process.cwd(), relative));

describe("Closure source fixes", () => {
  it("gates parent self-registration on the auto-link flag", () => {
    const route = read("src/app/api/v1/auth/register-parent/route.ts");
    expect(route).toContain("isAutoParentLinkEnabled");
    expect(route).toContain("PARENT_LINK_DISABLED");
  });

  it("evaluates the prerequisite against its own passing score", () => {
    const service = read("src/lib/services/exams.service.ts");
    expect(service).toContain("prerequisiteRows");
    expect(service).toContain("passingPercent = prerequisite.passingScore");
    expect(service).not.toContain("passingPercent = exam.passingScore;");
  });

  it("authorizes a group feed by group access, not only by group id", () => {
    const service = read("src/lib/services/community.service.ts");
    expect(service).toContain("canAccessGroup(user, options.groupId)");
    expect(service).toContain("GROUP_FORBIDDEN");
  });

  it("deduplicates likes through a unique like row", () => {
    const service = read("src/lib/services/community.service.ts");
    expect(service).toContain("communityPostLikes");
    expect(service).toContain("onConflictDoNothing");
    expect(service).toContain("liked: false");
  });

  it("filters student posts to approved/own and checks custom-group access", () => {
    const service = read("src/lib/services/community.service.ts");
    expect(service).toContain('eq(communityPosts.status, "approved")');
    expect(service).toContain("GROUP_FORBIDDEN");
    const media = read("src/app/api/v1/community/replies/[id]/media/route.ts");
    expect(media).toContain("canAccessGroup(auth, reply.groupId)");
  });

  it("does not treat a zero-permission assistant as a content admin", () => {
    const files = read("src/app/api/v1/files/[id]/route.ts");
    const media = read("src/app/api/v1/community/replies/[id]/media/route.ts");
    const assignments = read("src/lib/services/assignments.service.ts");
    expect(files).toContain('hasStaffPermission(auth.user, "content.view")');
    expect(media).toContain('hasStaffPermission(auth, "community.manage")');
    expect(assignments).toContain('hasStaffPermission(user, "assignments.manage")');
  });

  it("blocks resubmission after grading or after the due date", () => {
    const service = read("src/lib/services/assignments.service.ts");
    expect(service).toContain("ASSIGNMENT_CLOSED");
    expect(service).toContain("ALREADY_GRADED");
  });

  it("serializes purchase/redemption and reactivates an existing subscription", () => {
    const service = read("src/lib/services/billing.service.ts");
    expect(service).toContain("SELECT id FROM courses WHERE id = ${courseId} FOR UPDATE");
    expect(service).toContain("existingSubscription");
    expect(service).toContain("update(subscriptions)");
  });

  it("rate-limits payment proofs, posts, likes and top-up", () => {
    expect(read("src/app/api/v1/me/payment-requests/route.ts")).toContain('applyRateLimit(request, "upload"');
    expect(read("src/app/api/v1/courses/[slug]/posts/route.ts")).toContain('applyRateLimit(request, "post"');
    expect(read("src/app/api/v1/posts/[id]/like/route.ts")).toContain('applyRateLimit(_request, "like"');
    expect(read("src/app/api/v1/me/wallet/topup/route.ts")).toContain('applyRateLimit(request, "api"');
  });

  it("keeps the manual-enrollment financial chain complete", () => {
    const route = read("src/app/api/v1/admin/billing/manual-enroll/route.ts");
    expect(route).toContain("payments");
    expect(route).toContain('provider: "manual"');
    expect(route).toContain('status: "succeeded"');
  });

  it("validates assignment scores and wraps rejection in a transaction", () => {
    expect(read("src/lib/services/assignments.service.ts")).toContain("SCORE_INVALID");
    const payments = read("src/lib/services/payment-requests.service.ts");
    expect(payments).toContain("return db.transaction(async (tx) => {");
  });

  it("guards wallet debits in the UPDATE, not against a stale read", () => {
    const route = read("src/app/api/v1/admin/users/[id]/wallet/route.ts");
    expect(route).toContain("sql`${walletAccounts.balanceCents} + ${amountCents} >= 0`");
    expect(route).toContain("if (!updated)");
  });

  it("does not emit wildcard CORS for API responses", () => {
    const config = read("next.config.ts");
    expect(config).not.toContain('value: "*"');
    expect(config).toContain("Access-Control-Allow-Origin");
    expect(config).toContain("appOrigin");
  });

  it("never caches authenticated HTML in the service worker", () => {
    const sw = read("public/sw.js");
    expect(sw).not.toContain("CACHE_SHELL");
    expect(sw).not.toContain("cache.put(SHELL_URL");
    expect(sw).not.toContain("cache.add(SHELL_URL");
  });

  it("removes the repository default database credential", () => {
    expect(exists("drizzle.config.json")).toBe(false);
    expect(read("drizzle.config.ts")).toContain("process.env.DATABASE_URL");
    expect(read("drizzle.config.ts")).not.toContain("postgres:postgres@");
  });

  it("ships the closure integrity migration and journal entry", () => {
    const sql = read("drizzle/0006_closure_integrity.sql");
    expect(sql).toContain("assistant_permissions");
    expect(sql).toContain("community_post_likes");
    expect(sql).toContain("student_invitations_pending_email_unique");
    const journal = JSON.parse(read("drizzle/meta/_journal.json"));
    expect(journal.entries.some((e: { tag: string }) => e.tag === "0006_closure_integrity")).toBe(true);
  });
});
