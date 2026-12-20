import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getGroupDetail, listGroupPosts } from "@/lib/services/community.service";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui";
import { GroupPostComposer } from "@/components/group-post-composer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "مجموعة النقاش" };

const scopeLabel = (scope: string) =>
  scope === "public" ? "عام" : scope === "course" ? "كورس" : scope === "stage" ? "مرحلة" : "خاص";

export default async function CommunityGroupPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/dashboard/community/${groupId}`);
  if (isAdminRole(user.role)) redirect("/admin");

  let group: Awaited<ReturnType<typeof getGroupDetail>> | null = null;
  let posts: Awaited<ReturnType<typeof listGroupPosts>> = [];
  let problem: string | null = null;
  try {
    group = await getGroupDetail(user, groupId);
    posts = await listGroupPosts(user, groupId);
  } catch (e) {
    problem = e instanceof Error ? e.message : "المجموعة غير متاحة";
  }

  if (!group) {
    return (
      <div className="space-y-6 pb-12">
        <PageHeader
          title="مجموعة النقاش"
          subtitle="مش قادرين نفتح المجموعة دي"
          backHref="/dashboard/community"
          backLabel="مجتمع دروس ماث"
        />
        <Card className="space-y-3 p-5">
          <p className="text-sm font-semibold text-ink">{problem ?? "المجموعة غير متاحة"}</p>
          <Link href="/dashboard/community" className="text-sm font-bold text-brand hover:underline">
            ← ارجع لمجتمع دروس ماث
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title={group.name}
        subtitle={group.description || "مجموعة نقاش في مجتمع دروس ماث"}
        overline={`مجتمع دروس ماث · ${scopeLabel(group.scope)}`}
        backHref="/dashboard/community"
        backLabel="مجتمع دروس ماث"
      />

      <p className="text-xs font-semibold text-muted">
        {group.moderationRequired
          ? "كل موضوع في المجموعة دي بيتراجع قبل ما يظهر للزمايل."
          : "المجموعة دي بتسمح بالنشر المباشر — موضوعك يظهر فورًا."}
      </p>

      <GroupPostComposer groupId={group.id} />

      <section className="space-y-3">
        <h2 className="type-section-heading">مواضيع المجموعة ({posts.length})</h2>
        {posts.length === 0 ? (
          <Card className="p-5">
            <p className="text-sm text-muted">مفيش مواضيع في المجموعة دي لسه — اكتب أول موضوع من الفورم فوق.</p>
          </Card>
        ) : (
          posts.map((p) => (
            <Card key={p.id} className="space-y-2 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="font-bold text-ink">{p.authorName}</span>
                <span>·</span>
                <span>{new Date(p.createdAt).toLocaleDateString("ar-EG")}</span>
                {p.status !== "approved" ? (
                  <span className="rounded-full bg-surface2 px-2 py-0.5 font-semibold">
                    {p.status === "pending" ? "بانتظار المراجعة" : "مرفوض"}
                  </span>
                ) : null}
              </div>
              <p className="whitespace-pre-line text-sm leading-7 text-ink">{p.body}</p>
            </Card>
          ))
        )}
      </section>
    </div>
  );
}
