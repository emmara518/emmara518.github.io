import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getStudentDashboard } from "@/lib/services/dashboard.service";
import {
  ExamsCard,
  MyLearningList,
  NextActionCard,
  NextBestActionChip,
  ProgressStrip,
} from "@/components/dashboard-widgets";
import { ActivityCard } from "@/components/activity-card";
import { StudentOverview } from "@/components/student-overview";
import { WalletCard } from "@/components/wallet-card";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/page-header";
import { LogoMark } from "@/components/logo";
import { InvoiceTable, type InvoiceRow } from "@/components/invoice-table";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = { title: "لوحة الطالب" };

export default async function StudentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");
  if (isAdminRole(user.role)) redirect("/admin");
  // The register form appends ?welcome=1 to its post-signup redirect
  // as a one-shot onboarding hint. Honour it by forwarding to the
  // dedicated /welcome stepper the first time around.
  const sp = await searchParams;
  if (sp.welcome === "1") redirect("/welcome");

  const data = await getStudentDashboard(user);
  const firstName = user.name.trim().split(/\s+/)[0];

  // Progress of the course the next action points at (for the % chip).
  const nextAction = data.nextAction;
  const nextActionPct =
    nextAction?.kind === "lesson"
      ? (() => {
          const e = data.enrollments.find((x) => x.slug === nextAction.courseSlug);
          if (!e || e.progress.total === 0) return undefined;
          return Math.round((e.progress.completed / e.progress.total) * 100);
        })()
      : undefined;

  // Map the raw invoice rows to the shared InvoiceRow shape.
  const invoiceRows: InvoiceRow[] = data.invoices.map((inv) => ({
    id: inv.id,
    number: inv.number,
    courseTitle: inv.courseTitle,
    status: inv.status as InvoiceRow["status"],
    totalCents: inv.totalCents,
    issuedAt: inv.issuedAt,
  }));

  return (
    <div className="space-y-5 pb-10 sm:space-y-7 sm:pb-12">
      {/* Greeting — student is the center */}
      <PageHeader
        title={`أهلاً، ${firstName}`}
        overline="DROS MATH · مساحة الطالب"
        backHref=""
        actions={
          <>
            <NextBestActionChip action={data.nextAction} />
            <span className="hidden sm:inline-flex">
              <LogoMark size={28} />
            </span>
          </>
        }
      />

      {/* 0. IDENTITY + COURSE RINGS + PLATFORM NUMBERS (reference order) */}
      <StudentOverview
        identity={data.identity}
        courses={data.enrollments.map((e) => ({ id: e.courseId, title: e.title, progress: e.progress }))}
        stats={data.stats}
      />

      {/* 1. NEXT ACTION */}
      <NextActionCard action={data.nextAction} progressPct={nextActionPct} />

      <div className="type-divider-ornament hidden sm:flex" aria-hidden>
        <span>◆</span>
      </div>

      {/* 2. MY LEARNING */}
      <MyLearningList enrollments={data.enrollments.slice(0, 4)} viewAll />

      {/* 3. MY PROGRESS */}
      <ProgressStrip stats={data.stats} />

      {/* 4 + 5. EXAMS / ACTIVITY */}
      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <ExamsCard exams={data.upcomingExams} />
        <ActivityCard items={data.recentActivity} />
      </div>

      <div className="type-divider-ornament hidden sm:flex" aria-hidden>
        <span>◆</span>
      </div>

      {/* Secondary tools */}
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <div className="min-w-0">
          <WalletCard balanceCents={data.wallet.balanceCents} transactions={data.wallet.transactions} />
        </div>

        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-section-heading">فواتيري</h2>
            <Link href="/dashboard/invoices" className="text-sm font-bold text-brand hover:underline">
              عرض الكل ←
            </Link>
          </div>
          <InvoiceTable
            invoices={invoiceRows.slice(0, 4)}
            compact
            empty={
              <EmptyState
                compact
                icon={<FileText size={16} />}
                title="لا توجد فواتير بعد."
                hint="ستظهر هنا فواتير اشتراكاتك في الكورسات."
              />
            }
          />
        </section>
      </div>
    </div>
  );
}
