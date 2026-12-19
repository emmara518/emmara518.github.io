import { Mail, Phone, UserRound } from "lucide-react";
import { Avatar } from "@/components/avatar";

/**
 * The reference dashboard opens with three blocks: the student's identity
 * card, a row of per-course progress rings, and a short platform stat table.
 *
 * Every number here comes from getStudentDashboard — no placeholder values.
 * When a course has no lessons yet the ring shows 0% with «لا دروس بعد»,
 * because that is what the progress row actually says.
 */

export type OverviewIdentity = {
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
};

export type OverviewCourse = {
  id: string;
  title: string;
  progress: { total: number; completed: number };
};

export type OverviewStats = {
  coursesCount: number;
  videosCompleted: number;
  avgProgress: number;
  examsCount: number;
  /* The platform counters, each from its own table (see getStudentDashboard). */
  minutesWatched: number;
  videoViews: number;
  examOpens: number;
  examCompletions: number;
  avgScore: number;
};

function Ring({ pct, label, caption }: { pct: number; label: string; caption: string }) {
  const size = 96;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const dash = (clamped / 100) * c;
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${clamped}%`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--brand)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center font-mono text-lg font-extrabold tabular-nums text-ink">
          {clamped}%
        </span>
      </div>
      <p className="line-clamp-2 min-h-9 text-sm font-bold leading-snug text-ink">{label}</p>
      <p className="text-xs font-semibold text-muted">{caption}</p>
    </div>
  );
}

export function StudentOverview({
  identity,
  courses,
  stats,
}: {
  identity: OverviewIdentity;
  courses: OverviewCourse[];
  stats: OverviewStats;
}) {
  const rings = courses.slice(0, 3).map((course) => {
    const { completed, total } = course.progress;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      id: course.id,
      title: course.title,
      pct,
      caption: total > 0 ? `${completed} من ${total} درس` : "لا دروس بعد",
    };
  });

  const rows: { label: string; value: string }[] = [
    /* «احصائياتك علي المنصة» — four counters, each from its own table.
       No number repeats a counter from the course block above. */
    { label: "دقايق المشاهدة", value: String(stats.minutesWatched) },
    { label: "عدد المشاهدات", value: String(stats.videoViews) },
    { label: "الامتحانات اللي فتحتها", value: String(stats.examOpens) },
    { label: "الامتحانات اللي خلصتها", value: String(stats.examCompletions) },
  ];

  return (
    <div className="space-y-5">
      {/* Identity */}
      <section
        aria-label="بيانات الطالب"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={identity.name} src={identity.avatarUrl} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold text-ink">{identity.name}</p>
            <p className="text-xs font-semibold text-muted">طالب · دروس ماث</p>
          </div>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2 sm:gap-x-6">
          <div className="flex min-w-0 items-center gap-2">
            <dt className="sr-only">الموبايل</dt>
            <Phone size={14} className="shrink-0 text-muted" />
            <dd className="truncate font-bold tabular-nums text-ink" dir="ltr">
              {identity.phone ?? "—"}
            </dd>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <dt className="sr-only">البريد الإلكتروني</dt>
            <Mail size={14} className="shrink-0 text-muted" />
            <dd className="truncate font-bold text-ink" dir="ltr">
              {identity.email ?? "—"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Per-course progress rings */}
      <section aria-label="احصائيات كورساتك" className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <UserRound size={16} className="text-brand" />
          <h2 className="type-card-heading">احصائيات كورساتك</h2>
        </div>
        {/* 1–3 rings share the row evenly and sit centred in whatever space is
            left, so a single course does not leave the card lopsided. */}
        {rings.length === 0 ? (
          <p className="py-6 text-center text-sm font-semibold text-muted">مشترك في كورس لسه؟ هتلاقي تقدمك هنا.</p>
        ) : (
          <div
            className="grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-3"
            style={{ gridTemplateColumns: rings.length < 3 ? `repeat(${rings.length}, minmax(0, 1fr))` : undefined }}
          >
            {rings.map((ring) => (
              <Ring key={ring.id} pct={ring.pct} label={ring.title} caption={ring.caption} />
            ))}
          </div>
        )}
      </section>

      {/* Platform numbers */}
      <section aria-label="احصائياتك علي المنصة" className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="type-card-heading mb-3">احصائياتك علي المنصة</h2>
        <dl className="divide-y divide-line">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm font-semibold text-muted">{row.label}</dt>
              <dd className="font-mono text-sm font-extrabold tabular-nums text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
