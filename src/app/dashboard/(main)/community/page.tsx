import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { listCommunityFeed, listAccessibleGroups } from "@/lib/services/community.service";
import { listMyEnrollments } from "@/lib/services/dashboard.service";
import { CommunityFeed, type FeedPost } from "@/components/community-feed";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "مجتمع الطلاب" };

export default async function CommunityPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/community");
  if (isAdminRole(user.role)) redirect("/admin");

  const [feed, enrollments, groups] = await Promise.all([
    listCommunityFeed(user),
    listMyEnrollments(user),
    listAccessibleGroups(user),
  ]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="مجتمع دروس ماث"
        subtitle="عندك سؤال؟ اختار مجموعتك"
        overline="مجتمع دروس ماث"
      />

      {/* The reference's own description line, verbatim. */}
      <p className="text-sm leading-7 text-muted">
        اسأل في مجموعتك العلمية، تابع ردود الدعم، وشوف أسئلة زمايلك من مكان واحد.
      </p>

      <div className="space-y-4">
        {/* feed */}
        <div className="min-w-0 space-y-4 pb-24 lg:pb-0">
          {groups.length > 0 && (
            <Card className="space-y-2 p-4">
              <p className="text-xs font-bold text-muted">مجموعات النقاش المتاحة لك — اضغط على المجموعة تكتب فيها</p>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/dashboard/community/${g.id}`}
                    className="inline-flex items-center gap-2 rounded-[12px] border border-line bg-surface2 px-2 py-2 text-xs font-semibold text-muted transition-colors hover:border-brand hover:text-brand"
                  >
                    <span className="size-1.5 rounded-full bg-brand" /> {g.name}
                    <span className="text-xs opacity-70">
                      {g.scope === "public" ? "عام" : g.scope === "course" ? "كورس" : g.scope === "stage" ? "مرحلة" : "خاص"}
                    </span>
                  </Link>
                ))}
              </div>
            </Card>
          )}
          <CommunityFeed posts={feed.posts as FeedPost[]} />
        </div>

      </div>
    </div>
  );
}
