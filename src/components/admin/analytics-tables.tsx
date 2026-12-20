"use client";

import { Badge, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { BarChart3, FileSpreadsheet, PlayCircle } from "lucide-react";
import type {
  AssignmentResultRow,
  ExamStatRow,
  VideoStatRow,
} from "@/lib/services/admin-analytics.service";

/**
 * شاشات الإحصائيات الثلاثة: احصائيات الفيديوهات، احصائيات الامتحانات،
 * جدول نتائج الواجبات. كل عمود محسوب من عمود موجود فعلًا في الداتا.
 */

const th = "whitespace-nowrap px-4 py-4 text-right text-xs font-bold text-muted";
const td = "px-4 py-4 align-middle text-sm text-ink";

function mins(sec: number): string {
  if (!sec) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* ar-EG joins the day and month without a space in some runtimes
   ("١٨ديسمبر ٢٠٢٦"); build the stamp from parts so it always reads with spaces. */
function stamp(date: string | null): string {
  if (!date) return "—";
  const d = new Date(date);
  const parts = new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(d);
  return parts.map((p) => p.value).join("").replace(/\s+/g, " ").trim();
}

/* "9 / 10" in an RTL row renders as "10 / 9"; the fraction is pinned LTR. */
function score(scoreValue: number | null, max: number) {
  return (
    <span dir="ltr" className="inline-block">
      {scoreValue === null ? "—" : scoreValue} / {max}
    </span>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[12px] border border-line bg-surface px-4 py-2">
      <div className="text-[11px] font-bold text-muted">{label}</div>
      <div className="mt-0.5 text-[18px] font-bold text-ink">{value}</div>
      {hint ? <div className="text-[10px] text-muted">{hint}</div> : null}
    </div>
  );
}

/* ── احصائيات الفيديوهات ── */
export function VideoStatsScreen({ rows }: { rows: VideoStatRow[] }) {
  const totalViews = rows.reduce((a, r) => a + r.views, 0);
  const watched = rows.filter((r) => r.viewers > 0);
  /* No views at all means no average — a 0/0 here used to print "100%". */
  const rated = rows.filter((r) => r.views > 0 && r.completionRate !== null);
  const avgCompletion =
    totalViews === 0 || rated.length === 0
      ? null
      : Math.round(rated.reduce((a, r) => a + (r.completionRate ?? 0), 0) / rated.length);

  return (
    <div className="space-y-4">
      <SectionHeader
        icon={PlayCircle}
        title="احصائيات الفيديوهات"
        count={rows.length}
        hint="المشاهدات ونسبة الإكمال لكل فيديو، محسوبة من تقدّم الطلاب"
      />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="عدد الفيديوهات" value={rows.length} />
        <Stat label="فيديوهات اتشاهدت" value={watched.length} />
        <Stat label="إجمالي المشاهدات" value={totalViews} />
        <Stat
          label="متوسط نسبة الإكمال"
          value={avgCompletion === null ? "—" : `${avgCompletion}%`}
          hint="للفيديوهات اللي اتشاهدت"
        />
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد فيديوهات بعد.</p>
      ) : (
        <>
          <MobileList
            items={rows}
            render={(r) => (
              <MobileRow
                key={r.id}
                title={r.title}
                badge={<Badge tone={r.viewers > 0 ? "success" : "muted"}>{r.views} مشاهدة</Badge>}
                meta={[
                  { label: "الكورس", value: r.courseTitle },
                  { label: "الدرس", value: r.lessonTitle },
                  { label: "المدة", value: mins(r.durationSec) },
                  { label: "مشاهدون", value: r.viewers },
                  { label: "نسبة الإكمال", value: r.completionRate === null ? "—" : `${r.completionRate}%` },
                  { label: "متوسط المشاهدة", value: mins(r.avgWatchedSec) },
                  { label: "آخر مشاهدة", value: stamp(r.lastViewedAt) },
                ]}
              />
            )}
          />
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px] border-collapse">
              <thead className="border-b border-line bg-subtle">
                <tr>
                  <th className={th}>الفيديو</th>
                  <th className={th}>الكورس</th>
                  <th className={th}>الدرس</th>
                  <th className={th}>المدة</th>
                  <th className={th}>مشاهدون</th>
                  <th className={th}>مشاهدات</th>
                  <th className={th}>نسبة الإكمال</th>
                  <th className={th}>متوسط المشاهدة</th>
                  <th className={th}>آخر مشاهدة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                    <td className={`${td} font-bold`}>{r.title}</td>
                    <td className={td}>{r.courseTitle}</td>
                    <td className={td}>{r.lessonTitle}</td>
                    <td className={td}>{mins(r.durationSec)}</td>
                    <td className={td}>{r.viewers}</td>
                    <td className={td}>{r.views}</td>
                    <td className={td}>{r.completionRate === null ? "—" : `${r.completionRate}%`}</td>
                    <td className={td}>{mins(r.avgWatchedSec)}</td>
                    <td className={`${td} whitespace-nowrap text-xs text-muted`}>
                      {stamp(r.lastViewedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

/* ── احصائيات الامتحانات ── */
export function ExamStatsScreen({ rows }: { rows: ExamStatRow[] }) {
  const attempts = rows.reduce((a, r) => a + r.attemptsCount, 0);
  const passed = rows.reduce((a, r) => a + r.passedCount, 0);

  return (
    <div className="space-y-4">
      <SectionHeader
        icon={BarChart3}
        title="احصائيات الامتحانات"
        count={rows.length}
        hint="المحاولات ونسبة النجاح لكل امتحان، من محاولات الطلاب المسجّلة"
      />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="عدد الامتحانات" value={rows.length} />
        <Stat label="إجمالي المحاولات" value={attempts} />
        <Stat label="محاولات ناجحة" value={passed} hint="٦٠٪ أو أكثر" />
        <Stat
          label="نسبة النجاح العامة"
          value={attempts > 0 ? `${Math.round((passed / attempts) * 100)}%` : "—"}
        />
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد امتحانات بعد.</p>
      ) : (
        <>
          <MobileList
            items={rows}
            render={(r) => (
              <MobileRow
                key={r.id}
                title={r.title}
                badge={
                  <Badge tone={(r.passRate ?? 0) >= 60 ? "success" : "gold"}>
                    {r.passRate === null ? "بدون محاولات" : `${r.passRate}% نجاح`}
                  </Badge>
                }
                meta={[
                  { label: "الكورس", value: r.courseTitle },
                  { label: "المحاولات", value: r.attemptsCount },
                  { label: "طلاب", value: r.studentsCount },
                  { label: "ناجح", value: r.passedCount },
                  { label: "متوسط الدرجة", value: r.avgPercent === null ? "—" : `${r.avgPercent}%` },
                ]}
              />
            )}
          />
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] border-collapse">
              <thead className="border-b border-line bg-subtle">
                <tr>
                  <th className={th}>الامتحان</th>
                  <th className={th}>الكورس</th>
                  <th className={th}>المحاولات</th>
                  <th className={th}>طلاب</th>
                  <th className={th}>ناجح</th>
                  <th className={th}>نسبة النجاح</th>
                  <th className={th}>متوسط الدرجة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                    <td className={`${td} font-bold`}>{r.title}</td>
                    <td className={td}>{r.courseTitle}</td>
                    <td className={td}>{r.attemptsCount}</td>
                    <td className={td}>{r.studentsCount}</td>
                    <td className={td}>{r.passedCount}</td>
                    <td className={td}>{r.passRate === null ? "—" : `${r.passRate}%`}</td>
                    <td className={td}>{r.avgPercent === null ? "—" : `${r.avgPercent}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

/* ── جدول نتائج الواجبات ── */
export function AssignmentResultsScreen({ rows }: { rows: AssignmentResultRow[] }) {
  const graded = rows.filter((r) => r.graded);
  const avg =
    graded.length > 0
      ? Math.round(
          (graded.reduce((a, r) => a + (r.score ?? 0) / (r.maxScore || 1), 0) / graded.length) * 100,
        )
      : null;

  return (
    <div className="space-y-4">
      <SectionHeader
        icon={FileSpreadsheet}
        title="جدول نتائج الواجبات"
        count={rows.length}
        hint="تسليمات الطلاب ودرجاتها — المصحّح واللي مستني تصحيح"
      />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="عدد التسليمات" value={rows.length} />
        <Stat label="مصحّحة" value={graded.length} />
        <Stat label="بانتظار التصحيح" value={rows.length - graded.length} />
        <Stat label="متوسط الدرجة" value={avg === null ? "—" : `${avg}%`} hint="للمصحّح فقط" />
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد تسليمات بعد.</p>
      ) : (
        <>
          <MobileList
            items={rows}
            render={(r) => (
              <MobileRow
                key={r.id}
                title={r.studentName}
                badge={<Badge tone={r.graded ? "success" : "gold"}>{r.graded ? "مصحّح" : "بانتظار التصحيح"}</Badge>}
                meta={[
                  { label: "الواجب", value: r.assignmentTitle },
                  { label: "الكورس", value: r.courseTitle },
                  { label: "الدرجة", value: score(r.score, r.maxScore) },
                  { label: "تاريخ التسليم", value: stamp(r.submittedAt) },
                ]}
              />
            )}
          />
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse">
              <thead className="border-b border-line bg-subtle">
                <tr>
                  <th className={th}>الواجب</th>
                  <th className={th}>الكورس</th>
                  <th className={th}>الطالب</th>
                  <th className={th}>الدرجة</th>
                  <th className={th}>الحالة</th>
                  <th className={th}>تاريخ التسليم</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                    <td className={`${td} font-bold`}>{r.assignmentTitle}</td>
                    <td className={td}>{r.courseTitle}</td>
                    <td className={td}>
                      <div className="font-semibold">{r.studentName}</div>
                      <div className="text-xs text-muted">{r.studentEmail}</div>
                    </td>
                    <td className={td}>{score(r.score, r.maxScore)}</td>
                    <td className={td}>
                      <Badge tone={r.graded ? "success" : "gold"}>{r.graded ? "مصحّح" : "بانتظار التصحيح"}</Badge>
                    </td>
                    <td className={`${td} whitespace-nowrap text-xs text-muted`}>{stamp(r.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
