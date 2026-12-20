"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlarmClock } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Search highlighting: wraps query matches in a soft brand mark ── */
export function Highlight({ text, query }: { text: string; query?: string }) {
  const q = query?.trim();
  if (!q || q.length === 0) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark className="rounded-[12px] bg-brand/25 px-2 text-ink">{match}</mark>
      {after}
    </>
  );
}

/* ── Coupon expiry intelligence badge ── */
export type ExpiryState = "none" | "active" | "expiring" | "expired";

export function expiryState(expiresAt: string | null, isUsedUp = false): ExpiryState {
  if (isUsedUp) return "expired";
  if (!expiresAt) return "none";
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "expired";
  if (diff <= 7 * 86400000) return "expiring";
  return "active";
}

export function ExpiryBadge({ state, dateLabel }: { state: ExpiryState; dateLabel?: string }) {
  if (state === "none") {
    return <span className="text-xs text-muted">{dateLabel ?? "غير محدد"}</span>;
  }
  if (state === "expired") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-danger">
        <AlarmClock size={12} /> منتهي {dateLabel ? <span dir="ltr" className="tabular-nums">({dateLabel})</span> : null}
      </span>
    );
  }
  if (state === "expiring") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--gold-ink)]">
        <AlarmClock size={12} /> ينتهي قريباً {dateLabel ? <span dir="ltr" className="tabular-nums">({dateLabel})</span> : null}
      </span>
    );
  }
  return (
    <span className="tabular-nums text-xs text-muted" dir="ltr">
      {dateLabel}
    </span>
  );
}

/* ── Relative Arabic time ("قبل ٣ دقائق") ── */
export function relativeTime(iso: string | Date): string {
  const then = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "الآن";
  if (mins < 60) return `قبل ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `قبل ${hours} ${hours === 1 ? "ساعة" : hours === 2 ? "ساعتين" : "ساعات"}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `قبل ${days} ${days === 1 ? "يوم" : days === 2 ? "يومين" : "أيام"}`;
  const months = Math.floor(days / 30);
  return `قبل ${months} ${months === 1 ? "شهر" : "أشهر"}`;
}

/* ── Status vocabulary (single source for badges across the console) ── */
export const STATUS_LABEL: Record<string, { label: string; tone: "brand" | "gold" | "success" | "muted" | "danger" }> = {
  draft: { label: "مسودة", tone: "muted" },
  published: { label: "منشور", tone: "success" },
  archived: { label: "مؤرشف", tone: "danger" },
  paid: { label: "مدفوع", tone: "success" },
  pending: { label: "معلق", tone: "gold" },
  failed: { label: "فاشل", tone: "danger" },
  refunded: { label: "مسترد", tone: "muted" },
  active: { label: "نشط", tone: "success" },
  expired: { label: "منتهي", tone: "muted" },
  cancelled: { label: "ملغي", tone: "danger" },
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status]?.label ?? status;
}

export function statusTone(status: string): "brand" | "gold" | "success" | "muted" | "danger" {
  return STATUS_LABEL[status]?.tone ?? "muted";
}

/* ── Audit-log action codes → professional Arabic labels ── */
const ACTION_LABELS: Record<string, string> = {
  "users.create": "إنشاء مستخدم",
  "users.edit_profile": "تعديل ملف مستخدم",
  "users.toggle_status": "تجميد / تفعيل حساب",
  "users.change_role": "تغيير رتبة مستخدم",
  "users.set_role": "تغيير رتبة مستخدم",
  "users.activate": "تفعيل حساب",
  "users.deactivate": "تجميد حساب",
  "users.wallet_adjust": "تعديل رصيد محفظة",
  "wallet.adjust": "تعديل رصيد محفظة",
  "courses.create": "إنشاء مقرر",
  "courses.update": "تحديث مقرر",
  "courses.patch": "تعديل مقرر",
  "courses.set_status": "تغيير حالة نشر مقرر",
  "courses.update_status": "تغيير حالة نشر مقرر",
  "courses.delete": "حذف مقرر",
  "lessons.create": "إضافة درس",
  "lessons.rename": "إعادة تسمية درس",
  "videos.create": "إضافة فيديو",
  "videos.patch": "تعديل فيديو",
  "exams.create": "إنشاء امتحان",
  "exams.update": "تحديث امتحان",
  "exams.patch": "تعديل امتحان",
  "exams.toggle_publish": "نشر / إخفاء امتحان",
  "exams.delete": "حذف امتحان",
  "exam_groups.create": "إنشاء مجموعة امتحانات",
  "exam_groups.delete": "حذف مجموعة امتحانات",
  "questions.create": "إضافة سؤال للبنك",
  "questions.delete": "حذف سؤال من البنك",
  "coupons.create": "إنشاء كود",
  "coupons.batch_create": "توليد دفعة أكواد",
  "coupons.batch": "توليد دفعة أكواد",
  "coupons.toggle": "تفعيل / تعطيل كود",
  "coupons.delete": "حذف كود",
  "coupons.patch": "تعديل كود",
  "billing.manual_enroll": "تفعيل اشتراك يدوي",
  "orders.create": "عملية شراء جديدة",
  "subscriptions.cancel": "إلغاء اشتراك",
  "subscriptions.modify": "تعديل اشتراك",
  "stages.create": "إضافة مرحلة دراسية",
  "stages.update": "تعديل مرحلة دراسية",
  "stages.delete": "حذف مرحلة دراسية",
  "communications.broadcast_notification": "إرسال تنبيه جماعي",
  "community.reply": "رد على منشور",
  "community.delete_post": "حذف منشور مجتمع",
  "community_groups.create": "إنشاء مجموعة مجتمع",
  "community_groups.update": "تعديل مجموعة مجتمع",
  "community_groups.delete": "حذف مجموعة مجتمع",
  "community_groups.add_member": "إضافة عضو لمجموعة",
  "community_groups.remove_member": "إزالة عضو من مجموعة",
  "payment_channels.upsert": "إضافة / تعديل وسيلة دفع",
  "payment_channels.delete": "حذف وسيلة دفع",
  "payment_channels.reorder": "إعادة ترتيب وسائل الدفع",
  "assignments.create": "إضافة واجب",
  "assignments.grade": "تصحيح واجب",
};

/** Audit entity codes (the "الكيان" column) → Arabic noun. */
const ENTITY_LABELS: Record<string, string> = {
  users: "مستخدم",
  courses: "مقرر",
  lessons: "درس",
  videos: "فيديو",
  course_files: "ملف مقرر",
  exams: "امتحان",
  exam_groups: "مجموعة امتحانات",
  questions: "سؤال",
  coupons: "كود",
  orders: "طلب",
  invoices: "فاتورة",
  subscriptions: "اشتراك",
  stages: "مرحلة دراسية",
  wallet: "محفظة",
  billing: "عملية مالية",
  communications: "تنبيه",
  community_groups: "مجموعة مجتمع",
  community_posts: "منشور",
  community_replies: "رد مجتمع",
  payment_channels: "وسيلة دفع",
  assignments: "واجب",
  system: "النظام",
};

/** Verb part of an audit code → Arabic verb, used to compose a label for
 *  codes that are not in the hand-written map above. */
const VERB_LABELS: Record<string, string> = {
  create: "إنشاء",
  update: "تعديل",
  patch: "تعديل",
  delete: "حذف",
  set_status: "تغيير حالة",
  update_status: "تغيير حالة",
  toggle: "تفعيل / تعطيل",
  toggle_publish: "نشر / إخفاء",
  toggle_status: "تجميد / تفعيل",
  set_role: "تغيير رتبة",
  activate: "تفعيل",
  deactivate: "تجميد",
  reorder: "إعادة ترتيب",
  upsert: "حفظ",
  reply: "رد على",
  grade: "تصحيح",
  cancel: "إلغاء",
  modify: "تعديل",
  rename: "إعادة تسمية",
  add_member: "إضافة عضو إلى",
  remove_member: "إزالة عضو من",
  batch_create: "توليد دفعة من",
  wallet_adjust: "تعديل رصيد",
  edit_profile: "تعديل ملف",
  manual_enroll: "تفعيل اشتراك",
  broadcast_notification: "إرسال تنبيه في",
};

/** Human-readable label for any audit action code. Unknown codes are
 *  composed from their entity + verb so the log never collapses into a
 *  wall of identical "إجراء إداري" rows. */
export function actionLabel(action: string): string {
  const exact = ACTION_LABELS[action];
  if (exact) return exact;
  /* Automated platform actions (seeds, migrations, cron) are not admin
     operations — naming them "إجراء آلي" keeps the log honest. */
  if (action.split(".")[0] === "system") return "إجراء آلي";
  const [entity, ...rest] = action.split(".");
  const verb = rest.join(".");
  const noun = ENTITY_LABELS[entity];
  const act = VERB_LABELS[verb];
  if (noun && act) return `${act} ${noun}`;
  if (noun) return `إجراء على ${noun}`;
  return "إجراء إداري";
}

/** Arabic noun for an audit entity code, so the log stops leaking
 *  table names like "community_groups" to the admin. */
export function entityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity;
}

/* ── KPI stat card ── */
export function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  hintTone = "muted",
  iconTone = "brand",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  hintTone?: "muted" | "success" | "brand" | "gold";
  iconTone?: "brand" | "gold" | "success";
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[16px] border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:gap-4 sm:p-6">
      {/* One icon treatment for every KPI: a neutral tile. Colour on the icon
          read as four different systems (beige, pink, mint) with no rule. */}
      <div className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-surface2 text-muted">
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <p className="type-overline text-muted">{label}</p>
        {/* The number is the only thing that should shout, and it stays one
            piece: «398.25 ج.م» never wraps into two lines. */}
        <p className="kpi-value mt-0.5 whitespace-nowrap type-stat-display tabular-nums text-ink">{value}</p>
        {hint ? (
          <span
            className={cn(
              "mt-0.5 block text-xs font-semibold",
              hintTone === "muted" && "text-muted",
              hintTone === "success" && "text-success",
              hintTone === "brand" && "text-brand",
              hintTone === "gold" && "text-[var(--gold-ink)]"
            )}
          >
            {hint}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ── Section header with icon, title, hint and actions slot ── */
export function SectionHeader({
  icon: Icon,
  title,
  hint,
  actions,
  count,
  countLabel,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  actions?: ReactNode;
  count?: number;
  /** Replaces the bare number, e.g. "35 فاتورة" instead of "(35)". */
  countLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 className="inline-flex items-center gap-2 type-card-heading text-ink">
          <Icon size={18} className="shrink-0 text-brand" />
          {title}
          {countLabel ? (
            <span className="tabular-nums text-muted">({countLabel})</span>
          ) : typeof count === "number" ? (
            <span className="tabular-nums text-muted">({count})</span>
          ) : null}
        </h3>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
