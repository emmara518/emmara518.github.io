"use client";

import { cairoWallClockToIso } from "@/lib/cairo-time";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, Ban, ChevronLeft, ChevronRight, Banknote, BarChart3, BookOpen, Building2, Check, CheckCheck, CheckCircle2, Clock, Copy, CreditCard, Download, ExternalLink, Eye, EyeOff, FileText, Film, GraduationCap, GripVertical, HelpCircle, Hourglass, Image as ImageIcon, ImagePlus, KeyRound, Layers, Link2, ListChecks, Loader2, MessageSquare, MessagesSquare, Paperclip, Pencil, Plus, PlusCircle, Printer, Receipt, RefreshCw, RotateCcw, Search, Send, ShieldCheck, SlidersHorizontal, Sparkles, Ticket, Timer, Trash2, Upload, UserCheck, UserPlus, Users, Wallet, X, Zap } from "lucide-react";
import { Badge, Button, Card, FileField, Input, Select, Textarea } from "./ui";
import { Field } from "./ui-field";
import { invoicesLabel } from "@/lib/format";
import { useArabicValidation } from "@/lib/use-arabic-validation";
import { CATEGORIES, findSubFeature, type CategoryId } from "./admin/nav-config";
import { useAdminNav } from "./admin/admin-nav-context";
import { ROLE_LABELS, isAdminRole, type Role } from "@/lib/rbac";
import { formatDate, formatDateTime, formatEGP } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ExamQuestionsModal } from "@/components/exam-questions-modal";
import { AdminTable, TablePrefsProvider, type Column, type Density } from "./admin/data-table";
import { ToastViewport, useToasts } from "./admin/toast";
import { ConfirmDialog, type ConfirmRequest } from "./admin/confirm-dialog";
import { CommandPalette, useCommandPalette, type PaletteCommand } from "./admin/command-palette";
import { DraggableList } from "./admin/draggable-list";
import { StudentProfileModal } from "./admin/student-profile";
import {
  ExpiryBadge,
  Highlight,
  KpiCard,
  SectionHeader,
  actionLabel,
  entityLabel,
  expiryState,
  relativeTime,
  statusLabel,
  statusTone,
} from "./admin/primitives";
import { PasswordRequestsCard } from "@/components/password-requests-card";
import { ExamEditModal, type EditableExam } from "@/components/exam-edit-modal";
import { CourseEditModal, type EditableCourse } from "@/components/course-edit-modal";
import type {
  AttemptRow,
  CouponRow,
  CourseFileRow,
  CourseRow,
  ExamRow,
  InvoiceRow,
  LessonRow,
  OrderRow,
  Overview,
  PostRow,
  QuestionRow,
  StageRow,
  SubscriptionRow,
  UserRow,
  VideoRow,
} from "./admin/types";
import { UserProfileScreen } from "@/components/admin/user-profile-screen";
import { CommunityGroupsTableScreen, ExamGroupsTableScreen } from "@/components/admin/groups-tables";
import { CouponsManageScreen } from "@/components/admin/coupons-manage";
import { CourseCategoriesScreen, CourseSectionsScreen } from "@/components/admin/course-structure";
import { EssayFollowupScreen, EssayReviewByDateScreen, EssayReviewScreen, EssayScheduleScreen, PrepaidLessonsScreen, SessionRevocationScreen } from "@/components/admin/essay-admin";
import { ForumCommentsScreen, ForumNotificationsScreen, ForumPostsScreen } from "@/components/admin/forum-admin";
import {
  AssignmentResultsScreen,
  ExamStatsScreen,
  VideoStatsScreen,
} from "@/components/admin/analytics-tables";
import type {
  AssignmentResultRow,
  ExamStatRow,
  VideoStatRow,
} from "@/lib/services/admin-analytics.service";
import type {
  CenterRow,
  CenterGroupRow,
  CenterStudentRow,
  CenterStatRow,
} from "@/lib/services/centers.service";

/* ── Arabic UTF-8 CSV exporter utility ── */
function downloadCSV(filename: string, rows: Record<string, unknown>[], headers: { key: string; label: string }[]) {
  if (!rows || rows.length === 0) return;
  const headerLine = headers.map((h) => `"${h.label.replace(/"/g, '""')}"`).join(",");
  const dataLines = rows.map((row) =>
    headers
      .map((h) => {
        const val = row[h.key] ?? "";
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      })
      .join(",")
  );
  const csvContent = "\uFEFF" + [headerLine, ...dataLines].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const yesNo = (b: boolean) => (b ? "نعم" : "لا");

/* ── Quick filter chips with live counts ── */
function FilterChips({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-all",
              active
                ? "border-brand bg-brand/10 text-brand"
                : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
            )}
          >
            {opt.label}
            {typeof opt.count === "number" && (
              <span className={cn("ms-1.5 tabular-nums", active ? "text-brand" : "opacity-60")}>({opt.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ── Date range inputs (from / to) ── */
function DateRangeInputs({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  const hasValue = Boolean(from || to);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="date"
        value={from}
        onChange={(e) => onChange({ from: e.target.value, to })}
        aria-label="من تاريخ"
        className="h-9 cursor-pointer rounded-[12px] border border-line bg-surface px-2 text-xs tabular-nums text-ink outline-none transition-colors focus:border-brand"
      />
      <span className="text-xs text-muted">→</span>
      <input
        type="date"
        value={to}
        onChange={(e) => onChange({ from, to: e.target.value })}
        aria-label="إلى تاريخ"
        className="h-9 cursor-pointer rounded-[12px] border border-line bg-surface px-2 text-xs tabular-nums text-ink outline-none transition-colors focus:border-brand"
      />
      {hasValue && (
        <button
          type="button"
          onClick={() => onChange({ from: "", to: "" })}
          className="cursor-pointer rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:text-ink"
        >
          مسح
        </button>
      )}
    </div>
  );
}

/** Local state that re-syncs from server props whenever the server sends
 * fresh data (after router.refresh()) — using the official
 * "adjust state during render" pattern instead of an effect. */
function useSyncedState<T>(incoming: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState(incoming);
  const [prevIncoming, setPrevIncoming] = useState(incoming);
  if (prevIncoming !== incoming) {
    setPrevIncoming(incoming);
    setValue(incoming);
  }
  return [value, setValue];
}

/* ── Bulk questions text parser ──
   Expected block format:
     1. نص السؤال
     خيار أول
     خيار ثانٍ
     الإجابة: 2
*/
export function parseBulkQuestions(text: string): {
  questions: { prompt: string; options: string[]; correctIndex: number }[];
  errors: string[];
} {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const questions: { prompt: string; options: string[]; correctIndex: number }[] = [];
  const errors: string[] = [];

  blocks.forEach((block, i) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 3) {
      errors.push(`السؤال ${i + 1}: أسطر غير كافية — يلزم سؤال + خيارين على الأقل + سطر الإجابة`);
      return;
    }
    const prompt = lines[0].replace(/^\d+\s*[.)\-،]\s*/, "").trim();
    let correctIndex = -1;
    const options: string[] = [];
    for (let j = 1; j < lines.length; j++) {
      const answerMatch = lines[j].match(/^(?:الإجابة|الاجابة|الإجابه|answer)\s*[:\-]?\s*(\d+)\s*$/i);
      if (answerMatch) {
        correctIndex = parseInt(answerMatch[1], 10) - 1;
        continue;
      }
      options.push(lines[j].replace(/^[-•*]\s*/, ""));
    }
    if (correctIndex < 0) {
      errors.push(`السؤال ${i + 1}: لم يُعثر على سطر «الإجابة: رقم»`);
      return;
    }
    if (options.length < 2) {
      errors.push(`السؤال ${i + 1}: عدد الخيارات أقل من اثنين`);
      return;
    }
    if (correctIndex >= options.length) {
      errors.push(`السؤال ${i + 1}: رقم الإجابة (${correctIndex + 1}) أكبر من عدد الخيارات`);
      return;
    }
    questions.push({ prompt, options, correctIndex });
  });

  return { questions, errors };
}

/* ── Monthly revenue chart (pure CSS bars, RTL-native) ── */
function RevenueChart({ data }: { data: { month: string; total: number }[] }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  if (data.length === 0) {
    return <p className="py-8 text-center text-[18px] text-muted">لا توجد بيانات إيرادات بعد.</p>;
  }
  // One month is not a trend: a 100%-wide bar carries no information and
  // reads as an alarm. Show the number and the month instead.
  if (data.length === 1) {
    const only = data[0];
    return (
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-4">
        <span className="kpi-value whitespace-nowrap type-stat-display tabular-nums text-ink">
          {formatEGP(only.total)}
        </span>
        <span className="text-sm font-semibold text-muted">
          محصّلة في <span dir="ltr" className="font-mono">{only.month}</span>
        </span>
        <span className="basis-full text-xs font-semibold text-muted">
          شهر واحد مسجّل — يظهر الشريط الشهري تلقائيًا بعد الشهر الثاني.
        </span>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {data.map((d) => (
        <div key={d.month} className="flex items-center gap-4">
          <span className="w-16 shrink-0 text-xs font-semibold text-muted" dir="ltr">
            {d.month}
          </span>
          <div className="h-7 flex-1 overflow-hidden rounded-[12px] bg-surface2">
            <div
              className="h-full rounded-[12px] bg-[var(--sk-cta)]"
              style={{ width: `${Math.max(4, (d.total / max) * 100)}%` }}
              role="meter"
              aria-valuenow={d.total}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-label={`إيرادات ${d.month}`}
            />
          </div>
          <span className="w-24 shrink-0 text-end text-xs font-semibold tabular-nums text-ink">
            {formatEGP(d.total)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AdminConsole({
  actor,
  canManageUsers,
  overview,
  courses,
  users,
  coupons,
  orders,
  grades,
  subjects,
  centers: centersProp = [],
  centerGroups: centerGroupsProp = [],
  centerStudents: centerStudentsProp = [],
  centerStats: centerStatsProp = [],
  exams,
  attempts,
  videos,
  lessons,
  courseFiles,
  questions,
  subscriptions,
  invoices,
  communityPosts,
  stages,
  videoStats = [],
  examStats = [],
  assignmentResults = [],
  fetchErrors = [],
}: {
  actor: { name: string; role: Role };
  canManageUsers: boolean;
  overview: Overview;
  courses: CourseRow[];
  users: UserRow[];
  coupons: CouponRow[];
  orders: OrderRow[];
  grades: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
  exams: ExamRow[];
  attempts: AttemptRow[];
  videos: VideoRow[];
  lessons: LessonRow[];
  courseFiles: CourseFileRow[];
  questions: QuestionRow[];
  subscriptions: SubscriptionRow[];
  invoices: InvoiceRow[];
  communityPosts: PostRow[];
  stages: StageRow[];
  videoStats?: VideoStatRow[];
  examStats?: ExamStatRow[];
  assignmentResults?: AssignmentResultRow[];
  /** Optional list of sections whose server fetch failed. The
   *  console surfaces them in a single inline banner so the operator
   *  is never silently looking at empty tables. */
  centers?: CenterRow[];
  centerGroups?: CenterGroupRow[];
  centerStudents?: CenterStudentRow[];
  centerStats?: CenterStatRow[];
  fetchErrors?: { section: string; message: string }[];
}) {
  const router = useRouter();
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  useArabicValidation();

  /* Server data mirrored locally for optimistic updates; re-synced whenever
     the server responds with fresh props after router.refresh(). */
  const [localCourses, setLocalCourses] = useSyncedState(courses);
  const [localUsers, setLocalUsers] = useSyncedState(users);
  const [localExams, setLocalExams] = useSyncedState(exams);
  const [localCoupons, setLocalCoupons] = useSyncedState(coupons);
  const [localSubscriptions, setLocalSubscriptions] = useSyncedState(subscriptions);
  const [localStages, setLocalStages] = useSyncedState(stages);
  const [localCenters, setLocalCenters] = useSyncedState<CenterRow[]>(centersProp);
  const [localCenterGroups, setLocalCenterGroups] = useSyncedState<CenterGroupRow[]>(centerGroupsProp);
  const [localCenterStudents, setLocalCenterStudents] = useSyncedState<CenterStudentRow[]>(centerStudentsProp);
  const [localCenterStats, setLocalCenterStats] = useSyncedState<CenterStatRow[]>(centerStatsProp);
  /* study centers — form + filters */
  const [centerEditId, setCenterEditId] = useState<string | null>(null);
  const [centerForm, setCenterForm] = useState({ name: "", phone: "", address: "", managerName: "", discountPercent: "0", notes: "" });
  const [groupEditId, setGroupEditId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState({ centerId: "", name: "", gradeId: "", teacherName: "", scheduleNote: "", capacity: "0" });
  const [centerStudentForm, setCenterStudentForm] = useState({ centerId: "", groupId: "", name: "", phone: "", email: "", password: "", code: "" });
  const [centerFilters, setCenterFilters] = useState({ centerId: "all", groupId: "all", status: "all", q: "" });
  const [replaceTarget, setReplaceTarget] = useState<{ id: string; name: string; code: string | null } | null>(null);
  const [replaceCode, setReplaceCode] = useState("");

  /* ── Study centers: every mutation goes through the API and the audit trail ── */
  const emptyCenterForm = { name: "", phone: "", address: "", managerName: "", discountPercent: "0", notes: "" };

  async function saveCenter(e: FormEvent) {
    e.preventDefault();
    if (!centerForm.name.trim()) {
      pushToast("err", "اسم السنتر مطلوب");
      return;
    }
    const payload = {
      name: centerForm.name.trim(),
      phone: centerForm.phone.trim(),
      address: centerForm.address.trim(),
      managerName: centerForm.managerName.trim(),
      discountPercent: Number(centerForm.discountPercent) || 0,
      notes: centerForm.notes.trim(),
    };
    const res = centerEditId
      ? await api(`/api/v1/admin/centers/${centerEditId}`, { method: "PATCH", body: JSON.stringify(payload) })
      : await api("/api/v1/admin/centers", { method: "POST", body: JSON.stringify(payload) });
    if (res) {
      pushToast("ok", centerEditId ? "تم تعديل السنتر" : "تمت إضافة السنتر");
      setCenterEditId(null);
      setCenterForm(emptyCenterForm);
    }
  }

  async function toggleCenter(c: CenterRow) {
    const res = await api(`/api/v1/admin/centers/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res) pushToast("ok", c.isActive ? "تم تعطيل السنتر" : "تم تفعيل السنتر");
  }

  async function removeCenter(c: CenterRow) {
    const res = await api(`/api/v1/admin/centers/${c.id}`, { method: "DELETE" });
    if (res) pushToast("ok", "تم حذف السنتر");
  }

  async function saveGroup(e: FormEvent) {
    e.preventDefault();
    if (!groupForm.centerId || !groupForm.name.trim()) {
      pushToast("err", "اختر السنتر واكتب اسم المجموعة");
      return;
    }
    const payload = {
      centerId: groupForm.centerId,
      name: groupForm.name.trim(),
      gradeId: groupForm.gradeId || null,
      teacherName: groupForm.teacherName.trim(),
      scheduleNote: groupForm.scheduleNote.trim(),
      capacity: Number(groupForm.capacity) || 0,
    };
    const res = groupEditId
      ? await api(`/api/v1/admin/center-groups/${groupEditId}`, { method: "PATCH", body: JSON.stringify(payload) })
      : await api("/api/v1/admin/center-groups", { method: "POST", body: JSON.stringify(payload) });
    if (res) {
      pushToast("ok", groupEditId ? "تم تعديل المجموعة" : "تمت إضافة المجموعة");
      setGroupEditId(null);
      setGroupForm({ centerId: "", name: "", gradeId: "", teacherName: "", scheduleNote: "", capacity: "0" });
    }
  }

  async function removeGroup(g: CenterGroupRow) {
    const res = await api(`/api/v1/admin/center-groups/${g.id}`, { method: "DELETE" });
    if (res) pushToast("ok", "تم حذف المجموعة");
  }

  async function submitCenterStudent(e: FormEvent) {
    e.preventDefault();
    if (!centerStudentForm.centerId || !centerStudentForm.code.trim()) {
      pushToast("err", "اختر السنتر واكتب كود الكارت");
      return;
    }
    const res = await api("/api/v1/admin/center-students", {
      method: "POST",
      body: JSON.stringify({
        centerId: centerStudentForm.centerId,
        groupId: centerStudentForm.groupId || null,
        name: centerStudentForm.name.trim(),
        phone: centerStudentForm.phone.trim(),
        email: centerStudentForm.email.trim(),
        password: centerStudentForm.password,
        code: centerStudentForm.code.trim(),
      }),
    });
    if (res) {
      pushToast("ok", "تم تسجيل الطالب واستهلاك الكارت");
      setCenterStudentForm({ centerId: "", groupId: "", name: "", phone: "", email: "", password: "", code: "" });
    }
  }

  async function submitReplaceCard(e: FormEvent) {
    e.preventDefault();
    if (!replaceTarget || !replaceCode.trim()) {
      pushToast("err", "اختر الطالب واكتب الكود الجديد");
      return;
    }
    const res = await api(`/api/v1/admin/center-students/${replaceTarget.id}/replace-code`, {
      method: "POST",
      body: JSON.stringify({ code: replaceCode.trim() }),
    });
    if (res) {
      pushToast("ok", "تم استبدال الكارت وتحويل الاشتراك");
      setReplaceCode("");
      setReplaceTarget(null);
    }
  }

  const [localLessons, setLocalLessons] = useSyncedState(lessons);
  const [localCourseFiles, setLocalCourseFiles] = useSyncedState(courseFiles);

  /* Navigation — state lives in AdminNavProvider so the sidebar, topbar and
     palette all share it (and the URL mirrors the active view). */
  const {
    category: activeCategory,
    setCategory: setActiveCategory,
    subFeature: activeSubFeature,
    setSubFeature: setActiveSubFeature,
    setBadges,
  } = useAdminNav();
  const [globalSearch, setGlobalSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  /* Filters */
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userStatusFilter, setUserStatusFilter] = useState("all");
  const [courseStatusFilter, setCourseStatusFilter] = useState("all");
  const [examModeFilter, setExamModeFilter] = useState("all");
  const [questionTopicFilter, setQuestionTopicFilter] = useState("all");
  const [orderStatusChip, setOrderStatusChip] = useState("all");
  const [couponChip, setCouponChip] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  /* ── Feature: persisted table preferences (density + page size) ── */
  const [density, setDensity] = useState<Density>("comfortable");
  const [pageSize, setPageSize] = useState(25);

  /* ── Feature: auto-refresh + last-updated indicator ── */
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(() => new Date());

  /* ── Feature: bulk user selection ── */
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());

  /* ── Feature: student 360° profile ── */
  const [profileUser, setProfileUser] = useState<UserRow | null>(null);

  /* ── Feature: inline course price edit ── */
  const [editingPrice, setEditingPrice] = useState<{ id: string; value: string } | null>(null);

  /* Load persisted preferences after mount (avoids SSR hydration mismatch) */
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const savedDensity = localStorage.getItem("admin-density");
        if (savedDensity === "compact" || savedDensity === "comfortable") setDensity(savedDensity);
        const savedSize = Number(localStorage.getItem("admin-page-size"));
        if ([25, 50, 100].includes(savedSize)) setPageSize(savedSize);
        setAutoRefresh(localStorage.getItem("admin-auto-refresh") === "1");
      } catch {
        /* storage unavailable */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function changeDensity(next: Density) {
    setDensity(next);
    try { localStorage.setItem("admin-density", next); } catch {}
  }
  function changePageSize(next: number) {
    setPageSize(next);
    try { localStorage.setItem("admin-page-size", String(next)); } catch {}
  }
  function toggleAutoRefresh() {
    setAutoRefresh((prev) => {
      const next = !prev;
      try { localStorage.setItem("admin-auto-refresh", next ? "1" : "0"); } catch {}
      return next;
    });
  }

  /* A refresh is a real state: the table shows its skeleton while the new
     rows are in flight, so the screen never looks frozen or half-filled. */
  const [isRefreshing, startTransition] = useTransition();

  /* Auto-refresh loop (live monitoring) */
  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      startTransition(() => {
        router.refresh();
      });
      setLastRefreshed(new Date());
    }, 30000);
    return () => window.clearInterval(id);
  }, [autoRefresh, router]);

  function refreshNow() {
    startTransition(() => {
      router.refresh();
    });
    setLastRefreshed(new Date());
    pushToast("info", "تم تحديث البيانات من السيرفر.");
  }

  /* ── Feature: search helpers ── */
  function copyText(text: string, label = "تم النسخ إلى الحافظة") {
    navigator.clipboard.writeText(text);
    pushToast("info", label);
  }
  const hl = (text: string) => <Highlight text={text} query={globalSearch} />;

  function inDateRange(iso: string): boolean {
    if (dateFrom && new Date(iso) < new Date(`${dateFrom}T00:00:00`)) return false;
    if (dateTo && new Date(iso) > new Date(`${dateTo}T23:59:59`)) return false;
    return true;
  }

  /* Modals */
  const [walletModalUser, setWalletModalUser] = useState<UserRow | null>(null);
  const [walletAdjustAmount, setWalletAdjustAmount] = useState("50");
  // No pre-filled reason: every wallet adjustment must state its own cause.
  const [walletAdjustReason, setWalletAdjustReason] = useState("");
  const [walletError, setWalletError] = useState<string | null>(null);
  const [printVouchersModal, setPrintVouchersModal] = useState<string[] | null>(null);

  /* Code generator */
  const [codePrefix, setCodePrefix] = useState("MATH");
  const [codeCenterId, setCodeCenterId] = useState("");
  const [codeCenterGroupId, setCodeCenterGroupId] = useState("");
  const [codeCount, setCodeCount] = useState("10");
  const [codePercent, setCodePercent] = useState("100");
  const [codeMaxUses, setCodeMaxUses] = useState("1");
  const [codeDaysValid, setCodeDaysValid] = useState("30");
  const [codeKind, setCodeKind] = useState<"course_access" | "wallet_balance" | "course_percent">("course_access");
  const [codeCourseId, setCodeCourseId] = useState(courses[0]?.id || "");
  const [codeAmount, setCodeAmount] = useState("150");
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  /* Payment requests review (transfer screenshots → issue code) */
  type PaymentRequestRow = {
    id: string;
    amountEgp: number;
    method: string;
    senderName: string;
    screenshotKey: string;
    status: string;
    adminNote: string;
    issuedCode: string | null;
    createdAt: string;
    studentName: string;
    studentPhone: string | null;
    studentEmail: string;
  };
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestRow[]>([]);
  const [prLoaded, setPrLoaded] = useState(false);
  const [prFilter, setPrFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [prBusyId, setPrBusyId] = useState<string | null>(null);
  const [prIssueKind, setPrIssueKind] = useState<Record<string, "wallet_balance" | "course_access">>({});
  const [prIssueAmount, setPrIssueAmount] = useState<Record<string, string>>({});
  const [prIssueReason, setPrIssueReason] = useState<Record<string, string>>({});
  const [examQuestionsFor, setExamQuestionsFor] = useState<{ id: string; title: string } | null>(null);
  const [editingExam, setEditingExam] = useState<EditableExam | null>(null);
  const [editingCourse, setEditingCourse] = useState<EditableCourse | null>(null);
  const [prIssueCourse, setPrIssueCourse] = useState<Record<string, string>>({});
  const [prCopiedId, setPrCopiedId] = useState<string | null>(null);
  const [prRejectOpen, setPrRejectOpen] = useState<string | null>(null);
  const [prRejectNote, setPrRejectNote] = useState("");

  /* ── Live sidebar badges (pending work counters) + per-view document title ── */
  const viewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pendingPosts = communityPosts.filter((p) => (p.status || "approved") === "pending").length;
    const activeCoupons = localCoupons.filter(
      (c) => c.isActive && !(c.maxUses > 0 && c.usedCount >= c.maxUses)
    ).length;
    const activeSubs = localSubscriptions.filter((s) => s.status === "active").length;
    setBadges({
      forum_pending_topics: pendingPosts,
      codes_table: activeCoupons,
      subscriptions_table: activeSubs,
      payment_requests: paymentRequests.filter((r) => r.status === "pending").length,
      orders_table: orders.filter((o) => o.status === "pending").length,
    });
  }, [communityPosts, localCoupons, localSubscriptions, paymentRequests, orders, setBadges]);

  useEffect(() => {
    const el = viewRef.current;
    if (el) {
      el.classList.remove("view-enter");
      void el.offsetWidth;
      el.classList.add("view-enter");
    }
    document.title = `${
      findSubFeature(activeSubFeature)?.sub.label ?? "لوحة الإدارة"
    } · لوحة الإدارة | دروس ماث`;
  }, [activeCategory, activeSubFeature]);

  /* Manual payment */
  const [mpStudentEmail, setMpStudentEmail] = useState("");
  const [mpCourseId, setMpCourseId] = useState(courses[0]?.id || "");
  const [mpAmount, setMpAmount] = useState(courses[0] ? String(courses[0].priceCents / 100) : "200");
  const [mpMethod, setMpMethod] = useState<"vodafone_cash" | "instapay" | "center_cash">("center_cash");

  /* Course creation */
  const [cTitle, setCTitle] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cGrade, setCGrade] = useState(grades[0]?.id || "");
  const [cSubject, setCSubject] = useState(subjects[0]?.id || "");
  const [cPrice, setCPrice] = useState("250");
  const [cSummary, setCSummary] = useState("");
  const [cCover, setCCover] = useState("");
  const [cSequential, setCSequential] = useState(false);

  /* Course cover quick-edit modal */
  const [coverModal, setCoverModal] = useState<{ course: CourseRow; url: string } | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);

  /* Course content management dialog (videos manager) */
  const [contentCourseId, setContentCourseId] = useState<string | null>(null);

  /* Add lesson / video / file forms in content manager */
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [addVideoForLesson, setAddVideoForLesson] = useState<string | null>(null);
  const [nlTitle, setNlTitle] = useState("");
  const [nlDescription, setNlDescription] = useState("");
  const [nlFree, setNlFree] = useState(false);
  const [nvTitle, setNvTitle] = useState("");
  const [nvYoutubeId, setNvYoutubeId] = useState("");
  const [nvDuration, setNvDuration] = useState("0");
  const [nlBusy, setNlBusy] = useState(false);
  const [nvBusy, setNvBusy] = useState(false);

  /* Add file dialog (booklets etc.) */
  const [addFileOpen, setAddFileOpen] = useState(false);
  const [nfTitle, setNfTitle] = useState("");
  const [nfKind, setNfKind] = useState<"book" | "worksheet" | "exam_paper" | "attachment">("book");
  const [nfFree, setNfFree] = useState(false);
  const [nfFile, setNfFile] = useState<File | null>(null);
  const [nfBusy, setNfBusy] = useState(false);
  const [nfError, setNfError] = useState<string | null>(null);

  /* Question creator */
  const [qSubjectId, setQSubjectId] = useState(subjects[0]?.id || "");
const [qCourseId, setQCourseId] = useState("");
const [qCourseFilter, setQCourseFilter] = useState("all");
  const [qTopic, setQTopic] = useState("الهندسة والتحليل");
  const [qPrompt, setQPrompt] = useState("");
  const [qOpt1, setQOpt1] = useState("");
  const [qOpt2, setQOpt2] = useState("");
  const [qOpt3, setQOpt3] = useState("");
  const [qOpt4, setQOpt4] = useState("");
  const [qCorrectIdx, setQCorrectIdx] = useState("0");
  const [qExplanation, setQExplanation] = useState("");

  /* Bulk questions */
  const [bulkText, setBulkText] = useState("");
  const [bulkSubjectId, setBulkSubjectId] = useState(subjects[0]?.id || "");
  const [bulkCourseId, setBulkCourseId] = useState("");
  const [bulkTopic, setBulkTopic] = useState("عام");
  const [bulkResult, setBulkResult] = useState<{ added: number; total: number; errors: string[] } | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  /* Add student */
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [newStudentPhone, setNewStudentPhone] = useState("");
  const [newStudentPass, setNewStudentPass] = useState("12345678");

  /* Community groups management */
  const [cgList, setCgList] = useState<{ id: string; name: string; description: string; scope: string; courseId?: string | null; courseTitle?: string; stageId?: string | null; stageName?: string; coverImageUrl?: string | null; isActive: boolean; moderationRequired: boolean; sortOrder: number; postsCount: number; membersCount: number; createdAt: string }[]>([]);
  const [cgMembersOf, setCgMembersOf] = useState<{ id: string; name: string; scope: string } | null>(null);
  const [cgMembers, setCgMembers] = useState<{ id: string; userId: string; name: string; email: string; role: string }[]>([]);
  const [cgNewMemberIds, setCgNewMemberIds] = useState("");
  const [cgFormOpen, setCgFormOpen] = useState(false);
  const [cgName, setCgName] = useState("");
  const [cgDescription, setCgDescription] = useState("");
  const [cgScope, setCgScope] = useState<"public" | "course" | "stage" | "custom">("public");
  const [cgCourseId, setCgCourseId] = useState("");
  const [cgStageId, setCgStageId] = useState("");
  const [cgCover, setCgCover] = useState("");
  const [cgSortOrder, setCgSortOrder] = useState("0");
  const [cgModeration, setCgModeration] = useState(true);
  const [cgBusy, setCgBusy] = useState(false);

  // Load community groups on mount of community section
  useEffect(() => {
    if (activeCategory !== "communications" || activeSubFeature !== "community_groups") return;
    const cookie = (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "");
    let cancelled = false;
    fetch("/api/v1/admin/community-groups", { headers: { cookie: "dros_session=" + cookie } })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j.ok) return;
        // The API answers { groups: [...] }; a bare array is also accepted.
        const list = Array.isArray(j.data) ? j.data : (j.data?.groups ?? []);
        setCgList(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeCategory, activeSubFeature]);

  async function createCommunityGroup(e: FormEvent) {
    e.preventDefault();
    if (cgBusy) return;
    setCgBusy(true);
    const body: Record<string, unknown> = {
      name: cgName,
      description: cgDescription,
      scope: cgScope,
      moderationRequired: cgModeration,
      sortOrder: Number(cgSortOrder) || 0,
    };
    if (cgCover) body.coverImageUrl = cgCover;
    if (cgScope === "course" && cgCourseId) body.courseId = cgCourseId;
    if (cgScope === "stage" && cgStageId) body.stageId = cgStageId;
    if (cgScope === "custom" && cgNewMemberIds) {
      body.memberUserIds = cgNewMemberIds.split(",").map((s: string) => s.trim()).filter(Boolean);
    }
    const data = await api("/api/v1/admin/community-groups", {
      method: "POST", body: JSON.stringify(body),
    }, { noRefresh: true, silent: true });
    setCgBusy(false);
    if (!data) { pushToast("err", "فشل إنشاء المجموعة"); return; }
    setCgList((prev) => [...prev, data.group]);
    setCgName(""); setCgDescription(""); setCgScope("public");
    setCgCourseId(""); setCgStageId(""); setCgCover(""); setCgSortOrder("0");
    setCgNewMemberIds(""); setCgModeration(true); setCgFormOpen(false);
    pushToast("ok", "تم إنشاء المجموعة بنجاح");
  }

  async function toggleCgActive(g: { id: string; isActive: boolean }) {
    const res = await api(`/api/v1/admin/community-groups/${g.id}`, {
      method: "PATCH", body: JSON.stringify({ isActive: !g.isActive }),
    }, { noRefresh: true, silent: true });
    if (res) {
      setCgList((prev) => prev.map((x) => x.id === g.id ? { ...x, isActive: !g.isActive } : x));
    }
  }

  async function deleteCommunityGroup(id: string) {
    const res = await api(`/api/v1/admin/community-groups/${id}`, { method: "DELETE" }, { noRefresh: true, silent: true });
    if (res !== null) {
      setCgList((prev) => prev.filter((g) => g.id !== id));
      pushToast("ok", "تم حذف المجموعة");
    } else {
      pushToast("err", "فشل الحذف");
    }
  }

  /* Broadcast */
  const [smsTarget, setSmsTarget] = useState<"all" | "students" | "parents" | "centers" | "specific_students" | "course_students">("students");
  const [smsTitle, setSmsTitle] = useState("");
  const [smsText, setSmsText] = useState("");
  const [smsStudentIds, setSmsStudentIds] = useState("");
  const [smsStudentEmails, setSmsStudentEmails] = useState("");
  const [smsCourseId, setSmsCourseId] = useState("");

  /* Exam creator */
const [examTitle, setExamTitle] = useState("");
const [examCourseId, setExamCourseId] = useState(courses[0]?.id || "");
const [examDuration, setExamDuration] = useState("60");
const [examType, setExamType] = useState<"graded" | "practice" | "quiz" | "surprise" | "final" | "diagnostic">("graded");
const [examIsPublished, setExamIsPublished] = useState(true);
const [examGroupId, setExamGroupId] = useState("");
const [examPassingScore, setExamPassingScore] = useState("50");
const [examMaxAttempts, setExamMaxAttempts] = useState("");
const [examPerQuestionSec, setExamPerQuestionSec] = useState("");
const [examPrerequisiteId, setExamPrerequisiteId] = useState("");
const [examAvailableFrom, setExamAvailableFrom] = useState("");
const [examAvailableUntil, setExamAvailableUntil] = useState("");
const [examShuffle, setExamShuffle] = useState(true);
const [examShowResults, setExamShowResults] = useState(true);
const [examGroups, setExamGroups] = useState<{ id: string; name: string; courseId: string }[]>([]);
  /* The group's own course, chosen in the form. It used to take examCourseId,
     which starts as courses[0] — so every group was bound to the first course
     without the teacher ever picking one. */
  const [newGroupCourseId, setNewGroupCourseId] = useState("");
const [availableExams, setAvailableExams] = useState<{ id: string; title: string }[]>([]);

  // Load exam groups + available exams (for prerequisite dropdown) when the active view.
  // Guarded: these are admin endpoints, so nothing is requested unless the
  // console is actually mounted for an admin. A student page must never fire them.
  useEffect(() => {
    const actorRole = (actor as { role?: string } | undefined)?.role;
    if (actorRole !== "admin" && actorRole !== "super_admin") return;
    const cookie = (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "");
    const headers = { cookie: "dros_session=" + cookie };
    let cancelled = false;
    fetch("/api/v1/admin/exam-groups", { headers })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j.ok) return;
        // The API answers { groups: [...] }; a bare array is also accepted.
        const list = Array.isArray(j.data) ? j.data : (j.data?.groups ?? []);
        setExamGroups(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    fetch("/api/v1/admin/exams", { headers })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j.ok) {
          const data = j.data || j.data?.exams || [];
          setAvailableExams(Array.isArray(data) ? data.map((x: { id: string; title: string }) => ({ id: x.id, title: x.title })) : []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [examCourseId]);

  /* New stage form */
  const [stageName, setStageName] = useState("");
  const [stageSlug, setStageSlug] = useState("");
  const [stageOrder, setStageOrder] = useState("0");

  /* ── Helpers ── */
  function markPending(key: string) {
    setPendingIds((prev) => new Set(prev).add(key));
  }
  function unmarkPending(key: string) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  /** API caller: returns response data on success (and re-syncs from server),
   * or null on failure (error toast already shown unless silent). */
  async function api(path: string, init?: RequestInit, opts?: { silent?: boolean; noRefresh?: boolean }): Promise<any | null> {
    setBusy(true);
    try {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      const json = await res.json();
      if (!json.ok) {
        if (!opts?.silent) pushToast("err", json.error?.message ?? "فشلت العملية");
        return null;
      }
      if (!opts?.noRefresh) router.refresh();
      return json.data ?? true;
    } catch {
      if (!opts?.silent) pushToast("err", "مشكلة في الاتصال بالسيرفر");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function selectSubFeature(catId: CategoryId, subId: string) {
    setActiveCategory(catId);
    setActiveSubFeature(subId);
  }

  /* ── Payment requests review ── */
  const loadPaymentRequests = useCallback(async () => {
    try {
      const data = await api("/api/v1/admin/payment-requests", {}, { silent: true, noRefresh: true });
      if (data && data.requests) setPaymentRequests(data.requests);
    } catch {
      /* handled by api() */
    } finally {
      setPrLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeCategory !== "billing_codes" || activeSubFeature !== "payment_requests") return;
    let cancelled = false;
    fetch("/api/v1/admin/payment-requests")
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json.ok && json.data?.requests) setPaymentRequests(json.data.requests);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPrLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategory, activeSubFeature]);

  /* The approve card shows the receipt amount but the input never wrote it into
     state, so validation read an empty value and every approval was refused
     until the admin retyped the number. Seed the field from the request. */
  useEffect(() => {
    if (!paymentRequests.length) return;
    setPrIssueAmount((prev) => {
      const next = { ...prev };
      for (const r of paymentRequests) if (next[r.id] == null) next[r.id] = String(r.amountEgp ?? 0);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentRequests]);

  function handleIssueRequestCode(id: string) {
    const req = paymentRequests.find((r) => r.id === id);
    const kind = prIssueKind[id] ?? "wallet_balance";
    const requestAmount = req?.amountEgp ?? 0;
    if (kind === "course_access" && !prIssueCourse[id]) {
      pushToast("err", "اختار الكورس الأول — كود التفعيل لازم يبقى لكورس محدد");
      return;
    }
    const amountNow = Number(prIssueAmount[id] ?? requestAmount) || 0;
    const courseName = localCourses.find((c) => c.id === prIssueCourse[id])?.title ?? "—";
    setConfirmReq({
      title: kind === "wallet_balance" ? "تأكيد إصدار كود رصيد؟" : "تأكيد إصدار كود كورس؟",
      description:
        kind === "wallet_balance"
          ? `هيتضاف ${amountNow} ج.م لرصيد «${req?.studentName ?? "الطالب"}» بعد مراجعة الإيصال.${(prIssueReason[id] ?? "").trim() ? ` السبب: ${(prIssueReason[id] ?? "").trim()}.` : ""}`
          : `هيتفتح كورس «${courseName}» لـ«${req?.studentName ?? "الطالب"}» بعد مراجعة الإيصال.`,
      confirmLabel: "إصدار الكود",
      tone: "primary",
      onConfirm: () => issueRequestCodeConfirmed(id, kind, requestAmount),
    });
  }

  async function issueRequestCodeConfirmed(id: string, kind: string, requestAmount: number) {
    const body =
      kind === "wallet_balance"
        ? {
            kind,
            amountEgp: Number(prIssueAmount[id] ?? requestAmount) || 0,
            reason: (prIssueReason[id] ?? "").trim() || undefined,
          }
        : { kind, courseId: prIssueCourse[id] || undefined };
    if (kind === "wallet_balance" && (!body.amountEgp || (body.amountEgp ?? 0) <= 0)) {
      pushToast("err", "حدد مبلغ الرصيد");
      return;
    }
    if (kind === "course_access" && !body.courseId) {
      pushToast("err", "حدد الكورس");
      return;
    }
    setPrBusyId(id);
    const data = await api(`/api/v1/admin/payment-requests/${id}/issue`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setPrBusyId(null);
    if (data && data.code) {
      void navigator.clipboard.writeText(data.code);
      setPrCopiedId(id);
      setTimeout(() => setPrCopiedId(null), 2500);
      pushToast("ok", `تم إصدار الكود ${data.code} وإرساله للطالب عبر الإشعارات (منسوخ للحافظة)`);
      await loadPaymentRequests();
    }
  }

  async function handleRejectRequest(id: string) {
    setPrBusyId(id);
    const data = await api(`/api/v1/admin/payment-requests/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ note: prRejectNote }),
    });
    setPrBusyId(null);
    if (data) {
      pushToast("ok", "تم رفض الطلب وإشعار الطالب");
      setPrRejectOpen(null);
      setPrRejectNote("");
      await loadPaymentRequests();
    }
  }

  /* ── Handlers ── */
  /* Generating codes writes rows straight into the coupons table and hands the
     admin a list they cannot un-see; it used to fire on the submit press. Now
     the submit only opens a confirmation that spells out type, count and value,
     and nothing reaches the API until the admin confirms. */
  function handleBatchGenerateCodes(e: FormEvent) {
    e.preventDefault();
    const count = Math.min(100, Math.max(1, Number(codeCount) || 10));
    const kindLabel =
      codeKind === "wallet_balance" ? "شحن محفظة" : codeKind === "course_percent" ? "خصم بنسبة" : "دخول كورس";
    const valueLabel =
      codeKind === "wallet_balance"
        ? `${formatEGP((Number(codeAmount) || 0) * 100)} رصيد`
        : codeKind === "course_percent"
          ? `${Number(codePercent) || 100}% خصم`
          : localCourses.find((c) => c.id === codeCourseId)?.title ?? "من غير كورس محدد";
    setConfirmReq({
      title: "تأكيد توليد الأكواد؟",
      description: `هيتولّد ويتخزّن ${count} كود — النوع: ${kindLabel}، القيمة: ${valueLabel}، أقصى استخدامات ${Number(codeMaxUses) || 1}، صالحة ${Number(codeDaysValid) || 30} يوم.`,
      confirmLabel: "ولّد الأكواد",
      tone: "primary",
      onConfirm: generateCodesConfirmed,
    });
  }

  async function generateCodesConfirmed() {
    const data = await api("/api/v1/admin/coupons/batch", {
      method: "POST",
      body: JSON.stringify({
        prefix: codePrefix,
        count: Math.min(100, Math.max(1, Number(codeCount) || 10)),
        percentOff: Number(codePercent) || 100,
        maxUses: Number(codeMaxUses) || 1,
        daysValid: Number(codeDaysValid) || 30,
        kind: codeKind,
        amountEgp: codeKind === "wallet_balance" ? Number(codeAmount) || undefined : undefined,
        courseId: codeKind === "course_access" ? codeCourseId || undefined : undefined,
        centerId: codeKind === "course_access" && codeCenterId ? codeCenterId : undefined,
        centerGroupId: codeKind === "course_access" && codeCenterGroupId ? codeCenterGroupId : undefined,
        batchLabel: codeKind === "course_access" && codeCenterId
          ? `كروت ${localCenters.find((c) => c.id === codeCenterId)?.name ?? ""}`
          : undefined,
      }),
    });
    if (data) {
      setGeneratedCodes(data.codes || []);
      pushToast("ok", data.message ?? "تم توليد الأكواد وحفظها بنجاح");
      if (data.coupons) {
        setLocalCoupons((prev) => [
          ...data.coupons.map((c: any) => ({
            id: c.id,
            code: c.code,
            percentOff: Number(codePercent) || 100,
            maxUses: Number(codeMaxUses) || 1,
            usedCount: 0,
            isActive: true,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + Number(codeDaysValid) * 86400000).toISOString(),
          })),
          ...prev,
        ]);
      }
    }
  }

  function requestToggleUserStatus(u: UserRow) {
    if (u.isActive) {
      setConfirmReq({
        title: `تجميد حساب «${u.name}»؟`,
        description: "لن يستطيع الطالب تسجيل الدخول أو استخدام المنصة حتى إعادة التفعيل. يمكن التراجع في أي وقت.",
        confirmLabel: "تجميد الحساب",
        tone: "danger",
        onConfirm: () => applyUserStatus(u, false),
      });
    } else {
      applyUserStatus(u, true);
    }
  }

  async function applyUserStatus(u: UserRow, nextStatus: boolean) {
    const key = `user-${u.id}`;
    markPending(key);
    setLocalUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, isActive: nextStatus } : item)));
    const done = await api(`/api/v1/admin/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: nextStatus }),
    });
    if (done) {
      pushToast("ok", `تم ${nextStatus ? "تفعيل" : "تجميد"} حساب «${u.name}» بنجاح.`);
    } else {
      setLocalUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, isActive: u.isActive } : item)));
    }
    unmarkPending(key);
  }

  function requestRoleChange(u: UserRow, newRole: Role) {
    if (u.role === newRole) return;
    setConfirmReq({
      title: `تغيير رتبة «${u.name}»؟`,
      description: `ستنتقل الرتبة من «${ROLE_LABELS[u.role]}» إلى «${ROLE_LABELS[newRole]}». الرتب الأعلى تمنح صلاحيات أوسع على المنصة.`,
      confirmLabel: "تغيير الرتبة",
      tone: "primary",
      onConfirm: () => applyRoleChange(u, newRole),
    });
  }

  async function applyRoleChange(u: UserRow, newRole: Role) {
    const key = `user-${u.id}`;
    markPending(key);
    setLocalUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, role: newRole } : item)));
    const done = await api(`/api/v1/admin/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ role: newRole }),
    });
    if (done) {
      pushToast("ok", `تم تحديث دور «${u.name}» إلى ${ROLE_LABELS[newRole]}.`);
    } else {
      setLocalUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, role: u.role } : item)));
    }
    unmarkPending(key);
  }

  function handleAdjustWallet(e: FormEvent) {
    e.preventDefault();
    if (!walletModalUser) return;
    setWalletError(null);
    const amount = Number(walletAdjustAmount);
    if (isNaN(amount) || amount === 0) {
      /* The toast alone sat behind the modal, so the press read as a dead
         button. The reason now appears inside the dialog too. */
      setWalletError("اكتب مبلغ صالح للتعديل (موجب للشحن، سالب للخصم)");
      pushToast("err", "يرجى تحديد مبلغ صالح للتعديل");
      return;
    }
    if (!walletAdjustReason.trim()) {
      setWalletError("اكتب سبب التعديل — بيظهر في سجل العمليات");
      pushToast("err", "اكتب سبب التعديل — بيظهر في سجل العمليات");
      return;
    }
    /* Money never moves on one press: name, direction and amount first. */
    const user = walletModalUser;
    setConfirmReq({
      title: amount > 0 ? "تأكيد شحن المحفظة؟" : "تأكيد الخصم من المحفظة؟",
      description: `${amount > 0 ? "شحن" : "خصم"} ${Math.abs(amount)} ج.م لمحفظة «${user.name}» (الرصيد الحالي ${formatEGP(user.balanceCents)}).${walletAdjustReason.trim() ? ` السبب: ${walletAdjustReason.trim()}.` : ""}`,
      confirmLabel: amount > 0 ? "شحن الرصيد" : "خصم الرصيد",
      tone: amount > 0 ? "primary" : "danger",
      onConfirm: () => adjustWalletConfirmed(user, amount),
    });
  }

  async function adjustWalletConfirmed(walletModalUser: { id: string; name: string; balanceCents: number }, amount: number) {
    const done = await api(`/api/v1/admin/users/${walletModalUser.id}/wallet`, {
      method: "POST",
      body: JSON.stringify({ amountEgp: amount, reason: walletAdjustReason }),
    });
    if (done) {
      /* The row now shows the balance the server returned, not a local guess:
         a clamped deduction used to leave the screen saying one number and the
         server holding another. */
      const serverBalance =
        typeof (done as { balanceCents?: number }).balanceCents === "number"
          ? (done as { balanceCents: number }).balanceCents
          : null;
      setLocalUsers((prev) =>
        prev.map((item) =>
          item.id === walletModalUser.id
            ? {
                ...item,
                balanceCents:
                  serverBalance ?? Math.max(0, item.balanceCents + amount * 100),
              }
            : item
        )
      );
      pushToast(
        "ok",
        `تم ${amount >= 0 ? "شحن" : "خصم"} ${Math.abs(amount)} ج.م لمحفظة الطالب «${walletModalUser.name}» — الرصيد بقى ${formatEGP(serverBalance ?? walletModalUser.balanceCents + amount * 100)}.`
      );
      setWalletModalUser(null);
    }
  }

  async function handleCourseStatusChange(c: CourseRow, newStatus: "draft" | "published" | "archived") {
    if (c.status === newStatus) return;
    const key = `course-${c.id}`;
    markPending(key);
    setLocalCourses((prev) => prev.map((item) => (item.id === c.id ? { ...item, status: newStatus } : item)));
    const done = await api(`/api/v1/admin/courses/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });
    if (done) {
      pushToast("ok", `تم تغيير حالة المقرر «${c.title}» إلى ${statusLabel(newStatus)}.`);
    } else {
      setLocalCourses((prev) => prev.map((item) => (item.id === c.id ? { ...item, status: c.status } : item)));
    }
    unmarkPending(key);
  }

  function requestDeleteCourse(c: CourseRow) {
    setConfirmReq({
      title: `حذف مقرر «${c.title}»؟`,
      description:
        "هيتحذف نهائياً لو لسه مفيش عليه طلبات ولا اشتراكات. لو عليه تاريخ، بيتأرشف بدل الحذف — الفواتير والاشتراكات بتتحفظ، والكورس بيختفي من الطلاب الجدد.",
      confirmLabel: "حذف نهائي",
      tone: "danger",
      requireText: "حذف",
      onConfirm: async () => {
        const key = `course-${c.id}`;
        markPending(key);
        /* A course that has ever been sold can never be deleted (the invoices
           and subscriptions point at it), and until now the only answer was a
           409 toast that told the admin to archive it by hand somewhere else.
           The click now finishes the job: delete if it is clean, archive if it
           carries history. */
        const done = await api(`/api/v1/admin/courses/${c.id}/delete`, { method: "DELETE" }, { silent: true });
        if (done) {
          setLocalCourses((prev) => prev.filter((item) => item.id !== c.id));
          pushToast("ok", `تم حذف المقرر «${c.title}» نهائياً.`);
        } else {
          const archived = await api(
            `/api/v1/admin/courses/${c.id}`,
            { method: "PATCH", body: JSON.stringify({ status: "archived" }) },
            { silent: true },
          );
          if (archived) {
            setLocalCourses((prev) => prev.map((item) => (item.id === c.id ? { ...item, status: "archived" } : item)));
            pushToast("ok", `«${c.title}» عليه طلبات أو اشتراكات — اتعمل له أرشفة بدل الحذف، والفواتير محفوظة.`);
          } else {
            pushToast("err", "مقدرناش نحذف الكورس ولا نؤرشفه — جرّب تاني.");
          }
        }
        unmarkPending(key);
      },
    });
  }

  /** The status chip changes what students see, so it asks first — the same
      dialog the archive and delete paths use. */
  function handleToggleExamPublish(e: ExamRow) {
    const nextVal = !e.isPublished;
    setConfirmReq({
      title: nextVal ? `نشر امتحان «${e.title}»؟` : `إخفاء امتحان «${e.title}» عن الطلبة؟`,
      description: nextVal
        ? "هيظهر للطلبة في غرفة الكورس على طول. لو الامتحان من غير أسئلة هيترفض بالنشر."
        : "هيتشال من صفحة الطلاب وغرفة الكورس. المحاولات والنتائج بتتحفظ زي ما هي، وتقدر تنشره تاني في أي وقت.",
      confirmLabel: nextVal ? "نشر" : "إخفاء",
      tone: nextVal ? "primary" : "danger",
      onConfirm: async () => {
        const key = `exam-${e.id}`;
        markPending(key);
        setLocalExams((prev) => prev.map((item) => (item.id === e.id ? { ...item, isPublished: nextVal } : item)));
        const done = await api(`/api/v1/admin/exams/${e.id}`, {
          method: "PATCH",
          body: JSON.stringify({ isPublished: nextVal }),
        });
        if (done) {
          pushToast("ok", `تم ${nextVal ? "نشر" : "إخفاء"} الامتحان «${e.title}» بنجاح.`);
        } else {
          setLocalExams((prev) => prev.map((item) => (item.id === e.id ? { ...item, isPublished: e.isPublished } : item)));
        }
        unmarkPending(key);
      },
    });
  }

  /**
   * The button archives; it does not delete. Deleting used to take the exam's
   * attempts with it through ON DELETE CASCADE, so one click could erase a
   * class's graded papers. The row stays and the results stay; the exam simply
   * leaves the students' view.
   */
  function requestDeleteExam(ex: ExamRow) {
    setConfirmReq({
      title: `أرشفة امتحان «${ex.title}»؟`,
      description: "هيتشال من صفحة الطلاب وغرفة الكورس، لكن المحاولات والنتائج بتتحفظ زي ما هي.",
      confirmLabel: "أرشفة",
      tone: "danger",
      onConfirm: async () => {
        const key = `exam-${ex.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/exams/${ex.id}/delete`, { method: "DELETE" });
        if (done) {
          setLocalExams((prev) =>
            prev.map((item) => (item.id === ex.id ? { ...item, isPublished: false, isActive: false } : item)),
          );
          pushToast("ok", `اتأرشف الامتحان «${ex.title}» — النتائج محفوظة.`);
        }
        unmarkPending(key);
      },
    });
  }

  /** Put an archived exam back. Archiving used to be one-way: the row stayed
      archived with no button anywhere to undo it. */
  function requestRestoreExam(ex: ExamRow) {
    setConfirmReq({
      title: `استرجاع امتحان «${ex.title}» من الأرشيف؟`,
      description: "هيرجع يظهر للطلبة في غرفة الكورس، والمحاولات القديمة بتفضل زي ما هي.",
      confirmLabel: "استرجاع",
      tone: "primary",
      onConfirm: async () => {
        const key = `exam-${ex.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/exams/${ex.id}`, {
          method: "PATCH",
          body: JSON.stringify({ isActive: true }),
        });
        if (done) {
          setLocalExams((prev) => prev.map((item) => (item.id === ex.id ? { ...item, isActive: true } : item)));
          pushToast("ok", `رجع الامتحان «${ex.title}» من الأرشيف.`);
        }
        unmarkPending(key);
      },
    });
  }

  async function handleToggleCoupon(c: CouponRow) {
    const key = `coupon-${c.id}`;
    markPending(key);
    setLocalCoupons((prev) => prev.map((item) => (item.id === c.id ? { ...item, isActive: !c.isActive } : item)));
    const done = await api(`/api/v1/admin/coupons/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (done) {
      pushToast("ok", `تم ${c.isActive ? "تعطيل" : "تفعيل"} الكود «${c.code}».`);
    } else {
      setLocalCoupons((prev) => prev.map((item) => (item.id === c.id ? { ...item, isActive: c.isActive } : item)));
    }
    unmarkPending(key);
  }

  function requestDeleteCoupon(c: CouponRow) {
    setConfirmReq({
      title: `حذف الكود «${c.code}»؟`,
      description: "لن يستطيع أحد استخدام هذا الكود بعد الحذف.",
      confirmLabel: "حذف",
      tone: "danger",
      onConfirm: async () => {
        const key = `coupon-${c.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/coupons/${c.id}`, { method: "DELETE" });
        if (done) {
          setLocalCoupons((prev) => prev.filter((item) => item.id !== c.id));
          pushToast("ok", `تم حذف الكود «${c.code}».`);
        }
        unmarkPending(key);
      },
    });
  }

  function requestCancelSubscription(s: SubscriptionRow) {
    setConfirmReq({
      title: `إلغاء اشتراك «${s.studentName}» في «${s.courseTitle}»؟`,
      description: [
        `الطالب: ${s.studentName} — الكورس: ${s.courseTitle} — المبلغ المدفوع: ${formatEGP(s.priceCents)}.`,
        "الإلغاء بيمنع الطالب من الكورس فورًا، والفواتير القديمة بتفضل زي ما هي.",
        s.priceCents > 0 ? "المبلغ المدفوع مش بيرجع للمحفظة." : "المبلغ المدفوع: 0 ج.م — مفيش مبلغ هيتأثر.",
      ].join(" "),
      confirmLabel: s.priceCents > 0 ? "تأكيد الإلغاء بدون استرداد" : "تأكيد الإلغاء",
      tone: "danger",
      onConfirm: async () => {
        const key = `sub-${s.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/subscriptions/${s.id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason: "إلغاء من جدول الاشتراكات" }),
        });
        if (done) pushToast("ok", `تم إلغاء اشتراك «${s.studentName}».`);
        unmarkPending(key);
      },
    });
  }

  function requestDeleteQuestion(q: QuestionRow) {
    setConfirmReq({
      title: "حذف هذا السؤال من البنك؟",
      description: q.prompt.slice(0, 120),
      confirmLabel: "حذف",
      tone: "danger",
      onConfirm: async () => {
        const key = `question-${q.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/questions/${q.id}`, { method: "DELETE" });
        if (done) {
          pushToast("ok", "تم حذف السؤال من البنك.");
          router.refresh();
        }
        unmarkPending(key);
      },
    });
  }

  function requestDeletePost(p: PostRow) {
    setConfirmReq({
      title: `حذف منشور «${p.authorName}»؟`,
      description: p.body.slice(0, 120),
      confirmLabel: "حذف المنشور",
      tone: "danger",
      onConfirm: async () => {
        const key = `post-${p.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/community/posts/${p.id}`, { method: "DELETE" });
        if (done) {
          pushToast("ok", "تم حذف المنشور.");
          router.refresh();
        }
        unmarkPending(key);
      },
    });
  }

  /* ── Community moderation & assistant replies ── */
  type ReplyRow = {
    id: string;
    body: string;
    mediaKind: string;
    mediaKey: string | null;
    createdAt: string;
    authorName: string;
    authorRole: string;
  };
  const [postStatusFilter, setPostStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [postReplies, setPostReplies] = useState<Record<string, { loading: boolean; rows: ReplyRow[] }>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, { body: string; mediaKind: string; file: File | null }>>({});
  const [replyBusy, setReplyBusy] = useState<Record<string, boolean>>({});

  const visiblePosts = useMemo(() => {
    if (postStatusFilter === "all") return communityPosts;
    return communityPosts.filter((p) => (p.status || "approved") === postStatusFilter);
  }, [communityPosts, postStatusFilter]);

  async function setPostStatus(p: PostRow, status: "approved" | "rejected" | "pending") {
    const key = `post-${p.id}`;
    markPending(key);
    const done = await api(`/api/v1/admin/community/posts/${p.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }, { noRefresh: true });
    unmarkPending(key);
    if (done) {
      pushToast("ok", status === "approved" ? "تم اعتماد المنشور وظاهر للطلاب." : status === "rejected" ? "تم رفض المنشور." : "أُعيد المنشور لقيد المراجعة.");
      router.refresh();
    }
  }

  async function fetchReplies(postId: string) {
    setPostReplies((prev) => ({ ...prev, [postId]: { loading: true, rows: prev[postId]?.rows ?? [] } }));
    try {
      const res = await fetch(`/api/v1/admin/community/posts/${postId}/replies`);
      const json = await res.json();
      setPostReplies((prev) => ({
        ...prev,
        [postId]: { loading: false, rows: json.ok ? json.data.replies : [] },
      }));
    } catch {
      setPostReplies((prev) => ({ ...prev, [postId]: { loading: false, rows: [] } }));
    }
  }

  function toggleReplies(postId: string) {
    if (postReplies[postId]) {
      setPostReplies((prev) => {
        const next = { ...prev };
        delete next[postId];
        return next;
      });
    } else {
      void fetchReplies(postId);
    }
  }

  function updateReplyDraft(postId: string, patch: Partial<{ body: string; mediaKind: string; file: File | null }>) {
    setReplyDrafts((prev) => ({
      ...prev,
      [postId]: Object.assign({ body: "", mediaKind: "none", file: null }, prev[postId], patch),
    }));
  }

  async function submitReply(p: PostRow) {
    const draft = replyDrafts[p.id];
    if (!draft || (!draft.body.trim() && draft.mediaKind === "none")) {
      pushToast("info", "اكتب رداً أو أرفق ملفاً أولاً");
      return;
    }
    if ((draft.mediaKind === "image" || draft.mediaKind === "video" || draft.mediaKind === "file") && !draft.file) {
      pushToast("err", "اختر الملف المطلوب إرفاقه");
      return;
    }
    setReplyBusy((prev) => ({ ...prev, [p.id]: true }));
    try {
      const form = new FormData();
      form.set("body", draft.body);
      form.set("mediaKind", draft.mediaKind);
      if (draft.file) form.set("media", draft.file);
      const res = await fetch(`/api/v1/admin/community/posts/${p.id}/replies`, { method: "POST", body: form });
      const json = await res.json();
      if (json.ok) {
        pushToast("ok", "تم نشر الرد على المنشور.");
        updateReplyDraft(p.id, { body: "", mediaKind: "none", file: null });
        await fetchReplies(p.id);
        router.refresh();
      } else {
        pushToast("err", json.error?.message ?? "فشل إرسال الرد");
      }
    } catch {
      pushToast("err", "مشكلة في الاتصال بالسيرفر");
    } finally {
      setReplyBusy((prev) => ({ ...prev, [p.id]: false }));
    }
  }


  async function handleCreateCourse(e: FormEvent) {
    e.preventDefault();
    const done = await api("/api/v1/admin/courses", {
      method: "POST",
      body: JSON.stringify({
        title: cTitle,
        slug: cSlug,
        summary: cSummary,
        description: cSummary,
        gradeId: cGrade,
        subjectId: cSubject,
        priceEgp: Number(cPrice || "0"),
        coverUrl: cCover || undefined,
        requireSequential: cSequential,
      }),
    });
    if (done) {
      pushToast("ok", "اتحفظ المقرر كمسودة — انشره من الجدول عشان يظهر للطلبة.");
      setCTitle("");
      setCSlug("");
      setCSummary("");
      setCCover("");
      setCSequential(false);
      setActiveSubFeature("courses_table");
    }
  }

  async function handleSaveCover() {
    if (!coverModal) return;
    setCoverBusy(true);
    const done = await api(`/api/v1/admin/courses/${coverModal.course.id}`, {
      method: "PATCH",
      body: JSON.stringify({ coverUrl: coverModal.url }),
    });
    setCoverBusy(false);
    if (done) {
      pushToast("ok", "تم تحديث صورة غلاف الكورس.");
      setLocalCourses((prev) =>
        prev.map((c) => (c.id === coverModal.course.id ? { ...c, coverImageUrl: coverModal.url || null } : c))
      );
      setCoverModal(null);
    }
  }

  async function handleToggleSequential(course: CourseRow) {
    const next = !course.requireSequentialProgress;
    const done = await api(`/api/v1/admin/courses/${course.id}`, {
      method: "PATCH",
      body: JSON.stringify({ requireSequential: next }),
    }, { noRefresh: true });
    if (done) {
      pushToast("ok", next
        ? "تم تفعيل التسلسل الإجباري — الطالب لن ينتقل للفيديو التالي قبل إتمام الحالي."
        : "تم تعطيل التسلسل الإجباري.");
      setLocalCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, requireSequentialProgress: next } : c))
      );
    }
  }

  /* ── Reordering (exams within a course, videos within a lesson) ── */
  async function persistReorder(
    entity: "videos" | "lessons" | "exams" | "stages" | "community_groups",
    ids: string[],
  ) {
    const done = await api("/api/v1/admin/reorder", {
      method: "POST",
      body: JSON.stringify({ entity, ids }),
    }, { noRefresh: true, silent: true });
    if (!done) pushToast("err", "فشل حفظ الترتيب الجديد");
    return Boolean(done);
  }

  async function moveExam(exam: ExamRow, dir: -1 | 1) {
    const siblings = localExams
      .filter((e) => e.courseSlug === exam.courseSlug)
      .sort((a, b) => a.sortOrder - b.sortOrder || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const idx = siblings.findIndex((e) => e.id === exam.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const next = [...siblings];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    const previous = localExams;
    /* sortOrder alone changes nothing on screen: the table renders the array
       in its own order, so the two rows swap there too. */
    setLocalExams((prev) => {
      const arr = [...prev];
      const a = arr.findIndex((x) => x.id === exam.id);
      const b = arr.findIndex((x) => x.id === siblings[swapIdx].id);
      if (a >= 0 && b >= 0) [arr[a], arr[b]] = [arr[b], arr[a]];
      return arr.map((e) => {
        const pos = next.findIndex((n) => n.id === e.id);
        return pos >= 0 ? { ...e, sortOrder: pos + 1 } : e;
      });
    });
    if (await persistReorder("exams", next.map((e) => e.id))) {
      pushToast("ok", "تم تحديث ترتيب الامتحانات.");
    } else {
      setLocalExams(previous);
    }
  }

  async function moveVideo(video: VideoRow, dir: -1 | 1) {
    const siblings = videos.filter((v) => v.lessonId === video.lessonId);
    const idx = siblings.findIndex((v) => v.id === video.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const next = [...siblings];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    if (await persistReorder("videos", next.map((v) => v.id))) {
      pushToast("ok", "تم تحديث ترتيب المحاضرات.");
      router.refresh();
    }
  }

  async function moveLesson(lesson: LessonRow, dir: -1 | 1) {
    const siblings = localLessons
      .filter((l) => l.courseId === lesson.courseId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = siblings.findIndex((l) => l.id === lesson.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const next = [...siblings];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    setLocalLessons((prev) =>
      prev.map((l) => {
        const pos = next.findIndex((n) => n.id === l.id);
        return pos >= 0 ? { ...l, sortOrder: pos + 1 } : l;
      })
    );
    if (await persistReorder("lessons", next.map((l) => l.id))) pushToast("ok", "تم تحديث ترتيب الدروس.");
  }

  /* ── Per-video view limit ── */
  const [maxViewsDraft, setMaxViewsDraft] = useState<Record<string, string>>({});

  /* Phone: the two user filters fold behind one control. */
  const [usersFiltersOpen, setUsersFiltersOpen] = useState(false);
  const activeUserFilterCount =
    (userRoleFilter !== "all" ? 1 : 0) + (userStatusFilter !== "all" ? 1 : 0);

  /* ── Advanced users search ── */
  const [advQuery, setAdvQuery] = useState("");
  const [advCourse, setAdvCourse] = useState("all");
  const [advRole, setAdvRole] = useState("all");
  const [advStatus, setAdvStatus] = useState("all");
  const [advFrom, setAdvFrom] = useState("");
  const [advTo, setAdvTo] = useState("");

  const filteredAdvancedUsers = useMemo(() => {
    const q = advQuery.trim().toLowerCase();
    return localUsers.filter((u) => {
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.phone ?? "").toLowerCase().includes(q)
      )
        return false;
      if (advRole !== "all" && u.role !== advRole) return false;
      if (advStatus === "active" && !u.isActive) return false;
      if (advStatus === "frozen" && u.isActive) return false;
      if (advCourse !== "all" && !(Array.isArray(u.enrolledCourseIds) && u.enrolledCourseIds.includes(advCourse)))
        return false;
      if (advFrom && new Date(u.createdAt) < new Date(`${advFrom}T00:00:00`)) return false;
      if (advTo && new Date(u.createdAt) > new Date(`${advTo}T23:59:59`)) return false;
      return true;
    });
  }, [localUsers, advQuery, advRole, advStatus, advCourse, advFrom, advTo]);

  async function saveMaxViews(video: VideoRow) {
    const raw = (maxViewsDraft[video.id] ?? "").trim();
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 1)) {
      pushToast("err", "أدخل عدداً صحيحاً للمشاهدات أو اتركه فارغاً لغير محدود");
      return;
    }
    const done = await api(`/api/v1/admin/videos/${video.id}`, {
      method: "PATCH",
      body: JSON.stringify({ maxViews: value }),
    }, { noRefresh: true, silent: true });
    if (done === null) {
      pushToast("err", "فشل تحديث عدد المشاهدات");
      return;
    }
    pushToast("ok", value == null ? "المشاهدات غير محدودة لهذا الفيديو." : `تم تحديد ${value} مشاهدات كحد أقصى.`);
    router.refresh();
  }

  /* ── Inline rename (lesson / video) inside the course content dialog ── */
  type RenameTarget =
    | { kind: "lesson"; id: string; title: string }
    | { kind: "video"; id: string; title: string; youtubeId: string };
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [renameBusy, setRenameBusy] = useState(false);

  function updateRename(fields: Partial<RenameTarget>) {
    setRenameTarget((prev) => (prev ? ({ ...prev, ...fields } as RenameTarget) : prev));
  }

  async function saveRename() {
    if (!renameTarget) return;
    const title = renameTarget.title.trim();
    if (title.length < 2) {
      pushToast("err", "العنوان قصير جداً");
      return;
    }
    setRenameBusy(true);
    let okDone = false;
    if (renameTarget.kind === "lesson") {
      okDone = await api(`/api/v1/admin/lessons/${renameTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      }, { noRefresh: true, silent: true }) !== null;
      if (okDone) {
        setLocalLessons((prev) => prev.map((l) => (l.id === renameTarget.id ? { ...l, title } : l)));
      }
    } else {
      const ytId = renameTarget.youtubeId.trim();
      if (!/^[A-Za-z0-9_-]{11}$/.test(ytId)) {
        setRenameBusy(false);
        pushToast("err", "معرّف يوتيوب لازم يكون ١١ حرف بالظبط (زي dQw4w9WgXcQ)");
        return;
      }
      okDone = await api(`/api/v1/admin/videos/${renameTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title, youtubeId: ytId }),
      }, { noRefresh: true, silent: true }) !== null;
    }
    setRenameBusy(false);
    if (!okDone) {
      pushToast("err", "فشل حفظ التعديل — تأكد من تسجيل الدخول بصلاحيات المشرف");
      return;
    }
    pushToast("ok", "تم حفظ التعديل بنجاح.");
    setRenameTarget(null);
    router.refresh();
  }

  async function createNewLesson(e: FormEvent) {
    e.preventDefault();
    if (!contentCourseId) return;
    const title = nlTitle.trim();
    if (title.length < 2) { pushToast("err", "أدخل عنواناً صحيحاً"); return; }
    setNlBusy(true);
    const data = await api("/api/v1/admin/lessons", {
      method: "POST",
      body: JSON.stringify({ courseId: contentCourseId, title, description: nlDescription, isFreePreview: nlFree }),
    }, { noRefresh: true, silent: true });
    setNlBusy(false);
    if (!data) { pushToast("err", "فشل إنشاء الدرس"); return; }
    setLocalLessons((prev) => [...prev, data.lesson]);
    setNlTitle(""); setNlDescription(""); setNlFree(false); setAddLessonOpen(false);
    pushToast("ok", "تم إضافة الدرس بنجاح");
  }

  async function createNewVideo(e: FormEvent) {
    e.preventDefault();
    if (!addVideoForLesson) return;
    const title = nvTitle.trim();
    const ytId = nvYoutubeId.trim();
    if (title.length < 2) { pushToast("err", "أدخل عنواناً"); return; }
    if (!/^[A-Za-z0-9_-]{11}$/.test(ytId)) { pushToast("err", "معرّف يوتيوب لازم يكون ١١ حرف بالظبط (زي dQw4w9WgXcQ)"); return; }
    setNvBusy(true);
    const data = await api("/api/v1/admin/videos", {
      method: "POST",
      /* The field is labelled in minutes but the API stores seconds: typing 5
         used to save 5s, so the course showed "0 دقيقة". */
      body: JSON.stringify({ lessonId: addVideoForLesson, title, youtubeVideoId: ytId, durationSec: Math.round((Number(nvDuration) || 0) * 60) }),
    }, { noRefresh: true, silent: true });
    setNvBusy(false);
    if (!data) { pushToast("err", "فشل إضافة الفيديو"); return; }
    router.refresh();
    setNvTitle(""); setNvYoutubeId(""); setNvDuration("0"); setAddVideoForLesson(null);
    pushToast("ok", "تم إضافة الفيديو بنجاح");
  }

  async function deleteCourseFile(fileId: string) {
    const done = await api(`/api/v1/admin/course-files/${fileId}`, { method: "DELETE" }, { noRefresh: true, silent: true });
    if (done) {
      setLocalCourseFiles((prev) => prev.filter((f) => f.id !== fileId));
      pushToast("ok", "تم حذف الملف");
    } else {
      pushToast("err", "فشل الحذف");
    }
  }

  async function uploadCourseFileAction(e: FormEvent) {
    e.preventDefault();
    if (!contentCourseId) return;
    if (!nfFile) { setNfError("اختر ملفاً أولاً"); return; }
    if (!nfTitle.trim()) { setNfError("أدخل عنواناً"); return; }
    setNfBusy(true); setNfError(null);
    const form = new FormData();
    form.append("courseId", contentCourseId);
    form.append("title", nfTitle);
    form.append("kind", nfKind);
    form.append("isFreePreview", String(nfFree));
    form.append("file", nfFile);
    const res = await fetch("/api/v1/admin/course-files", { method: "POST", body: form });
    const json = await res.json().catch(() => null);
    setNfBusy(false);
    if (!json?.ok) { setNfError(json?.error?.message ?? "فشل الرفع"); return; }
    router.refresh();
    setAddFileOpen(false); setNfTitle(""); setNfFile(null); setNfFree(false);
    pushToast("ok", "تم رفع الملف بنجاح");
  }

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    const done = await api("/api/v1/admin/users/create-student", {
      method: "POST",
      body: JSON.stringify({
        name: newStudentName,
        email: newStudentEmail,
        password: newStudentPass,
        phone: newStudentPhone,
      }),
    });
    if (done) {
      pushToast("ok", `تم تسجيل حساب الطالب «${newStudentName}» بنجاح.`);
      setNewStudentName("");
      setNewStudentEmail("");
      setNewStudentPhone("");
      setActiveSubFeature("users_table");
    }
  }

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault();
    /* Two ways in: «حفظ كمسودة» creates the exam empty so questions can be added
       after it, «حفظ ونشر» publishes it — and publishing an empty exam is refused
       by the API with a message that names the draft path. Before this the only
       button published, so a new exam could never be created at all. */
    /* FormData does not carry the button that submitted the form, so reading
       `intent` from it always came back null and every click published. The
       submitter is on the native event. */
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const asDraft = submitter?.value === "draft";
    /* The form marks its publish fields `required`, and the browser refuses to
       submit — silently, with no request and no toast — while one is empty. A
       draft does not need them, so its button carries formNoValidate; the title
       is the one field a draft cannot do without, and it answers with a toast
       instead of a dead click. */
    if (asDraft && examTitle.trim().length < 3) {
      pushToast("err", "اكتب عنوان الامتحان الأول — المسودة محتاجة عنوان.");
      return;
    }
    const body: Record<string, unknown> = {
      title: examTitle,
      courseId: examCourseId,
      durationMin: Number(examDuration) || 60,
      type: examType,
      isPublished: asDraft ? false : examIsPublished,
      passingScore: Number(examPassingScore) || 50,
      shuffleQuestions: examShuffle,
      showResultsImmediately: examShowResults,
    };
    if (examGroupId) body.groupId = examGroupId;
    if (examMaxAttempts && Number(examMaxAttempts) > 0) body.maxAttempts = Number(examMaxAttempts);
    if (examPerQuestionSec && Number(examPerQuestionSec) > 0) body.perQuestionSec = Number(examPerQuestionSec);
    if (examPrerequisiteId) body.prerequisiteExamId = examPrerequisiteId;
    // datetime-local is a wall clock with no zone; the API takes a real instant.
    // Send Cairo time, explicitly converted.
    const availableFrom = cairoWallClockToIso(examAvailableFrom);
    const availableUntil = cairoWallClockToIso(examAvailableUntil);
    if (availableFrom) body.availableFrom = availableFrom;
    if (availableUntil) body.availableUntil = availableUntil;
    const done = await api("/api/v1/admin/exams", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (done) {
      pushToast(
        "ok",
        asDraft
          ? `اتحفظ الامتحان «${examTitle}» كمسودة — ضيف أسئلته من زر «الأسئلة» في الجدول، وبعدها انشره.`
          : `تم إنشاء الامتحان «${examTitle}» بنجاح.`,
      );
      setExamTitle("");
      setExamGroupId("");
      setExamMaxAttempts("");
      setExamPerQuestionSec("");
      setExamPrerequisiteId("");
      setExamAvailableFrom("");
      setExamAvailableUntil("");
      setActiveSubFeature("exams_table");
    }
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    if (!qCourseId) {
      pushToast("err", "اختر الكورس الذي ينتمي إليه السؤال.");
      return;
    }
    const options = [qOpt1, qOpt2, qOpt3, qOpt4].map((o) => o.trim()).filter(Boolean);
    if (options.length < 2) {
      pushToast("err", "يجب إدخال خيارين على الأقل للسؤال.");
      return;
    }
    const done = await api("/api/v1/admin/questions", {
      method: "POST",
      body: JSON.stringify({
        subjectId: qSubjectId,
        courseId: qCourseId,
        topic: qTopic || "عام",
        prompt: qPrompt,
        options: [qOpt1, qOpt2, qOpt3, qOpt4],
        correctIndex: Number(qCorrectIdx) || 0,
        explanation: qExplanation || "",
        marks: 1,
        difficulty: 2,
      }),
    });
    if (done) {
      pushToast("ok", "تمت إضافة السؤال بنجاح إلى بنك الأسئلة.");
      setQPrompt("");
      setQOpt1("");
      setQOpt2("");
      setQOpt3("");
      setQOpt4("");
      setQExplanation("");
      setActiveSubFeature("questions_table");
    }
  }

  /* Activating a student by hand writes an order, an invoice and a
     subscription — three money rows — and it used to fire on the submit press
     with no confirmation. */
  function handleManualEnroll(e: FormEvent) {
    e.preventDefault();
    const amount = Number(mpAmount) || 0;
    const course = localCourses.find((c) => c.id === mpCourseId);
    setConfirmReq({
      title: "تأكيد التفعيل اليدوي؟",
      description: `هيتعمل اشتراك للطالب ${mpStudentEmail} في «${course?.title ?? "الكورس المختار"}» بمبلغ ${formatEGP(amount * 100)}، وهيتسجل أوردر وفاتورة بالاسم ده.`,
      confirmLabel: "فعّل الاشتراك",
      tone: "primary",
      onConfirm: async () => {
        const done = await api("/api/v1/admin/billing/manual-enroll", {
          method: "POST",
          body: JSON.stringify({
            studentEmail: mpStudentEmail,
            courseId: mpCourseId,
            method: mpMethod,
            amountEgp: amount,
          }),
        });
        if (done) {
          pushToast("ok", `تم تفعيل اشتراك الطالب (${mpStudentEmail}) بنجاح وإصدار الفاتورة.`);
          setMpStudentEmail("");
          setActiveSubFeature("subscriptions_table");
        }
      },
    });
  }

  /* A broadcast reaches every student in the audience and cannot be taken back,
     so the send waits for an explicit confirmation that names the audience. */
  function handleSendBroadcast(e: FormEvent) {
    e.preventDefault();
    if (!smsTitle.trim() || !smsText.trim()) {
      pushToast("err", "اكتب عنوان ونص التنبيه أولاً.");
      return;
    }
    const body: Record<string, unknown> = { target: smsTarget, title: smsTitle, body: smsText };
    const audienceLabel =
      smsTarget === "all"
        ? "جميع المستخدمين المسجلين"
        : smsTarget === "students"
          ? "الطلاب فقط"
          : smsTarget === "parents"
            ? "أولياء الأمور"
            : smsTarget === "centers"
              ? "السناتر"
              : smsTarget === "course_students"
                ? `طلاب كورس «${localCourses.find((c) => c.id === smsCourseId)?.title ?? "—"}»`
                : "طلاب محددون";
    if (smsTarget === "specific_students") {
      if (smsStudentIds.trim()) body.studentIds = smsStudentIds.split(",").map((s) => s.trim()).filter(Boolean);
      if (smsStudentEmails.trim()) body.studentEmails = smsStudentEmails.split(",").map((s) => s.trim()).filter(Boolean);
      if (!body.studentIds && !body.studentEmails) {
        pushToast("err", "أضف معرف أو إيميل طالب واحد على الأقل.");
        return;
      }
    }
    if (smsTarget === "course_students") {
      if (!smsCourseId) { pushToast("err", "اختر الكورس أولاً"); return; }
      body.courseId = smsCourseId;
    }
    setConfirmReq({
      title: "إرسال تنبيه جماعي",
      description: `هيتبعت «${smsTitle.trim()}» إلى ${audienceLabel}. الإرسال لا يمكن التراجع عنه.`,
      confirmLabel: "أرسل التنبيه",
      tone: "danger",
      onConfirm: async () => {
        const data = await api("/api/v1/admin/communications/broadcast", {
          method: "POST",
          body: JSON.stringify(body),
        });
        if (data) {
          pushToast("ok", data.message ?? "تم إرسال التنبيه بنجاح.");
          setSmsTitle("");
          setSmsText("");
          setSmsStudentIds("");
          setSmsStudentEmails("");
          setSmsCourseId("");
        }
      },
    });
  }

  async function handleBulkImport() {
    if (!bulkCourseId) {
      pushToast("err", "اختر الكورس الذي تنتمي إليه الأسئلة.");
      return;
    }
    const { questions: parsed, errors } = parseBulkQuestions(bulkText);
    if (parsed.length === 0) {
      setBulkResult({ added: 0, total: 0, errors });
      pushToast("err", "لم يُعثر على أي سؤال صالح في النص المُلصق.");
      return;
    }
    setBulkBusy(true);
    setBulkResult(null);
    let added = 0;
    const failErrors: string[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const q = parsed[i];
      const done = await api(
        "/api/v1/admin/questions",
        {
          method: "POST",
          body: JSON.stringify({
            subjectId: bulkSubjectId,
            courseId: bulkCourseId,
            topic: bulkTopic || "عام",
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: "",
            marks: 1,
            difficulty: 2,
          }),
        },
        { silent: true, noRefresh: true }
      );
      if (done) added++;
      else failErrors.push(`السؤال ${i + 1}: ${q.prompt.slice(0, 60)}…`);
    }
    setBulkBusy(false);
    setBulkResult({ added, total: parsed.length, errors: [...errors, ...failErrors] });
    if (added > 0) {
      pushToast("ok", `تم إدراج ${added} من ${parsed.length} سؤالاً في البنك.`);
      router.refresh();
      if (added === parsed.length) setBulkText("");
    } else {
      pushToast("err", "فشل إدراج جميع الأسئلة — راجع التفاصيل أسفل النموذج.");
    }
  }

  async function handleAddStage(e: FormEvent) {
    e.preventDefault();
    const data = await api("/api/v1/admin/stages", {
      method: "POST",
      body: JSON.stringify({ name: stageName, slug: stageSlug || undefined, sortOrder: Number(stageOrder) || 0 }),
    });
    if (data) {
      setLocalStages((prev) => [...prev, { id: data.id, name: data.name, slug: data.slug, sortOrder: data.sortOrder }]);
      pushToast("ok", `تمت إضافة المرحلة «${data.stage?.name ?? data.name ?? ""}» بنجاح.`);
      setStageName("");
      setStageSlug("");
      setStageOrder("0");
    }
  }

  async function handleUpdateStage(stage: StageRow, patch: { name?: string; sortOrder?: number }) {
    const key = `stage-${stage.id}`;
    markPending(key);
    const done = await api(`/api/v1/admin/stages/${stage.id}`, { method: "PATCH", body: JSON.stringify(patch) });
    if (done) {
      setLocalStages((prev) => prev.map((s) => (s.id === stage.id ? { ...s, ...patch } : s)));
      pushToast("ok", "تم تحديث المرحلة.");
    }
    unmarkPending(key);
  }

  function requestDeleteStage(stage: StageRow) {
    setConfirmReq({
      title: `حذف مرحلة «${stage.name}»؟`,
      description: "قد تؤثر على تصنيف الصفوف المرتبطة بها.",
      confirmLabel: "حذف",
      tone: "danger",
      onConfirm: async () => {
        const key = `stage-${stage.id}`;
        markPending(key);
        const done = await api(`/api/v1/admin/stages/${stage.id}`, { method: "DELETE" });
        if (done) {
          setLocalStages((prev) => prev.filter((s) => s.id !== stage.id));
          pushToast("ok", `تم حذف المرحلة «${stage.name}».`);
        }
        unmarkPending(key);
      },
    });
  }

  function printVouchers() {
    document.body.classList.add("printing-voucher");
    window.print();
    document.body.classList.remove("printing-voucher");
  }

  /* ── Derived data ── */
  const filteredUsers = useMemo(() => {
    return localUsers.filter((u) => {
      const matchSearch =
        !globalSearch ||
        u.name.toLowerCase().includes(globalSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(globalSearch.toLowerCase());
      const matchRole = userRoleFilter === "all" || u.role === userRoleFilter;
      const matchStatus =
        userStatusFilter === "all" ||
        (userStatusFilter === "active" && u.isActive) ||
        (userStatusFilter === "inactive" && !u.isActive);
      return matchSearch && matchRole && matchStatus;
    });
  }, [localUsers, globalSearch, userRoleFilter, userStatusFilter]);

  const filteredCourses = useMemo(() => {
    return localCourses.filter((c) => {
      const matchSearch =
        !globalSearch ||
        c.title.toLowerCase().includes(globalSearch.toLowerCase()) ||
        c.gradeName.toLowerCase().includes(globalSearch.toLowerCase()) ||
        c.subjectName.toLowerCase().includes(globalSearch.toLowerCase());
      const matchStatus = courseStatusFilter === "all" || c.status === courseStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [localCourses, globalSearch, courseStatusFilter]);

  const filteredExams = useMemo(() => {
    return localExams.filter((e) => {
      const matchSearch =
        !globalSearch ||
        e.title.toLowerCase().includes(globalSearch.toLowerCase()) ||
        e.courseTitle.toLowerCase().includes(globalSearch.toLowerCase());
      const matchMode = examModeFilter === "all" || e.type === examModeFilter;
      return matchSearch && matchMode;
    });
  }, [localExams, globalSearch, examModeFilter]);

  /* Where each exam sits inside its course, derived from the same ordering the
     swap uses. The arrows must read this, not the raw sortOrder: with every row
     at sortOrder 0 the old guard enabled a move that could never happen. */
  const examPositions = useMemo(() => {
    const map = new Map<string, { index: number; size: number }>();
    const byCourse = new Map<string, ExamRow[]>();
    for (const e of localExams) {
      const group = byCourse.get(e.courseSlug);
      if (group) group.push(e);
      else byCourse.set(e.courseSlug, [e]);
    }
    for (const group of byCourse.values()) {
      group
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .forEach((e, index) => map.set(e.id, { index, size: group.length }));
    }
    return map;
  }, [localExams]);

  const questionTopics = useMemo(() => Array.from(new Set(questions.map((q) => q.topic))).sort(), [questions]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchSearch =
        !globalSearch ||
        q.prompt.toLowerCase().includes(globalSearch.toLowerCase()) ||
        q.topic.toLowerCase().includes(globalSearch.toLowerCase());
      const matchTopic = questionTopicFilter === "all" || q.topic === questionTopicFilter;
      const matchCourse = qCourseFilter === "all" || q.courseId === qCourseFilter;
      return matchSearch && matchTopic && matchCourse;
    });
  }, [questions, globalSearch, questionTopicFilter, qCourseFilter]);

  const filteredCoupons = useMemo(() => {
    return localCoupons.filter((c) => {
      const matchSearch = !globalSearch || c.code.toLowerCase().includes(globalSearch.toLowerCase());
      const usedUp = c.maxUses > 0 && c.usedCount >= c.maxUses;
      const exp = expiryState(c.expiresAt, usedUp);
      const matchChip =
        couponChip === "all" ||
        (couponChip === "active" && c.isActive && exp !== "expired") ||
        (couponChip === "inactive" && !c.isActive) ||
        (couponChip === "expiring" && exp === "expiring") ||
        (couponChip === "expired" && exp === "expired");
      return matchSearch && matchChip;
    });
  }, [localCoupons, globalSearch, couponChip]);

  const couponChipOptions = useMemo(() => {
    const count = (pred: (c: CouponRow) => boolean) => localCoupons.filter(pred).length;
    const usedUp = (c: CouponRow) => c.maxUses > 0 && c.usedCount >= c.maxUses;
    return [
      { value: "all", label: "الكل", count: localCoupons.length },
      { value: "active", label: "فعال", count: count((c) => c.isActive && expiryState(c.expiresAt, usedUp(c)) !== "expired") },
      { value: "expiring", label: "ينتهي قريباً", count: count((c) => expiryState(c.expiresAt, usedUp(c)) === "expiring") },
      { value: "expired", label: "منتهي", count: count((c) => expiryState(c.expiresAt, usedUp(c)) === "expired") },
      { value: "inactive", label: "معطل", count: count((c) => !c.isActive) },
    ];
  }, [localCoupons]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchSearch =
        !globalSearch ||
        o.studentName.toLowerCase().includes(globalSearch.toLowerCase()) ||
        o.studentEmail.toLowerCase().includes(globalSearch.toLowerCase()) ||
        o.courseTitle.toLowerCase().includes(globalSearch.toLowerCase());
      const matchStatus = orderStatusChip === "all" || o.status === orderStatusChip;
      return matchSearch && matchStatus && inDateRange(o.createdAt);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, globalSearch, orderStatusChip, dateFrom, dateTo]);

  const filteredSubscriptions = useMemo(() => {
    return localSubscriptions.filter((s) => {
      return (
        !globalSearch ||
        s.studentName.toLowerCase().includes(globalSearch.toLowerCase()) ||
        s.studentEmail.toLowerCase().includes(globalSearch.toLowerCase()) ||
        s.courseTitle.toLowerCase().includes(globalSearch.toLowerCase())
      );
    });
  }, [localSubscriptions, globalSearch]);

  const orderChipOptions = useMemo(() => {
    const count = (pred: (o: OrderRow) => boolean) => orders.filter(pred).length;
    return [
      { value: "all", label: "الكل", count: orders.length },
      { value: "paid", label: "مدفوع", count: count((o) => o.status === "paid") },
      { value: "pending", label: "معلق", count: count((o) => o.status === "pending") },
      { value: "failed", label: "فاشل", count: count((o) => o.status === "failed") },
      { value: "refunded", label: "مسترد", count: count((o) => o.status === "refunded") },
    ];
  }, [orders]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter((a) => inDateRange(a.submittedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts, dateFrom, dateTo]);

  /* Exam results analytics (pass rate + score distribution) */
  const resultsAnalytics = useMemo(() => {
    if (filteredAttempts.length === 0) return null;
    const pcts = filteredAttempts.map((a) => Math.round((a.score / (a.totalMarks || 1)) * 100));
    const pass = pcts.filter((p) => p >= 50).length;
    const buckets = [
      { label: "ضعيف (أقل من 50%)", count: pcts.filter((p) => p < 50).length, tone: "bg-danger/60" },
      { label: "مقبول (50–69%)", count: pcts.filter((p) => p >= 50 && p < 70).length, tone: "bg-gold/60" },
      { label: "جيد (70–84%)", count: pcts.filter((p) => p >= 70 && p < 85).length, tone: "bg-brand/40" },
      { label: "ممتاز (85%+)", count: pcts.filter((p) => p >= 85).length, tone: "bg-brand" },
    ];
    return {
      total: filteredAttempts.length,
      passRate: Math.round((pass / pcts.length) * 100),
      avg: Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length),
      best: Math.max(...pcts),
      worst: Math.min(...pcts),
      buckets,
    };
  }, [filteredAttempts]);

  /* Question bank insights (topics + difficulty spread) */
  const questionInsights = useMemo(() => {
    if (questions.length === 0) return null;
    const byDifficulty = [1, 2, 3, 4, 5].map((level) => ({
      level,
      count: questions.filter((q) => q.difficulty === level).length,
    }));
    const topTopics = [...questionTopics.slice(0, 5)];
    return { byDifficulty, topTopics, total: questions.length };
  }, [questions, questionTopics]);

  /* ── Feature: command palette (Ctrl+K / "/"/ "?") ── */
  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const navCommands: PaletteCommand[] = CATEGORIES.flatMap((cat) =>
      cat.subFeatures.map((sub) => ({
        id: `nav-${cat.id}-${sub.id}`,
        label: sub.label,
        group: cat.label,
        keywords: cat.description,
        icon: <sub.icon size={16} />,
        run: () => selectSubFeature(cat.id, sub.id),
      }))
    );
    const actions: PaletteCommand[] = [
      {
        id: "act-generate-codes",
        label: "توليد أكواد تفعيل",
        group: "إجراءات سريعة",
        keywords: "أكواد كوبونات سنتر",
        icon: <Sparkles size={16} />,
        run: () => selectSubFeature("billing_codes", "create_codes"),
      },
      {
        id: "act-add-student",
        label: "إضافة طالب جديد",
        group: "إجراءات سريعة",
        keywords: "طالب حساب تسجيل",
        icon: <UserPlus size={16} />,
        run: () => selectSubFeature("users", "add_student"),
      },
      {
        id: "act-manual-payment",
        label: "تفعيل اشتراك يدوي (دفع سنتر)",
        group: "إجراءات سريعة",
        keywords: "دفع كاش فودافون",
        icon: <CreditCard size={16} />,
        run: () => selectSubFeature("billing_codes", "manual_payment"),
      },
      {
        id: "act-broadcast",
        label: "إرسال تنبيه جماعي",
        group: "إجراءات سريعة",
        keywords: "رسائل إشعارات sms",
        icon: <Send size={16} />,
        run: () => selectSubFeature("communications", "sms_messages"),
      },
      {
        id: "act-refresh",
        label: "تحديث البيانات من السيرفر",
        group: "إجراءات سريعة",
        keywords: "refresh reload",
        icon: <RefreshCw size={16} />,
        run: refreshNow,
      },
      {
        id: "act-auto-refresh",
        label: autoRefresh ? "إيقاف التحديث التلقائي (30 ثانية)" : "تشغيل التحديث التلقائي (30 ثانية)",
        group: "إجراءات سريعة",
        keywords: "auto refresh live",
        icon: <Zap size={16} />,
        run: toggleAutoRefresh,
      },
      {
        id: "act-view-site",
        label: "عرض المنصة كما يراها الطالب",
        group: "إجراءات سريعة",
        keywords: "site preview",
        icon: <ExternalLink size={16} />,
        run: () => window.open("/courses", "_blank"),
      },
    ];
    return [...actions, ...navCommands];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [density, autoRefresh]);

  const { open: paletteOpen, setOpen: setPaletteOpen } = useCommandPalette(paletteCommands);
  /* Phone: secondary toolbar actions live behind a «المزيد» menu. */
  const [moreOpen, setMoreOpen] = useState(false);

  /* ── Feature: bulk user activation / freeze ── */
  const selectedUsers = useMemo(
    () => localUsers.filter((u) => selectedUserIds.has(u.id)),
    [localUsers, selectedUserIds]
  );

  function requestBulkUserStatus(nextStatus: boolean) {
    const targets = selectedUsers.filter((u) => u.isActive !== nextStatus);
    if (targets.length === 0) {
      pushToast("info", "العناصر المحددة في الحالة المطلوبة بالفعل.");
      return;
    }
    setConfirmReq({
      title: nextStatus
        ? `تفعيل ${targets.length} حساباً محدداً؟`
        : `تجميد ${targets.length} حساباً محدداً؟`,
      description: nextStatus
        ? "سيستطيع الطلاب المحددون تسجيل الدخول واستخدام المنصة."
        : "لن يستطيع الطلاب المحددون تسجيل الدخول حتى إعادة تفعيلهم.",
      confirmLabel: nextStatus ? "تفعيل الجميع" : "تجميد الجميع",
      tone: nextStatus ? "primary" : "danger",
      onConfirm: async () => {
        const keys = targets.map((u) => `user-${u.id}`);
        keys.forEach(markPending);
        setLocalUsers((prev) =>
          prev.map((item) => (selectedUserIds.has(item.id) ? { ...item, isActive: nextStatus } : item))
        );
        let ok = 0;
        for (const u of targets) {
          const done = await api(
            `/api/v1/admin/users/${u.id}`,
            { method: "PATCH", body: JSON.stringify({ isActive: nextStatus }) },
            { silent: true, noRefresh: true }
          );
          if (done) ok++;
        }
        keys.forEach(unmarkPending);
        setSelectedUserIds(new Set());
        router.refresh();
        pushToast(ok === targets.length ? "ok" : "err", `تم تحديث ${ok} من ${targets.length} حساباً.`);
      },
    });
  }

  /* ── Feature: duplicate course ── */
  function requestDuplicateCourse(c: CourseRow) {
    const gradeId = grades.find((g) => g.name === c.gradeName)?.id;
    const subjectId = subjects.find((s) => s.name === c.subjectName)?.id;
    if (!gradeId || !subjectId) {
      pushToast("err", "تعذر تحديد الصف أو المادة الأصلية للمضاعفة.");
      return;
    }
    setConfirmReq({
      title: `إنشاء نسخة من «${c.title}»؟`,
      description: "ستُنشأ نسخة بمحتوى مطابق بعنوان ورابط مميزين، تبقى مسودة حتى تنشرها.",
      confirmLabel: "إنشاء النسخة",
      tone: "primary",
      onConfirm: async () => {
        const suffix = Date.now().toString(36).slice(-4);
        const done = await api("/api/v1/admin/courses", {
          method: "POST",
          body: JSON.stringify({
            title: `${c.title} — نسخة`.slice(0, 140),
            slug: `${c.slug}-copy-${suffix}`.slice(0, 90),
            summary: "",
            description: "",
            gradeId,
            subjectId,
            priceEgp: c.priceCents / 100,
          }),
        });
        if (done) pushToast("ok", "تم إنشاء نسخة المقرر كمسودة — عدّلها ثم انشرها.");
      },
    });
  }

  /* ── Feature: inline course price edit ── */
  async function savePriceInline(c: CourseRow) {
    if (!editingPrice || editingPrice.id !== c.id) return;
    const egp = Number(editingPrice.value);
    if (isNaN(egp) || egp < 0 || egp === c.priceCents / 100) {
      setEditingPrice(null);
      return;
    }
    const key = `course-${c.id}`;
    markPending(key);
    const done = await api(`/api/v1/admin/courses/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ priceEgp: egp }),
    });
    if (done) {
      setLocalCourses((prev) => prev.map((item) => (item.id === c.id ? { ...item, priceCents: Math.round(egp * 100) } : item)));
      pushToast("ok", `تم تحديث سعر «${c.title}» إلى ${formatEGP(Math.round(egp * 100))}.`);
    }
    setEditingPrice(null);
    unmarkPending(key);
  }

  /* ── Table column definitions ── */
  const courseColumns: Column<CourseRow>[] = [
    {
      key: "cover",
      header: "الغلاف",
      render: (c) => (
        <button
          type="button"
          onClick={() => setCoverModal({ course: c, url: c.coverImageUrl ?? "" })}
          title="تعديل صورة الغلاف"
          aria-label={`تعديل غلاف ${c.title}`}
          className="group relative block size-14 cursor-pointer overflow-hidden rounded-[12px] border border-line bg-surface2 transition-colors hover:border-brand/60"
        >
          {c.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.coverImageUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-muted">
              <ImageIcon size={16} />
            </span>
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <ImagePlus size={15} className="text-white" />
          </span>
        </button>
      ),
    },
    {
      key: "title",
      header: "عنوان المقرر",
      sortValue: (c) => c.title,
      render: (c) => (
        <div>
          <p className="font-semibold text-ink">{c.title}</p>
<span className="text-xs text-muted" dir="ltr">
            {c.slug}
          </span>
        </div>
      ),
    },
    {
      key: "grade",
      header: "الصف والمادة",
      sortValue: (c) => c.gradeName,
      render: (c) => <span className="text-muted">{c.gradeName} · {c.subjectName}</span>,
    },
    {
      key: "lessons",
      header: "الدروس",
      sortValue: (c) => c.lessonsCount,
      render: (c) => <span className="tabular-nums font-semibold">{c.lessonsCount} درس</span>,
    },
    {
      key: "price",
      header: "السعر",
      sortValue: (c) => c.priceCents,
      render: (c) => <span className="font-semibold tabular-nums text-brand">{formatEGP(c.priceCents)}</span>,
    },
    {
      key: "status",
      header: "حالة النشر",
      render: (c) => (
        <select
          value={c.status}
          onChange={(e) => handleCourseStatusChange(c, e.target.value as CourseRow["status"])}
          aria-label={`حالة نشر ${c.title}`}
          disabled={pendingIds.has(`course-${c.id}`)}
          className={cn(
            "cursor-pointer rounded-[12px] border px-2 py-2 text-xs font-semibold outline-none transition-colors",
            c.status === "published" && "border-success/30 bg-success/10 text-success",
            c.status === "draft" && "border-line bg-surface2 text-muted",
            c.status === "archived" && "border-danger/30 bg-danger/10 text-danger"
          )}
        >
          <option value="published">منشور (ظاهر للطلاب)</option>
          <option value="draft">مسودة (مخفي)</option>
          <option value="archived">مؤرشف</option>
        </select>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (c) => (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditingCourse({
                id: c.id,
                title: c.title,
                summary: c.summary ?? "",
                priceCents: c.priceCents,
                gradeId: c.gradeId ?? null,
                subjectId: c.subjectId ?? null,
                status: c.status,
                requireSequentialProgress: c.requireSequentialProgress,
              })
            }
            aria-label={`تعديل ${c.title}`}
            title="تعديل الكورس"
            className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            onClick={() => setCoverModal({ course: c, url: c.coverImageUrl ?? "" })}
            aria-label={`تعديل غلاف ${c.title}`}
            title="تعديل الغلاف"
            className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand"
          >
            <ImagePlus size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleToggleSequential(c)}
            aria-pressed={c.requireSequentialProgress}
            title={c.requireSequentialProgress ? "التسلسل الإجباري مفعّل — اضغط للتعطيل" : "تفعيل التسلسل الإجباري للفيديوهات"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-[12px] border px-2 py-2 text-xs transition-colors",
              c.requireSequentialProgress
                ? "border-success/40 bg-success/10 text-success"
                : "border-line text-muted hover:border-brand/50 hover:text-brand"
            )}
          >
            <Link2 size={14} />
          </button>
          <Link
            href={`/courses/${c.slug}`}
            target="_blank"
            aria-label={`معاينة ${c.title}`}
            title="معاينة"
            className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs font-semibold text-brand transition-colors hover:border-brand/50"
          >
            <Eye size={14} />
          </Link>
          <button
            type="button"
            onClick={() => requestDeleteCourse(c)}
            aria-label={`حذف ${c.title}`}
            title="حذف"
            className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  const orderColumns: Column<OrderRow>[] = [
    {
      key: "student",
      header: "الطالب",
      sortValue: (o) => o.studentName,
      render: (o) => (
        <div>
          <p className="font-semibold text-ink">{o.studentName}</p>
          <span className="text-xs text-muted" dir="ltr">{o.studentEmail}</span>
        </div>
      ),
    },
    {
      key: "course",
      header: "المقرر",
      render: (o) => <span className="text-muted">{o.courseTitle}</span>,
    },
    {
      key: "total",
      header: "الإجمالي",
      sortValue: (o) => o.totalCents,
      render: (o) => <span className="font-semibold tabular-nums text-brand">{formatEGP(o.totalCents)}</span>,
    },
    {
      key: "discount",
      header: "الخصم",
      sortValue: (o) => o.discountCents,
      render: (o) =>
        o.discountCents > 0 ? (
          <span className="tabular-nums text-[var(--gold-ink)]">{formatEGP(o.discountCents)}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "status",
      header: "الحالة",
      render: (o) => <Badge tone={statusTone(o.status)}>{statusLabel(o.status)}</Badge>,
    },
    {
      key: "date",
      header: "التاريخ",
      sortValue: (o) => new Date(o.createdAt).getTime(),
      render: (o) => <span className="text-muted tabular-nums" dir="ltr">{formatDate(o.createdAt)}</span>,
    },
  ];

  const examColumns: Column<ExamRow>[] = [
    {
      key: "order",
      header: "الترتيب",
      render: (e) => {
        const pos = examPositions.get(e.id);
        /* A course with a single exam has nothing to order: showing one live
           arrow that can only return early is the dead button this fixes. */
        const orderable = (pos?.size ?? 0) > 1;
        return (
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-[12px] bg-surface2 text-xs font-bold tabular-nums text-muted">
              {(pos?.index ?? 0) + 1}
            </span>
            {orderable ? (
              <>
                <button
                  type="button"
                  onClick={() => moveExam(e, -1)}
                  disabled={pos!.index === 0}
                  aria-label={`تحريك ${e.title} لأعلى`}
                  className="grid size-6 cursor-pointer place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-brand disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => moveExam(e, 1)}
                  disabled={pos!.index === pos!.size - 1}
                  aria-label={`تحريك ${e.title} لأسفل`}
                  className="grid size-6 cursor-pointer place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-brand disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown size={13} />
                </button>
              </>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "title",
      header: "عنوان الامتحان",
      sortValue: (e) => e.title,
      render: (e) => (
        <div>
          <p className="font-semibold text-ink">{e.title}</p>
          <span className="text-xs text-muted">{e.courseTitle}</span>
        </div>
      ),
    },
    {
      key: "mode",
      header: "النوع",
      render: (e) => {
        const t = String(e.type || "graded");
        const tones: Record<string, "brand" | "gold" | "success" | "muted" | "danger"> = {
          graded: "gold",
          practice: "brand",
          quiz: "success",
          surprise: "danger",
          final: "gold",
          diagnostic: "muted",
        };
        const labels: Record<string, string> = {
          graded: "رسمي بدرجات",
          practice: "تدريبي",
          quiz: "كويز",
          surprise: "مفاجئ",
          final: "نهائي",
          diagnostic: "تشخيصي",
        };
        return (
          <Badge tone={tones[t] || "brand"}>
            {labels[t] || t}
          </Badge>
        );
      },
    },
    {
      key: "duration",
      header: "المدة",
      sortValue: (e) => e.durationMin,
      render: (e) => <span className="tabular-nums text-muted">{e.durationMin} دقيقة</span>,
    },
    {
      key: "attempts",
      header: "حد المحاولات",
      sortValue: (e) => (e.maxAttempts == null ? 999 : e.maxAttempts),
      render: (e) => (
        <span className="tabular-nums">
          <span className="font-semibold text-ink">{e.maxAttempts == null ? "∞" : e.maxAttempts}</span>
          <span className="ms-1 text-xs text-muted">({e.attemptsCount} مستخدمة)</span>
        </span>
      ),
    },
    {
      key: "avg",
      header: "متوسط الدرجات",
      sortValue: (e) => e.avgScore,
      render: (e) => <span className="font-semibold tabular-nums text-brand">{e.avgScore}%</span>,
    },
    {
      key: "publish",
      header: "النشر",
      render: (e) => (
        <button
          type="button"
          onClick={() => handleToggleExamPublish(e)}
          disabled={pendingIds.has(`exam-${e.id}`)}
          aria-pressed={e.isPublished}
          className={cn(
            "cursor-pointer rounded-[12px] border px-2 py-2 text-xs font-semibold transition-all",
            e.isPublished
              ? "border-success/30 bg-success/10 text-success hover:bg-success/20"
              : "border-line bg-surface2 text-muted hover:text-ink"
          )}
        >
          {/* Archiving writes isPublished=false + isActive=false, so a row that is
              neither published nor active is archived, not a hidden draft. */}
          {e.isPublished ? "منشور ومتاح" : e.isActive === false ? "مؤرشف" : "مسودة مخفية"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (e) => (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setExamQuestionsFor({ id: e.id, title: e.title })}
            aria-label={`إدارة أسئلة ${e.title}`}
            title="إدارة الأسئلة"
            className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand cursor-pointer"
          >
            <ListChecks size={14} />
            <span className="hidden sm:inline">الأسئلة</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setEditingExam({
                id: e.id,
                title: e.title,
                description: e.description ?? null,
                type: String(e.type || "graded"),
                durationMin: e.durationMin,
                maxAttempts: e.maxAttempts ?? null,
                passingScore: e.passingScore ?? 50,
                shuffleQuestions: Boolean(e.shuffleQuestions),
                showResultsImmediately: Boolean(e.showResultsImmediately),
                availableFrom: e.availableFrom ?? null,
                availableUntil: e.availableUntil ?? null,
                isPublished: e.isPublished,
              })
            }
            aria-label={`تعديل ${e.title}`}
            title="تعديل"
            className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand cursor-pointer"
          >
            <Pencil size={14} />
            <span className="hidden sm:inline">تعديل</span>
          </button>
          {e.isActive === false ? (
            <button
              type="button"
              onClick={() => requestRestoreExam(e)}
              aria-label={`استرجاع ${e.title} من الأرشيف`}
              title="استرجاع من الأرشيف"
              className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand cursor-pointer"
            >
              <RotateCcw size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => requestDeleteExam(e)}
              aria-label={`أرشفة ${e.title}`}
              title="أرشفة"
              className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  const questionColumns: Column<QuestionRow>[] = [
    {
      key: "prompt",
      header: "نص السؤال",
      sortValue: (q) => q.prompt,
      render: (q) => (
        <div className="max-w-xs">
          <p className="line-clamp-2 font-semibold text-ink">{q.prompt}</p>
          {q.explanation ? <p className="mt-0.5 line-clamp-1 text-xs text-muted">{q.explanation}</p> : null}
        </div>
      ),
    },
    {
      key: "topic",
      header: "الفرع والموضوع",
      sortValue: (q) => q.topic,
      render: (q) => <span className="text-muted">{q.subjectName} · {q.topic}</span>,
    },
    {
      key: "options",
      header: "الخيارات",
      sortValue: (q) => q.options?.length ?? 0,
      render: (q) => <span className="tabular-nums text-muted">{q.options?.length ?? 4} خيارات</span>,
    },
    {
      key: "correct",
      header: "الإجابة الصحيحة",
      render: (q) => (
        <span className="font-semibold text-success">
          الخيار ({(q.correctIndex ?? 0) + 1}): {q.options?.[q.correctIndex] ?? "—"}
        </span>
      ),
    },
    {
      key: "difficulty",
      header: "الصعوبة",
      sortValue: (q) => q.difficulty,
      render: (q) => (
        <Badge tone={q.difficulty > 3 ? "danger" : q.difficulty > 1 ? "gold" : "success"}>
          مستوى {q.difficulty}/5
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (q) => (
        <button
          type="button"
          onClick={() => requestDeleteQuestion(q)}
          aria-label="حذف السؤال"
          title="حذف"
          className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      ),
    },
  ];

  const attemptColumns: Column<AttemptRow>[] = [
    {
      key: "student",
      header: "الطالب",
      sortValue: (a) => a.studentName,
      render: (a) => (
        <div>
          <p className="font-semibold text-ink">{a.studentName}</p>
          <span className="text-xs text-muted" dir="ltr">{a.studentEmail}</span>
        </div>
      ),
    },
    {
      key: "exam",
      header: "الامتحان",
      render: (a) => <span className="text-muted">{a.examTitle}</span>,
    },
    {
      key: "score",
      header: "الدرجة",
      sortValue: (a) => (a.score / (a.totalMarks || 1)) * 100,
      render: (a) => (
        <span className="font-semibold tabular-nums text-ink">
          {a.score} / {a.totalMarks}
        </span>
      ),
    },
    {
      key: "pct",
      header: "النسبة",
      render: (a) => {
        const pct = Math.round((a.score / (a.totalMarks || 1)) * 100);
        return <Badge tone={pct >= 85 ? "success" : pct >= 50 ? "gold" : "danger"}>{pct}%</Badge>;
      },
    },
    {
      key: "date",
      header: "التاريخ",
      sortValue: (a) => new Date(a.submittedAt).getTime(),
      render: (a) => <span className="text-muted tabular-nums" dir="ltr">{formatDate(a.submittedAt)}</span>,
    },
  ];

  const couponColumns: Column<CouponRow>[] = [
    {
      key: "code",
      header: "الكود",
      sortValue: (c) => c.code,
      render: (c) => (
        <span className="font-mono font-semibold text-ink select-all" dir="ltr">{c.code}</span>
      ),
    },
    {
      key: "type",
      header: "النوع",
      render: (c) => (
        <Badge tone={c.kind === "course_access" ? "brand" : c.kind === "wallet_balance" ? "gold" : "outline"}>
          {c.kind === "course_access" ? "كارت كورس" : c.kind === "wallet_balance" ? "رصيد محفظة" : "خصم"}
        </Badge>
      ),
    },
    {
      key: "percent",
      header: "القيمة",
      sortValue: (c) => c.percentOff,
      render: (c) => {
        if (c.percentOff && c.percentOff > 0) {
          return <span className="font-semibold tabular-nums text-brand">{c.percentOff}%</span>;
        }
        if (c.amountCents && c.amountCents > 0) {
          return <span className="font-semibold tabular-nums text-brand">{formatEGP(c.amountCents)}</span>;
        }
        return <span className="text-muted text-xs">—</span>;
      },
    },
    {
      key: "usage",
      header: "حالة الاستخدام",
      sortValue: (c) => c.usedCount,
      render: (c) => {
        if (c.usedCount >= c.maxUses) {
          return (
            <span className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-2 py-2 text-xs font-bold text-success">
              <CheckCircle2 size={11} />
              تم الاستخدام
            </span>
          );
        }
        if (c.usedCount > 0) {
          return (
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-2 py-2 text-xs font-bold text-[var(--gold-ink)]">
              <Hourglass size={11} />
              {c.usedCount} / {c.maxUses} (جزئي)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface2 px-2 py-2 text-xs font-bold text-muted">
            <Ticket size={11} />
            {c.usedCount} / {c.maxUses} (متاح)
          </span>
        );
      },
    },
    {
      key: "status",
      header: "الحالة",
      render: (c) => (
        <button
          type="button"
          onClick={() => handleToggleCoupon(c)}
          disabled={pendingIds.has(`coupon-${c.id}`)}
          aria-pressed={c.isActive}
          className={cn(
            "cursor-pointer rounded-[12px] border px-2 py-2 text-xs font-semibold transition-all",
            c.isActive
              ? "border-success/30 bg-success/10 text-success hover:bg-success/20"
              : "border-line bg-surface2 text-muted hover:text-ink"
          )}
        >
          {c.isActive ? "فعال" : "معطل"}
        </button>
      ),
    },
    {
      key: "expiry",
      header: "الصلاحية",
      sortValue: (c) => (c.expiresAt ? new Date(c.expiresAt).getTime() : 0),
      render: (c) => (
        <span className="text-muted tabular-nums" dir="ltr">
          {c.expiresAt ? formatDate(c.expiresAt) : "غير محدد"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (c) => (
        <button
          type="button"
          onClick={() => requestDeleteCoupon(c)}
          aria-label={`حذف الكود ${c.code}`}
          title="حذف"
          className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      ),
    },
  ];

  const subscriptionColumns: Column<SubscriptionRow>[] = [
    {
      key: "student",
      header: "المستخدم",
      sortValue: (s) => s.studentName,
      render: (s) => (
        <div>
          <p className="font-semibold text-ink">{s.studentName}</p>
          <span className="text-xs text-muted" dir="ltr">{s.studentEmail}</span>
        </div>
      ),
    },
    {
      key: "course",
      header: "الكورس",
      sortValue: (s) => s.courseTitle,
      render: (s) => <span className="font-semibold text-ink">{s.courseTitle}</span>,
    },
    {
      key: "price",
      header: "السعر",
      sortValue: (s) => s.priceCents,
      render: (s) => <span className="tabular-nums text-brand">{formatEGP(s.priceCents)}</span>,
    },
    {
      key: "status",
      header: "الحالة",
      render: (s) => <Badge tone={statusTone(s.status)}>{statusLabel(s.status)}</Badge>,
    },
    {
      key: "end",
      header: "ينتهي",
      sortValue: (s) => (s.endsAt ? new Date(s.endsAt).getTime() : 0),
      render: (s) => (
        <span className="text-muted tabular-nums" dir="ltr">
          {s.endsAt ? formatDate(s.endsAt) : "غير محدد"}
        </span>
      ),
    },
    {
      key: "start",
      header: "البداية",
      sortValue: (s) => new Date(s.startsAt).getTime(),
      render: (s) => <span className="text-muted tabular-nums" dir="ltr">{formatDate(s.startsAt)}</span>,
    },
    {
      key: "ref",
      header: "المعرّف",
      render: (s) => (
        <button
          type="button"
          onClick={() => copyText(s.id, "تم نسخ معرّف الاشتراك")}
          title={`نسخ المعرّف الكامل: ${s.id}`}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line px-2 py-2 font-mono text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand"
          dir="ltr"
        >
          …{s.id.slice(-8)}
          <Copy size={11} />
        </button>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (s) => (
        <button
          type="button"
          onClick={() => requestCancelSubscription(s)}
          aria-label={`إلغاء اشتراك ${s.studentName}`}
          title="إلغاء الاشتراك"
          disabled={s.status !== "active"}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger disabled:pointer-events-none disabled:opacity-40"
        >
          <Ban size={14} />
          <span>إلغاء</span>
        </button>
      ),
    },
  ];

  const invoiceColumns: Column<InvoiceRow>[] = [
    {
      key: "number",
      header: "رقم الفاتورة",
      sortValue: (i) => i.number,
      render: (i) => <span className="font-mono font-semibold text-brand" dir="ltr">{i.number}</span>,
    },
    {
      key: "user",
      header: "المستخدم",
      render: (i) =>
        i.studentName ? (
          <div>
            <p className="font-semibold text-ink">{i.studentName}</p>
            {i.studentEmail && (
              <span className="text-xs text-muted" dir="ltr">{i.studentEmail}</span>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
    {
      key: "total",
      header: "الإجمالي",
      sortValue: (i) => i.totalCents,
      render: (i) => <span className="font-semibold tabular-nums text-ink">{formatEGP(i.totalCents)}</span>,
    },
    {
      key: "date",
      header: "تاريخ الإصدار",
      sortValue: (i) => new Date(i.issuedAt).getTime(),
      render: (i) => <span className="text-muted tabular-nums" dir="ltr">{formatDate(i.issuedAt)}</span>,
    },
  ];

  const userColumns: Column<UserRow>[] = [
    {
      key: "user",
      header: "المستخدم",
      sortValue: (u) => u.name,
      render: (u) => (
        <div>
          <button
            type="button"
            onClick={() => setProfileUser(u)}
            title="عرض الملف الكامل للطالب"
            className="cursor-pointer font-semibold text-ink underline-offset-4 transition-colors hover:text-brand hover:underline"
          >
            {hl(u.name)}
          </button>
          <span className="flex items-center gap-2 text-xs text-muted">
            <span dir="ltr">{u.email}</span>
            <button
              type="button"
              onClick={() => copyText(u.email, `تم نسخ بريد ${u.name}`)}
              aria-label={`نسخ بريد ${u.name}`}
              className="cursor-pointer rounded-[12px] p-0.5 transition-colors hover:bg-surface2 hover:text-brand"
            >
              <Copy size={11} />
            </button>
          </span>
        </div>
      ),
    },
    {
      key: "role",
      header: "الرتبة",
      sortValue: (u) => u.role,
      render: (u) =>
        canManageUsers ? (
          <select
            value={u.role}
            onChange={(e) => requestRoleChange(u, e.target.value as Role)}
            aria-label={`رتبة ${u.name}`}
            disabled={pendingIds.has(`user-${u.id}`)}
            className="cursor-pointer rounded-[12px] border border-line bg-surface px-2 py-2 text-xs font-semibold text-ink outline-none transition-colors focus:border-brand"
          >
            {/* Every role the database can hold. A parent (or centre) account
                used to render as "طالب", so any save silently demoted them. */}
            {u.role === "parent" && <option value="parent">ولي أمر</option>}
            {u.role === "center" && <option value="center">سنتر</option>}
            <option value="student">طالب</option>
            <option value="teacher">مدرّس</option>
            <option value="assistant">مساعد</option>
            <option value="admin">مدير</option>
          </select>
        ) : (
          <Badge tone="muted">{ROLE_LABELS[u.role]}</Badge>
        ),
    },
    {
      key: "balance",
      header: "المحفظة",
      sortValue: (u) => u.balanceCents,
      /* Money is a number, not a warning: the crimson brand colour read as an
         error on every row. */
      render: (u) => <span className="font-semibold tabular-nums text-ink">{formatEGP(u.balanceCents)}</span>,
    },
    {
      key: "status",
      header: "الحالة",
      render: (u) => (
        <button
          type="button"
          onClick={() => requestToggleUserStatus(u)}
          disabled={pendingIds.has(`user-${u.id}`)}
          aria-pressed={u.isActive}
          className={cn(
            "cursor-pointer rounded-[12px] border px-2 py-2 text-xs font-semibold transition-all",
            u.isActive
              ? "border-success/30 bg-success/10 text-success hover:border-danger/30 hover:bg-danger/10 hover:text-danger"
              : "border-danger/30 bg-danger/10 text-danger hover:border-success/30 hover:bg-success/10 hover:text-success"
          )}
        >
          {u.isActive ? "نشط ومفعل" : "مجمد / معطل"}
        </button>
      ),
    },
    {
      key: "wallet",
      header: "إجراءات المحفظة",
      className: "text-center",
      render: (u) => (
        <Button
          type="button"
          onClick={() => setWalletModalUser(u)}
          variant="outline"
          size="sm"
          className="h-9 gap-2 text-xs"
        >
          <Wallet size={13} className="text-muted" />
          تعديل المحفظة
        </Button>
      ),
    },
  ];

  const fileColumns: Column<CourseFileRow>[] = [
    {
      key: "title",
      header: "اسم المذكرة",
      sortValue: (f) => f.title,
      render: (f) => <p className="font-semibold text-ink">{f.title}</p>,
    },
    {
      key: "course",
      header: "المقرر",
      render: (f) => <span className="text-muted">{f.courseTitle}</span>,
    },
    {
      key: "kind",
      header: "النوع",
      render: (f) => <Badge tone="brand">{f.kind.toUpperCase()}</Badge>,
    },
    {
      key: "size",
      header: "الحجم",
      sortValue: (f) => f.sizeBytes,
      render: (f) => <span className="tabular-nums text-muted">{(f.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>,
    },
    {
      key: "preview",
      header: "معاينة مجانية",
      render: (f) => (
        <Badge tone={f.isFreePreview ? "success" : "muted"}>{f.isFreePreview ? "نعم" : "للمشتركين"}</Badge>
      ),
    },
    {
      /* deleteCourseFile existed but nothing called it: a memo could be
         uploaded and never removed from the console. */
      key: "actions",
      header: "إجراءات",
      className: "text-center",
      hideOnMobile: true,
      render: (f) => (
        <button
          type="button"
          onClick={() =>
            setConfirmReq({
              title: "حذف الملف",
              description: `سيتم حذف «${f.title}» من ${f.courseTitle} نهائياً.`,
              confirmLabel: "احذف الملف",
              tone: "danger",
              onConfirm: () => deleteCourseFile(f.id),
            })
          }
          aria-label={`حذف ${f.title}`}
          title="حذف الملف"
          className="inline-flex cursor-pointer items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger"
        >
          <Trash2 size={14} />
        </button>
      ),
    },
  ];

  const advancedUserColumns: Column<UserRow>[] = [
    {
      key: "name",
      header: "المستخدم",
      sortValue: (u) => u.name,
      render: (u) => (
        <div>
          <p className="font-semibold text-ink">{u.name}</p>
          <span className="text-xs text-muted" dir="ltr">{u.email}</span>
        </div>
      ),
    },
    {
      key: "phone",
      header: "الموبايل",
      hideOnMobile: true,
      render: (u) =>
        u.phone ? (
          <span className="font-mono text-xs tabular-nums text-muted" dir="ltr">{u.phone}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "role",
      header: "الرتبة",
      render: (u) => <Badge tone="muted">{ROLE_LABELS[u.role]}</Badge>,
    },
    {
      key: "courses",
      header: "الكورسات المشترك بها",
      render: (u) => {
        const ids = Array.isArray(u.enrolledCourseIds) ? u.enrolledCourseIds : [];
        if (ids.length === 0) return <span className="text-xs text-muted">غير مشترك</span>;
        return (
          <div className="flex max-w-56 flex-wrap gap-2">
            {ids.map((cid) => (
              <span key={cid} className="rounded-[12px] bg-brand/10 px-2 py-2 text-xs font-semibold text-brand">
                {localCourses.find((c) => c.id === cid)?.title ?? "كورس"}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "الحالة",
      render: (u) => <Badge tone={u.isActive ? "success" : "muted"}>{u.isActive ? "نشط" : "مجمّد"}</Badge>,
    },
    {
      key: "balance",
      header: "المحفظة",
      sortValue: (u) => u.balanceCents,
      render: (u) => (
        /* A zero balance is not a warning: red is for things that need a
           decision. Only a real balance takes the accent. */
        <span className="tabular-nums font-semibold text-ink">
          {formatEGP(u.balanceCents)}
        </span>
      ),
    },
    {
      key: "joined",
      header: "التسجيل",
      sortValue: (u) => new Date(u.createdAt).getTime(),
      render: (u) => <span className="text-muted tabular-nums" dir="ltr">{formatDate(u.createdAt)}</span>,
    },
    {
      key: "actions",
      header: "",
      className: "text-center",
      render: (u) => (
        <button
          type="button"
          onClick={() => setProfileUser(u)}
          title="الملف الكامل للطالب"
          aria-label={`فتح ملف ${u.name}`}
          className="cursor-pointer rounded-[12px] border border-line px-2 py-2 text-muted transition-colors hover:border-brand/50 hover:text-brand"
        >
          <Eye size={14} />
        </button>
      ),
    },
  ];

  return (
    <TablePrefsProvider
      value={{ density, pageSize, onPageSizeChange: changePageSize }}
    >
    <div ref={viewRef} className="view-enter space-y-4 sm:space-y-6">
      {/* ── Server fetch error banner ── */}
      {fetchErrors.length > 0 ? (
        <div
          role="status"
          className="flex items-start gap-4 rounded-[16px] border border-danger/30 bg-danger/10 px-4 py-4 text-sm font-bold text-danger"
        >
          <span aria-hidden className="mt-0.5">⚠</span>
          <div className="space-y-1">
            <p className="font-bold">
              تعذّر تحميل بعض الأقسام ({fetchErrors.length})
            </p>
            <ul className="list-inside list-disc text-xs font-semibold text-danger/90">
              {fetchErrors.map((e) => (
                <li key={e.section}>
                  {e.section}: {e.message}
                </li>
              ))}
            </ul>
            <p className="text-xs font-semibold text-muted">
              هذه الأقسام قد تبدو فارغة لكنها لم تُحمَّل. أعد تحديث الصفحة أو تحقّق من السجل.
            </p>
          </div>
        </div>
      ) : null}

      {/* ── TOP HEADER ── */}
      <div className="flex flex-col items-stretch gap-2 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between md:gap-4 md:pb-5">
        <div className="min-w-0 sm:flex-1 md:flex-none">
          {activeSubFeature === "home" ? (
            <>
          <div className="mb-1 hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-4 py-2 text-xs font-semibold text-brand">
              <span className="size-1.5 animate-pulse rounded-full bg-brand" />
              مركز العمليات والإدارة الموحد
            </span>
            <span className="text-xs font-semibold text-muted">· مرحبًا، {actor.name}</span>
          </div>
          {/* Phone: one compact line, so the tab content starts above the fold. */}
          <h1 className="type-headline-display truncate text-[15px] leading-tight sm:text-[24px]">لوحة الإدارة الأكاديمية</h1>
          <p className="mt-1 hidden text-[18px] leading-relaxed text-muted sm:block">
            إدارة متكاملة لجميع محتويات المنصة، الطلاب، المقررات، الامتحانات، والعمليات المالية.
          </p>
          <div className="type-flourish mt-2 hidden sm:block" aria-hidden />
            </>
          ) : (
            /* Phone: the tab strip above already names this screen, so the
               block repeats it twice and costs ~50px of the first screen. */
            <div className="min-w-0">
              <p className="hidden truncate text-xs font-semibold text-muted sm:block">
                {CATEGORIES.find((c) => c.id === activeCategory)?.label ?? "لوحة الإدارة"}
              </p>
              {/* On a phone the tab strip is gone, so this line is the only
                  thing telling the user which screen they are on. */}
              <h1 className="type-headline-display truncate text-[15px] leading-tight sm:mt-0.5 sm:text-2xl">
                {findSubFeature(activeSubFeature)?.sub.label ?? "لوحة الإدارة"}
              </h1>
            </div>
          )}
        </div>

        <div className="relative flex min-w-0 flex-wrap items-center justify-end gap-2">
          <div className="hidden min-w-0 flex-wrap items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="لوحة الأوامر السريعة"
            title="لوحة الأوامر (Ctrl+K)"
            className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-ink"
          >
            <Search size={14} className="text-muted" />
            <span>أوامر سريعة</span>
            <kbd className="rounded-[12px] border border-line bg-surface2 px-2 py-2 font-mono text-xs" dir="ltr">
              Ctrl K
            </kbd>
          </button>
          <button
            type="button"
            onClick={toggleAutoRefresh}
            aria-pressed={autoRefresh}
            title="تحديث تلقائي كل 30 ثانية"
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-[12px] border px-4 py-2 text-xs font-semibold transition-colors",
              "hidden sm:inline-flex",
              autoRefresh
                ? "border-brand/50 bg-brand/10 text-brand"
                : "border-line bg-surface text-ink hover:bg-surface2"
            )}
          >
            <Zap size={14} className={autoRefresh ? "text-brand" : "text-brand opacity-70"} />
            <span>تحديث تلقائي</span>
          </button>
          <span className="hidden items-center gap-2 text-xs text-muted lg:inline-flex" title="وقت آخر تحديث للبيانات">
            <Timer size={13} />
            {relativeTime(lastRefreshed.toISOString())}
          </span>
          <Link
            href="/courses"
            className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface2 sm:inline-flex"
          >
            <ExternalLink size={14} className="text-muted" />
            <span>عرض المنصة كطالب</span>
          </Link>
          </div>

          {/* Phone: everything secondary collapses into one menu so the bar
              keeps the primary actions and the search field keeps its row. */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="المزيد من الخيارات"
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface text-xs font-semibold text-ink"
            >
              <SlidersHorizontal size={17} className="text-muted" />
            </button>
            {moreOpen ? (
              <>
                <div className="fixed inset-0 z-40" aria-hidden onClick={() => setMoreOpen(false)} />
                <div className="absolute end-0 top-full z-50 mt-2 w-60 space-y-1 rounded-[16px] border border-line bg-surface p-2 shadow-lift">
                  <button
                    type="button"
                    onClick={() => { setMoreOpen(false); setPaletteOpen(true); }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-4 py-2 text-xs font-semibold text-ink hover:bg-surface2"
                  >
                    <Search size={14} className="text-muted" />
                    أوامر سريعة
                    <kbd className="ms-auto rounded-[12px] border border-line bg-surface2 px-2 py-2 font-mono text-xs" dir="ltr">Ctrl K</kbd>
                  </button>
                  {activeSubFeature === "home" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => { setMoreOpen(false); selectSubFeature("users", "add_student"); }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-4 py-2 text-xs font-semibold text-ink hover:bg-surface2"
                      >
                        <UserPlus size={14} className="text-muted" />
                        إضافة طالب
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMoreOpen(false); selectSubFeature("billing_codes", "manual_payment"); }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-4 py-2 text-xs font-semibold text-ink hover:bg-surface2"
                      >
                        <CreditCard size={14} className="text-muted" />
                        دفع سنتر
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => { setMoreOpen(false); toggleAutoRefresh(); }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-4 py-2 text-xs font-semibold text-ink hover:bg-surface2"
                  >
                    <Zap size={14} className="text-muted" />
                    {autoRefresh ? "إيقاف التحديث التلقائي" : "تحديث تلقائي"}
                  </button>
                  <Link
                    href="/courses"
                    onClick={() => setMoreOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[12px] px-4 py-2 text-xs font-semibold text-ink hover:bg-surface2"
                  >
                    <ExternalLink size={14} className="text-muted" />
                    عرض المنصة كطالب
                  </Link>
                  <p className="flex items-center gap-2 px-4 py-2 text-xs text-muted">
                    <Timer size={13} />
                    آخر تحديث {relativeTime(lastRefreshed.toISOString())}
                  </p>
                </div>
              </>
            ) : null}
          </div>

          <button
            type="button"
            onClick={refreshNow}
            aria-label="تحديث البيانات من السيرفر"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface text-xs font-semibold text-ink transition-colors hover:bg-surface2 sm:h-auto sm:w-auto sm:gap-2 sm:px-4 sm:py-2"
          >
            <RefreshCw size={14} className="text-muted" />
            <span className="hidden sm:inline">تحديث</span>
          </button>
          {activeSubFeature === "home" ? (
            <>
          <button
            type="button"
            onClick={() => selectSubFeature("billing_codes", "create_codes")}
            aria-label="توليد أكواد تفعيل"
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface2 sm:px-4 sm:py-2"
          >
            <Sparkles size={14} className="text-muted" />
            <span>توليد أكواد</span>
          </button>
          <button
            type="button"
            onClick={() => selectSubFeature("users", "add_student")}
            className="hidden cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface2 px-4 py-2 text-xs font-semibold text-ink transition-all hover:bg-line sm:inline-flex"
          >
            <UserPlus size={14} className="text-muted" />
            <span>إضافة طالب</span>
          </button>
          <button
            type="button"
            onClick={() => selectSubFeature("billing_codes", "manual_payment")}
            className="hidden cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface2 px-4 py-2 text-xs font-semibold text-ink transition-all hover:bg-line sm:inline-flex"
          >
            <CreditCard size={14} className="text-muted" />
            <span>دفع سنتر</span>
          </button>
            </>
          ) : null}
        </div>
      </div>

      {/* ── GLOBAL SEARCH & DATA EXPORT BAR ── */}
      <div
        className={cn(
          "flex flex-col items-stretch gap-2 rounded-[16px] border border-line bg-surface p-2 shadow-xs",
          "sm:flex-row sm:items-center sm:gap-4 sm:p-4"
        )}
      >
        <div className="relative w-full flex-1">
          <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="بحث فوري في الطلاب، المقررات، الأسئلة، الأكواد، الفواتير..."
            aria-label="بحث شامل في لوحة الإدارة"
            className="h-10 w-full border-line bg-surface2 pr-10 text-xs"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-muted hover:text-ink"
            >
              مسح
            </button>
          )}
        </div>

        <div className="flex w-full flex-row items-center gap-2 sm:w-auto sm:shrink-0">
          {activeCategory === "users" && (
            <Button
              onClick={() =>
                downloadCSV("students_list", filteredUsers, [
                  { key: "name", label: "اسم الطالب" },
                  { key: "email", label: "البريد الإلكتروني" },
                  { key: "role", label: "الرتبة" },
                  { key: "status", label: "الحالة" },
                  { key: "createdAt", label: "تاريخ التسجيل" },
                ])
              }
              variant="outline"
              size="sm"
              aria-label="تصدير الطلاب"
              className="w-11 shrink-0 justify-center px-2 text-xs sm:w-auto sm:px-4"
            >
              <Download size={15} className="text-muted" />
              <span className="hidden sm:inline">تصدير الطلاب</span>
            </Button>
          )}
          {activeCategory === "billing_codes" && activeSubFeature === "codes_table" && (
            <Button
              onClick={() =>
                downloadCSV(
                  "coupons_codes",
                  filteredCoupons.map((c) => ({
                    code: c.code,
                    percentOff: c.percentOff,
                    maxUses: c.maxUses,
                    usedCount: c.usedCount,
                    status: yesNo(c.isActive),
                    expiresAt: c.expiresAt ? formatDate(c.expiresAt) : "غير محدد",
                  })),
                  [
                    { key: "code", label: "كود التفعيل" },
                    { key: "percentOff", label: "نسبة الخصم %" },
                    { key: "maxUses", label: "أقصى استخدامات" },
                    { key: "usedCount", label: "مرات الاستخدام" },
                    { key: "status", label: "الحالة" },
                    { key: "expiresAt", label: "تاريخ الصلاحية" },
                  ]
                )
              }
              variant="outline"
              size="sm"
              aria-label="تصدير الأكواد"
              className="w-11 shrink-0 justify-center px-2 text-xs sm:w-auto sm:px-4"
            >
              <Download size={15} className="text-muted" />
              <span className="hidden sm:inline">تصدير الأكواد</span>
            </Button>
          )}
          {activeCategory === "academic" && (
            <Button
              onClick={() =>
                downloadCSV(
                  "courses_list",
                  filteredCourses.map((c) => ({
                    title: c.title,
                    gradeName: c.gradeName,
                    subjectName: c.subjectName,
                    status: statusLabel(c.status),
                    price: formatEGP(c.priceCents),
                  })),
                  [
                    { key: "title", label: "اسم الكورس" },
                    { key: "gradeName", label: "الصف الدراسي" },
                    { key: "subjectName", label: "المادة" },
                    { key: "status", label: "الحالة" },
                    { key: "price", label: "السعر" },
                  ]
                )
              }
              variant="outline"
              size="sm"
              aria-label="تصدير الكورسات"
              className="w-11 shrink-0 justify-center px-2 text-xs sm:w-auto sm:px-4"
            >
              <Download size={15} className="text-muted" />
              <span className="hidden sm:inline">تصدير الكورسات</span>
            </Button>
          )}
          {activeCategory === "exams" && activeSubFeature === "exam_results_table" && (
            <Button
              onClick={() =>
                downloadCSV(
                  "exam_results",
                  attempts.map((a) => ({
                    examTitle: a.examTitle,
                    studentName: a.studentName,
                    studentEmail: a.studentEmail,
                    score: a.score,
                    totalMarks: a.totalMarks,
                    pct: `${Math.round((a.score / (a.totalMarks || 1)) * 100)}%`,
                    submittedAt: formatDate(a.submittedAt),
                  })),
                  [
                    { key: "examTitle", label: "الامتحان" },
                    { key: "studentName", label: "اسم الطالب" },
                    { key: "studentEmail", label: "البريد" },
                    { key: "score", label: "الدرجة" },
                    { key: "totalMarks", label: "الدرجة الكلية" },
                    { key: "pct", label: "النسبة" },
                    { key: "submittedAt", label: "تاريخ التسليم" },
                  ]
                )
              }
              variant="outline"
              size="sm"
              aria-label="تصدير النتائج"
              className="w-11 shrink-0 justify-center px-2 text-xs sm:w-auto sm:px-4"
            >
              <Download size={15} className="text-muted" />
              <span className="hidden sm:inline">تصدير النتائج</span>
            </Button>
          )}
        </div>
      </div>

      {/* ═══ 1. OVERVIEW & REPORTS ═══ */}
      {activeCategory === "overview" && activeSubFeature === "home" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard icon={Users} label="الطلاب المسجلين" value={overview.stats.students} hint="نشط في المنصة" hintTone="success" />
            <KpiCard icon={BookOpen} label="الكورسات المنشورة" value={overview.stats.publishedCourses} hint="متاحة للاشتراك" iconTone="gold" />
            <KpiCard icon={Receipt} label="إجمالي الإيرادات" value={formatEGP(overview.stats.revenueCents)} hint="فواتير مسددة" hintTone="success" iconTone="success" />
            <KpiCard icon={GraduationCap} label="الاشتراكات الفعالة" value={overview.stats.activeSubscriptions} hint="وصول مباشر للمحتوى" />
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <Card className="space-y-4 border-brand/20 bg-surface p-6">
              <div className="flex items-center gap-2 text-[18px] font-semibold text-ink">
                <Sparkles size={18} className="text-muted" /> تفعيل فوري سريع
              </div>
              <p className="text-xs leading-relaxed text-muted">
                تفعيل اشتراك لطالب دفع نقداً في السنتر أو عبر فودافون كاش مباشرة دون انتظار.
              </p>
              <Button onClick={() => selectSubFeature("billing_codes", "manual_payment")} variant="primary" size="sm" className="w-full text-xs">
                تفعيل اشتراك طالب الآن
              </Button>
            </Card>
            <Card className="space-y-4 p-6">
              <div className="flex items-center gap-2 text-[18px] font-semibold text-ink">
                <GraduationCap size={18} className="text-[var(--gold-ink)]" /> بنك الأسئلة والامتحانات
              </div>
              <p className="text-xs leading-relaxed text-muted">
                يحتوي بنك الأسئلة حالياً على <strong className="tabular-nums">{questions.length}</strong> سؤالاً رياضياً مع الإجابات النموذجية.
              </p>
              <Button onClick={() => selectSubFeature("exams", "exams_table")} variant="outline" size="sm" className="w-full text-xs">
                إدارة الامتحانات والأسئلة
              </Button>
            </Card>
            <Card className="space-y-4 p-6">
              <div className="flex items-center gap-2 text-[18px] font-semibold text-ink">
                <KeyRound size={18} className="text-muted" /> أكواد السنتر والشحن
              </div>
              <p className="text-xs leading-relaxed text-muted">
                توليد أكواد تفعيل مجمعة وطباعتها كبطاقات كروت سنتر للطلاب.
              </p>
              <Button onClick={() => selectSubFeature("billing_codes", "create_codes")} variant="outline" size="sm" className="w-full text-xs">
                توليد وطباعة الأكواد
              </Button>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 type-card-heading">
                  <Receipt size={16} className="text-muted" /> أحدث عمليات الشراء والاشتراك
                </h3>
                <span className="text-xs tabular-nums text-muted">{overview.recentOrders.length} عمليات</span>
              </div>
              {overview.recentOrders.length === 0 ? (
                <p className="py-6 text-center text-[18px] text-muted">لا توجد عمليات شراء بعد.</p>
              ) : (
                <div className="divide-y divide-line/60">
                  {overview.recentOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{o.studentName}</p>
                        <p className="text-xs text-muted">{o.courseTitle}</p>
                      </div>
                      <div className="text-left">
                        <p className="font-semibold tabular-nums text-brand">{formatEGP(o.totalCents)}</p>
                        <Badge tone={statusTone(o.status)} className="text-xs">
                          {statusLabel(o.status)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 type-card-heading">
                  <Clock size={16} className="text-[var(--gold-ink)]" /> سجل تدقيق العمليات الأخير
                </h3>
                <Button onClick={() => selectSubFeature("overview", "updates")} variant="ghost" size="sm" className="h-8 text-xs">
                  عرض السجل كامل
                </Button>
              </div>
              {overview.recentAudit.length === 0 ? (
                <p className="py-6 text-center text-[18px] text-muted">لا توجد عمليات مسجلة بعد.</p>
              ) : (
                <div className="divide-y divide-line/60">
                  {overview.recentAudit.map((a) => (
                    <div key={a.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{actionLabel(a.action)}</p>
                        <p className="text-xs text-muted">
                          بواسطة: {a.actorName ?? "النظام"} · <span dir="ltr">{formatDateTime(a.createdAt)}</span>
                        </p>
                      </div>
                      <Badge tone="outline">{entityLabel(a.entity)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {activeCategory === "overview" && activeSubFeature === "statistics" && (
        <div className="space-y-6">
          {/* One number does not need a 1000px card: the box fits its content
              so the empty half of the row stops looking like a mistake. */}
          <Card className="space-y-4 p-6 lg:max-w-[520px]">
            <SectionHeader icon={BarChart3} title="نمو الإيرادات الشهرية" hint="مقارنة الإيرادات المحصلة عبر آخر الأشهر" />
            <RevenueChart data={overview.revenueByMonth} />
          </Card>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard icon={Users} label="إجمالي الطلاب" value={localUsers.length} />
            <KpiCard icon={BookOpen} label="إجمالي المقررات" value={localCourses.length} iconTone="gold" />
            <KpiCard icon={HelpCircle} label="بنك الأسئلة" value={questions.length} iconTone="success" />
            <KpiCard icon={GraduationCap} label="الامتحانات" value={localExams.length} iconTone="gold" />
          </div>
        </div>
      )}

      {activeCategory === "overview" && activeSubFeature === "updates" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Clock}
            title="سجل تدقيق وأمان العمليات الإدارية"
            hint="توثيق زمني كامل لكافة الإجراءات"
          />
          <AdminTable
            columns={[
              {
                key: "action",
                header: "الإجراء",
                render: (a) => <span className="font-semibold text-ink">{actionLabel(a.action)}</span>,
                sortValue: (a) => a.action,
              },
              {
                key: "entity",
                header: "الكيان",
                render: (a) => <Badge tone="brand">{entityLabel(a.entity)}</Badge>,
              },
              {
                key: "actor",
                header: "المسؤول",
                render: (a) => <span className="text-muted">{a.actorName ?? "النظام الآلي"}</span>,
              },
              {
                key: "date",
                header: "التوقيت",
                sortValue: (a) => new Date(a.createdAt).getTime(),
                render: (a) => (
                  <span className="tabular-nums text-muted" dir="ltr">{formatDateTime(a.createdAt)}</span>
                ),
              },
            ]}
            rows={overview.recentAudit}
            emptyTitle="السجل فارغ"
            emptyHint="ستظهر هنا جميع العمليات الإدارية الموثقة تلقائياً."
          />
        </Card>
      )}

      {/* ═══ 2. ACADEMIC & COURSES ═══ */}
      {activeCategory === "advanced_search" && activeSubFeature === "essay_review_daily_target" && (
        <EssayScheduleScreen />
      )}

      {activeCategory === "advanced_search" && activeSubFeature === "essay_review_by_date" && (
        <EssayReviewByDateScreen />
      )}

      {activeCategory === "advanced_search" && activeSubFeature === "essay_review_admin_followup" && (
        <EssayFollowupScreen />
      )}

      {activeCategory === "advanced_search" && activeSubFeature === "essay_questions_review" && (
        <EssayReviewScreen />
      )}

      {activeCategory === "advanced_search" && activeSubFeature === "prepaid_lessons" && (
        <PrepaidLessonsScreen />
      )}

      {activeCategory === "advanced_search" && activeSubFeature === "logout_review" && (
        <SessionRevocationScreen />
      )}

      {activeCategory === "academic" && activeSubFeature === "stages_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Layers}
            title="جدول الاقسام"
            count={localStages.length}
            hint="كل الأقسام مرتبة كما تظهر للطالب — الترتيب بيحدد أول قسم في الصفحة"
            actions={
              <Button onClick={() => setActiveSubFeature("sections_manage")} variant="primary" size="sm">
                <Plus size={14} /> إضافة قسم
              </Button>
            }
          />
          <AdminTable
            columns={[
              {
                key: "name",
                header: "القسم",
                sortValue: (s: StageRow) => s.name,
                render: (s: StageRow) => <span className="font-semibold text-ink">{s.name}</span>,
              },
              {
                key: "slug",
                header: "الرابط",
                render: (s: StageRow) => (
                  <span className="font-mono text-xs text-muted" dir="ltr">{s.slug}</span>
                ),
              },
              {
                key: "sort",
                header: "الترتيب",
                sortValue: (s: StageRow) => s.sortOrder,
                render: (s: StageRow) => <span className="tabular-nums text-muted">{s.sortOrder}</span>,
              },
              {
                key: "courses",
                header: "عدد الكورسات",
                render: (s: StageRow) => (
                  <span className="tabular-nums">{courses.filter((c) => (c as { stageId?: string | null }).stageId === s.id).length}</span>
                ),
              },
            ]}
            rows={[...localStages].sort((a, b) => a.sortOrder - b.sortOrder)}
            emptyTitle="لا توجد أقسام"
            emptyHint="أضف أول قسم من شاشة «اضافة وتعديل الأقسام»."
          />
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "videos_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Film}
            title="جدول الفيديوهات"
            count={videos.length}
            hint="كل فيديوهات المنصة بالكورس والدرس — الحد الأقصى للمشاهدات والترتيب ظاهرين لكل فيديو"
            actions={
              <Button onClick={() => setActiveSubFeature("videos_manage")} variant="primary" size="sm">
                <Plus size={14} /> إضافة فيديو
              </Button>
            }
          />
          <AdminTable
            columns={[
              {
                key: "title",
                header: "الفيديو",
                sortValue: (v: VideoRow) => v.title,
                render: (v: VideoRow) => <span className="font-semibold text-ink">{v.title}</span>,
              },
              {
                key: "course",
                header: "الكورس",
                render: (v: VideoRow) => <span className="text-muted">{v.courseTitle}</span>,
              },
              {
                key: "lesson",
                header: "الدرس",
                render: (v: VideoRow) => <span className="text-muted">{v.lessonTitle}</span>,
              },
              {
                key: "duration",
                header: "المدة",
                sortValue: (v: VideoRow) => v.durationSec,
                render: (v: VideoRow) => (
                  <span className="tabular-nums text-muted" dir="ltr">
                    {Math.floor(v.durationSec / 60)}:{String(v.durationSec % 60).padStart(2, "0")}
                  </span>
                ),
              },
              {
                key: "maxViews",
                header: "أقصى مشاهدات",
                render: (v: VideoRow) => (
                  <span className="tabular-nums">{v.maxViews === null ? "غير محدود" : v.maxViews}</span>
                ),
              },
              {
                key: "sort",
                header: "الترتيب",
                sortValue: (v: VideoRow) => v.sortOrder,
                render: (v: VideoRow) => <span className="tabular-nums text-muted">{v.sortOrder}</span>,
              },
            ]}
            rows={videos}
            emptyTitle="لا توجد فيديوهات"
            emptyHint="أضف فيديو من شاشة «اضافة وتعديل الفيديوهات»."
          />
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "courses_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={BookOpen}
            title="المقررات الدراسية"
            count={filteredCourses.length}
            hint="يمكنك تغيير حالة الكورس أو حذفه مباشرة من الجدول"
            actions={
              <>
                <Select value={courseStatusFilter} onChange={(e) => setCourseStatusFilter(e.target.value)} aria-label="فلتر حالة الكورس" className="h-9 w-32 text-xs">
                  <option value="all">كل الحالات</option>
                  <option value="published">المنشورة فقط</option>
                  <option value="draft">المسودات</option>
                  <option value="archived">المؤرشفة</option>
                </Select>
                <Button onClick={() => setActiveSubFeature("courses_manage")} variant="primary" size="sm">
                  <Plus size={14} /> إضافة مقرر
                </Button>
              </>
            }
          />
          <AdminTable
            columns={courseColumns}
            rows={filteredCourses}
            rowPending={(c) => pendingIds.has(`course-${c.id}`)}
            emptyTitle="لا توجد مقررات مطابقة"
            emptyHint="أضف مقرراً جديداً أو عدّل عوامل التصفية والبحث."
            emptyAction={
              <Button onClick={() => setActiveSubFeature("courses_manage")} variant="primary" size="sm">
                <Plus size={14} /> إضافة مقرر جديد
              </Button>
            }
          />
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "courses_manage" && (
        <Card className="mx-auto max-w-2xl space-y-4 p-6">
          <SectionHeader
            icon={PlusCircle}
            title="إضافة كورس / مقرر دراسي جديد"
            actions={
              <Button onClick={() => setActiveSubFeature("courses_table")} variant="ghost" size="sm">
                العودة للجدول
              </Button>
            }
          />
          <form onSubmit={handleCreateCourse} className="space-y-4">
            <Field label="عنوان المقرر">
              <Input
                required
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                placeholder="مثال: الرياضيات البحتة - الصف الثالث الثانوي"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="الرابط اللاتيني (Slug)" hint="يستخدم في رابط صفحة الكورس">
                <Input
                  required
                  dir="ltr"
                  value={cSlug}
                  onChange={(e) => setCSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  placeholder="pure-math-3sec"
                />
              </Field>
              <Field label="سعر الكورس (ج.م)">
                <Input
                  required
                  type="number"
                  dir="ltr"
                  min="0"
                  value={cPrice}
                  onChange={(e) => setCPrice(e.target.value)}
                  placeholder="250"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="الصف الدراسي">
                <Select value={cGrade} onChange={(e) => setCGrade(e.target.value)}>
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="الفرع / المادة">
                <Select value={cSubject} onChange={(e) => setCSubject(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="نبذة مختصرة عن المقرر">
              <Textarea
                rows={3}
                value={cSummary}
                onChange={(e) => setCSummary(e.target.value)}
                placeholder="شرح شامل وتفصيلي للمنهج مع حل اختبارات بنك الأسئلة والتدريبات..."
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
              <Field label="رابط صورة الغلاف (اختياري)" hint="تظهر على كارت الكورس في صفحة الكورسات — اتركه فارغاً للغلاف التلقائي">
                <Input
                  dir="ltr"
                  value={cCover}
                  onChange={(e) => setCCover(e.target.value)}
                  placeholder="https://i.ytimg.com/vi/.../maxresdefault.jpg"
                />
              </Field>
              {cCover ? (
                <div className="flex items-end pb-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cCover}
                    alt="معاينة الغلاف"
                    className="h-16 w-28 rounded-[12px] border border-line object-cover"
                    onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0.2")}
                  />
                </div>
              ) : null}
            </div>
            <label className="flex cursor-pointer items-start gap-4 rounded-[12px] border border-line bg-surface2/50 p-4 transition-colors hover:border-brand/40">
              <input
                type="checkbox"
                checked={cSequential}
                onChange={(e) => setCSequential(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--brand)]"
              />
              <span>
                <span className="block text-xs font-bold text-ink">تسلسل إجباري للمشاهدة</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  لن يستطيع الطالب فتح الفيديو التالي قبل إكمال الفيديو السابق بالترتيب.
                </span>
              </span>
            </label>
            <Button type="submit" disabled={busy} variant="primary" className="w-full">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              حفظ كمسودة
            </Button>
            <p className="text-xs leading-relaxed text-muted">
              المقرر بيتحفظ كمسودة. تنشره من جدول الكورسات بزرار «نشر» عشان يظهر للطلبة.
            </p>
          </form>
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "videos_manage" && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
            <SectionHeader
              icon={Film}
              title="إدارة الفيديوهات والمحاضرات"
              count={localCourses.length}
              hint="اختر كورساً لفتح لوحة التخصيص الكاملة: ترتيب الدروس والمحاضرات وحد المشاهدات"
            />
            <span className="rounded-[12px] border border-line bg-surface2 px-4 py-2 text-xs font-semibold text-muted">
              اترك حقل المشاهدات فارغاً = غير محدود
            </span>
          </Card>

          {localCourses.length === 0 ? (
            <Card className="grid place-items-center gap-2 p-14 text-center">
              <Film size={24} className="text-muted" />
              <p className="font-bold">لا توجد كورسات بعد</p>
              <p className="text-sm text-muted">أنشئ كورساً أولاً ثم أضف دروسه وفيديوهاته.</p>
              <Button onClick={() => setActiveSubFeature("courses_manage")} variant="primary" size="sm">
                <Plus size={14} /> إضافة كورس
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
              {localCourses.map((course) => {
                const courseLessons = localLessons.filter((l) => l.courseId === course.id);
                const lessonsTotal = courseLessons.length;
                const videosTotal = videos.filter((v) => courseLessons.some((l) => l.id === v.lessonId)).length;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setContentCourseId(course.id)}
                    className="group flex cursor-pointer flex-col gap-4 rounded-[16px] border border-line bg-surface p-4 text-start shadow-card transition-all hover:border-brand/50 hover:shadow-lift"
                  >
                    <div className="flex items-center gap-4">
                      <span className="relative block size-14 shrink-0 overflow-hidden rounded-[12px] border border-line bg-surface2">
                        {course.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={course.coverImageUrl} alt="" className="size-full object-cover" />
                        ) : (
                          <span className="grid size-full place-items-center text-muted">
                            <BookOpen size={18} />
                          </span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink group-hover:text-brand">{course.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">{course.gradeName} · {course.subjectName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-[12px] bg-surface2 px-2 py-2 text-xs font-semibold tabular-nums text-muted">
                        <Layers size={11} className="me-1 inline text-brand" />
                        {lessonsTotal} درس
                      </span>
                      <span className="rounded-[12px] bg-surface2 px-2 py-2 text-xs font-semibold tabular-nums text-muted">
                        <Film size={11} className="me-1 inline text-brand" />
                        {videosTotal} فيديو
                      </span>
                      {course.requireSequentialProgress && (
                        <span className="rounded-[12px] bg-success/10 px-2 py-2 text-xs font-semibold text-success">
                          <Link2 size={11} className="me-1 inline" />
                          متسلسل
                        </span>
                      )}
                    </div>
                    <span className="mt-auto inline-flex items-center gap-2 border-t border-line pt-3 text-xs font-bold text-brand">
                      فتح لوحة تخصيص الكورس
                      <ArrowUp size={13} className="-rotate-90 transition-transform group-hover:-translate-x-0.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeCategory === "academic" && activeSubFeature === "booklets_manage" && (
        <Card className="space-y-4 p-6">
          <SectionHeader icon={FileText} title="المذكرات والملازم المرفقة" count={courseFiles.length} />
          <AdminTable
            columns={fileColumns}
            rows={courseFiles}
            emptyTitle="لا توجد مذكرات مرفوعة"
            emptyHint="ستظهر ملفات PDF والمذكرات المرتبطة بالمقررات هنا."
          />
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "sections_manage" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={Layers} title="المراحل الدراسية" count={localStages.length} hint="أضف ورتّب المراحل التي تُبنى عليها الصفوف والمسارات" />
            <form onSubmit={handleAddStage} className="grid gap-4 rounded-[16px] border border-line bg-surface2/50 p-4 sm:grid-cols-[1fr_180px_100px_auto]">
              <Field label="اسم المرحلة">
                <Input required value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="مثال: المرحلة الإعدادية" />
              </Field>
              <Field label="الرابط اللاتيني (اختياري)">
                <Input dir="ltr" value={stageSlug} onChange={(e) => setStageSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))} placeholder="prep-stage" />
              </Field>
              <Field label="الترتيب">
                <Input type="number" dir="ltr" min="0" value={stageOrder} onChange={(e) => setStageOrder(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <Button type="submit" disabled={busy} variant="primary" className="w-full sm:w-auto">
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  إضافة
                </Button>
              </div>
            </form>

            {localStages.length === 0 ? (
              <p className="py-8 text-center text-[18px] text-muted">لا توجد مراحل بعد — أضف أول مرحلة من النموذج أعلاه.</p>
            ) : (
              <DraggableList
                items={[...localStages].sort((a, b) => a.sortOrder - b.sortOrder)}
                onReorder={(newOrder) => {
                  const ids = newOrder.map((s) => s.id);
                  setLocalStages((prev) =>
                    prev.map((s) => {
                      const idx = ids.indexOf(s.id);
                      return idx >= 0 ? { ...s, sortOrder: idx + 1 } : s;
                    })
                  );
                  /* One request for the whole list, and a visible failure:
                     a reorder that silently doesn't save is worse than none. */
                  const previous = localStages;
                  void persistReorder("stages", ids).then((saved) => {
                    if (!saved) setLocalStages(previous);
                  });
                }}
                renderItem={(s, handleProps) => (
                  <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-line bg-surface p-2">
                    <button type="button" {...handleProps} aria-label="اسحب لإعادة الترتيب" title="اسحب">
                      <GripVertical size={14} />
                    </button>
                    <input
                      defaultValue={s.name}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v && v !== s.name) handleUpdateStage(s, { name: v });
                      }}
                      aria-label={`اسم المرحلة ${s.name}`}
                      className="h-9 flex-1 rounded-[12px] border border-line bg-surface px-2 text-sm font-semibold text-ink outline-none transition-colors focus:border-brand"
                    />
                    <span className="font-mono text-xs text-muted" dir="ltr">/{s.slug}</span>
                    <input
                      type="number"
                      min={0}
                      defaultValue={s.sortOrder}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (!isNaN(v) && v !== s.sortOrder) handleUpdateStage(s, { sortOrder: v });
                      }}
                      aria-label={`ترتيب المرحلة ${s.name}`}
                      className="h-9 w-16 rounded-[12px] border border-line bg-surface px-2 text-center text-sm tabular-nums text-ink outline-none transition-colors focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={() => requestDeleteStage(s)}
                      aria-label={`حذف المرحلة ${s.name}`}
                      className="inline-flex cursor-pointer items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              />
            )}
          </Card>

          <Card className="space-y-4 p-6">
            <SectionHeader icon={GraduationCap} title="الصفوف الدراسية المسجلة" count={grades.length} hint="الصفوف المرتبطة بالنظام الأكاديمي" />
            <div className="grid gap-4 sm:grid-cols-3">
              {grades.map((g) => (
                <div key={g.id} className="space-y-1 rounded-[12px] border border-line bg-surface2 p-4">
                  <p className="font-semibold text-ink">{g.name}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ═══ 3. EXAMS & QUESTION BANK ═══ */}
      {activeCategory === "academic" && activeSubFeature === "video_stats" && (
        <VideoStatsScreen rows={videoStats} />
      )}

      {activeCategory === "exams" && activeSubFeature === "exam_stats" && (
        <ExamStatsScreen rows={examStats} />
      )}

      {activeCategory === "exams" && activeSubFeature === "assignment_results" && (
        <AssignmentResultsScreen rows={assignmentResults} />
      )}

      {activeCategory === "exams" && activeSubFeature === "exam_groups_list" && (
        <ExamGroupsTableScreen />
      )}

      {activeCategory === "exams" && activeSubFeature === "exam_groups_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Layers}
            title="مجموعات الامتحانات"
            count={examGroups.length}
            hint="اجمع امتحانات المقرر في مجموعات (مثل: تشخيصي → تدريبي → نهائي) لتسهيل المتابعة"
          />
          {examGroups.length === 0 ? (
            <div className="grid place-items-center gap-2 py-10 text-center">
              <Layers size={22} className="text-muted" />
              <p className="text-sm font-bold">لا توجد مجموعات بعد</p>
              <p className="text-xs text-muted">استخدم النموذج أدناه لإنشاء أول مجموعة (مثلاً: تدريبي / تشخيصي / نهائي)</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {examGroups
                .filter((g) => !examCourseId || g.courseId === examCourseId)
                .map((g) => {
                  const courseTitle = localCourses.find((c) => c.id === g.courseId)?.title ?? "";
                  return (
                    <div key={g.id} className="rounded-[12px] border border-line bg-surface2/40 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{g.name}</p>
                          <p className="truncate text-xs text-muted">{courseTitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`حذف المجموعة "${g.name}"؟`)) return;
                            const res = await fetch(`/api/v1/admin/exam-groups/${g.id}`, {
                              method: "DELETE",
                              headers: { cookie: "dros_session=" + (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "") },
                            });
                            if (res.ok) {
                              setExamGroups((prev) => prev.filter((x) => x.id !== g.id));
                            }
                          }}
                          className="cursor-pointer rounded-[12px] p-2 text-muted hover:text-danger"
                          aria-label={`حذف ${g.name}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newGroupCourseId) {
                pushToast("err", "اختر الكورس الأول — المجموعة بتتربط بكورس واحد");
                return;
              }
              const name = (document.getElementById("newGroupName") as HTMLInputElement)?.value?.trim();
              if (!name) {
                pushToast("err", "اكتب اسم المجموعة");
                return;
              }
              const res = await fetch("/api/v1/admin/exam-groups", {
                method: "POST",
                headers: { "content-type": "application/json", cookie: "dros_session=" + (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "") },
                body: JSON.stringify({ name, courseId: newGroupCourseId }),
              });
              const json = await res.json().catch(() => null);
              if (json?.ok) {
                setExamGroups((prev) => [...prev, json.data.group]);
                (document.getElementById("newGroupName") as HTMLInputElement).value = "";
                setNewGroupCourseId("");
                pushToast("ok", "تم إنشاء المجموعة");
              } else {
                pushToast("err", json?.error?.message ?? "فشل");
              }
            }}
            className="grid gap-2 rounded-[12px] border border-line bg-surface2/30 p-4 sm:grid-cols-[1fr_1fr_auto]"
          >
            <Input id="newGroupName" aria-label="اسم مجموعة الامتحانات" placeholder="اسم المجموعة (مثلاً: تدريبي، تشخيصي، نهائي)" className="h-9 text-sm" />
            <Select
              aria-label="كورس مجموعة الامتحانات"
              value={newGroupCourseId}
              onChange={(e) => setNewGroupCourseId(e.target.value)}
              className="h-9 text-sm"
            >
              <option value="">اختر الكورس</option>
              {localCourses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
            <Button type="submit" variant="primary" size="sm">
              <Plus size={13} /> إضافة مجموعة
            </Button>
          </form>
        </Card>
      )}

      {activeCategory === "exams" && activeSubFeature === "exams_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={GraduationCap}
            title="جدول الامتحانات الإلكترونية"
            count={filteredExams.length}
            hint="يمكنك نشر أو إخفاء أو حذف الامتحانات فوراً"
            actions={
              <>
                <Select value={examModeFilter} onChange={(e) => setExamModeFilter(e.target.value)} aria-label="فلتر نوع الامتحان" className="h-9 w-32 text-xs">
                  <option value="all">كل الأنواع</option>
                  <option value="graded">امتحانات مقيمة</option>
                  <option value="practice">تدريبية</option>
                </Select>
                <Button onClick={() => setActiveSubFeature("exams_manage")} variant="primary" size="sm">
                  <Plus size={14} /> إنشاء امتحان
                </Button>
              </>
            }
          />
          <AdminTable
            columns={examColumns}
            rows={filteredExams}
            rowPending={(e) => pendingIds.has(`exam-${e.id}`)}
            emptyTitle="لا توجد امتحانات"
            emptyHint="أنشئ أول امتحان واربطه بمقرر دراسي."
            emptyAction={
              <Button onClick={() => setActiveSubFeature("exams_manage")} variant="primary" size="sm">
                <Plus size={14} /> إنشاء امتحان جديد
              </Button>
            }
          />
        </Card>
      )}

      {editingCourse ? (
        <CourseEditModal
          course={editingCourse}
          grades={grades}
          subjects={subjects}
          onClose={() => setEditingCourse(null)}
          onSaved={(message) => {
            pushToast("ok", message);
            router.refresh();
          }}
        />
      ) : null}

      {editingExam ? (
        <ExamEditModal
          exam={editingExam}
          onClose={() => setEditingExam(null)}
          onSaved={(message) => {
            pushToast("ok", message);
            router.refresh();
          }}
        />
      ) : null}

      {examQuestionsFor ? (
        <ExamQuestionsModal
          examId={examQuestionsFor.id}
          examTitle={examQuestionsFor.title}
          onClose={() => setExamQuestionsFor(null)}
        />
      ) : null}

      {activeCategory === "exams" && activeSubFeature === "exams_manage" && (
        <Card className="mx-auto max-w-xl space-y-4 p-6">
          <SectionHeader
            icon={PlusCircle}
            title="إنشاء وتصميم امتحان جديد"
            actions={
              <Button onClick={() => setActiveSubFeature("exams_table")} variant="ghost" size="sm">
                العودة للجدول
              </Button>
            }
          />
          <form onSubmit={handleCreateExam} className="space-y-4">
            <Field label="عنوان الامتحان / الاختبار">
              <Input
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="امتحان تفاضل وتكامل - الوحدة الأولى (النهايات والاتصال)"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="المقرر الدراسي المرتبط">
                <Select value={examCourseId} onChange={(e) => setExamCourseId(e.target.value)}>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="نوع الامتحان">
                <Select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as typeof examType)}
                >
                  <option value="graded">رسمي / مقيّم بدرجات</option>
                  <option value="practice">تدريبي / تجريبي</option>
                  <option value="quiz">كويز سريع</option>
                  <option value="surprise">مفاجئ (pop quiz)</option>
                  <option value="final">نهائي</option>
                  <option value="diagnostic">تشخيصي</option>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field label="مدة الامتحان (دقيقة)">
                <Input required type="number" dir="ltr" min="5" max="300" value={examDuration} onChange={(e) => setExamDuration(e.target.value)} />
              </Field>
              <Field label="نسبة النجاح %">
                <Input type="number" dir="ltr" min="0" max="100" value={examPassingScore} onChange={(e) => setExamPassingScore(e.target.value)} />
              </Field>
              <Field label="أقصى محاولات (فاضي = مفتوح)">
                <Input type="number" dir="ltr" min="1" max="20" placeholder="∞" value={examMaxAttempts} onChange={(e) => setExamMaxAttempts(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="وقت لكل سؤال (ثانية، فاضي = مفتوح)">
                <Input type="number" dir="ltr" min="10" max="3600" placeholder="∞" value={examPerQuestionSec} onChange={(e) => setExamPerQuestionSec(e.target.value)} />
              </Field>
              <Field label="مجموعة امتحانات (اختياري)">
                <Select value={examGroupId} onChange={(e) => setExamGroupId(e.target.value)}>
                  <option value="">— بدون مجموعة —</option>
                  {examGroups
                    .filter((g) => g.courseId === examCourseId)
                    .map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="متاح من" hint="بتوقيت القاهرة">
                <Input type="datetime-local" value={examAvailableFrom} onChange={(e) => setExamAvailableFrom(e.target.value)} />
              </Field>
              <Field label="متاح حتى" hint="بتوقيت القاهرة">
                <Input type="datetime-local" value={examAvailableUntil} onChange={(e) => setExamAvailableUntil(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="امتحان مسبق مطلوب (اختياري)">
                <Select value={examPrerequisiteId} onChange={(e) => setExamPrerequisiteId(e.target.value)}>
                  <option value="">— بدون شرط —</option>
                  {availableExams
                    .filter((ae) => ae.id !== undefined)
                    .map((ae) => (
                      <option key={ae.id} value={ae.id}>{ae.title}</option>
                    ))}
                </Select>
              </Field>
              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" checked={examShuffle} onChange={(e) => setExamShuffle(e.target.checked)} className="rounded-[12px] accent-brand" />
                  خلط ترتيب الأسئلة
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" checked={examShowResults} onChange={(e) => setExamShowResults(e.target.checked)} className="rounded-[12px] accent-brand" />
                  عرض النتيجة فوراً للطالب
                </label>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={examIsPublished}
                onChange={(e) => setExamIsPublished(e.target.checked)}
                className="rounded-[12px] accent-brand"
              />
              نشر الامتحان فوراً للطلاب المشتركين في المقرر
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="submit" name="intent" value="draft" formNoValidate disabled={busy} variant="outline" className="w-full">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                حفظ كمسودة
              </Button>
              <Button type="submit" name="intent" value="publish" disabled={busy} variant="primary" className="w-full">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                حفظ ونشر الامتحان
              </Button>
            </div>
          </form>
        </Card>
      )}

      {activeCategory === "exams" && activeSubFeature === "questions_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={HelpCircle}
            title="بنك الأسئلة والتمارين"
            count={filteredQuestions.length}
            hint="أسئلة اختيار من متعدد مرتبطة بالكورسات — فعّل فلتر الكورس لعرض أسئلة كورس محدد"
            actions={
              <>
                <Select value={qCourseFilter} onChange={(e) => setQCourseFilter(e.target.value)} className="h-9 w-36 text-xs" aria-label="فلتر الكورس">
                  <option value="all">كل الكورسات</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </Select>
                <Select value={questionTopicFilter} onChange={(e) => setQuestionTopicFilter(e.target.value)} aria-label="فلتر موضوع السؤال" className="h-9 w-32 text-xs">
                  <option value="all">كل المواضيع</option>
                  {questionTopics.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>
                <Button onClick={() => setActiveSubFeature("questions_manage")} variant="primary" size="sm">
                  <Plus size={14} /> سؤال فردي
                </Button>
                <Button onClick={() => setActiveSubFeature("bulk_questions_add")} variant="outline" size="sm">
                  <Layers size={14} /> إضافة مجمعة
                </Button>
              </>
            }
          />
          <AdminTable
            columns={questionColumns}
            rows={filteredQuestions}
            rowPending={(q) => pendingIds.has(`question-${q.id}`)}
            emptyTitle="بنك الأسئلة فارغ"
            emptyHint="أضف أسئلة فردية أو استورد مجموعة كاملة دفعة واحدة."
            emptyAction={
              <Button onClick={() => setActiveSubFeature("bulk_questions_add")} variant="primary" size="sm">
                <Layers size={14} /> استيراد أسئلة مجمعة
              </Button>
            }
          />
        </Card>
      )}

      {activeCategory === "exams" && activeSubFeature === "questions_manage" && (
        <Card className="mx-auto max-w-2xl space-y-4 p-6">
          <SectionHeader
            icon={HelpCircle}
            title="إضافة سؤال جديد لبنك الأسئلة"
            actions={
              <Button onClick={() => setActiveSubFeature("questions_table")} variant="ghost" size="sm">
                العودة للبنك
              </Button>
            }
          />
          <form onSubmit={handleCreateQuestion} className="space-y-4">
            <Field label="الكورس">
              {/* The course was never asked for: every question from this form was
                  filed under courses[0], whatever the admin meant. */}
              <Select
                value={qCourseId}
                onChange={(e) => {
                  const next = e.target.value;
                  setQCourseId(next);
                  const picked = courses.find((c) => c.id === next);
                  if (picked?.subjectId) setQSubjectId(picked.subjectId);
                }}
              >
                <option value="">اختر الكورس</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="الفرع">
                <Select value={qSubjectId} onChange={(e) => setQSubjectId(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="الموضوع / الدرس">
                <Input required value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="مثال: النهايات والدوال المثلثية" />
              </Field>
            </div>
            <Field label="نص السؤال أو المعادلة">
              <Textarea
                required
                rows={3}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="إذا كانت س + ص = 10 و س² - ص² = 40، فما هي قيمة س - ص؟"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="الخيار الأول (1)">
                <Input required value={qOpt1} onChange={(e) => setQOpt1(e.target.value)} placeholder="4" />
              </Field>
              <Field label="الخيار الثاني (2)">
                <Input required value={qOpt2} onChange={(e) => setQOpt2(e.target.value)} placeholder="6" />
              </Field>
              <Field label="الخيار الثالث (3)">
                <Input required value={qOpt3} onChange={(e) => setQOpt3(e.target.value)} placeholder="8" />
              </Field>
              <Field label="الخيار الرابع (4)">
                <Input required value={qOpt4} onChange={(e) => setQOpt4(e.target.value)} placeholder="10" />
              </Field>
            </div>
            <Field label="رقم الخيار الصحيح">
              <Select value={qCorrectIdx} onChange={(e) => setQCorrectIdx(e.target.value)}>
                <option value="0">الخيار الأول (1)</option>
                <option value="1">الخيار الثاني (2)</option>
                <option value="2">الخيار الثالث (3)</option>
                <option value="3">الخيار الرابع (4)</option>
              </Select>
            </Field>
            <Field label="خطوات وتفسير الحل">
              <Textarea
                rows={2}
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                placeholder="تحليل فرق بين مربعين: (س - ص)(س + ص) = 40 إذن (س - ص) * 10 = 40 ومنها س - ص = 4"
              />
            </Field>
            <Button type="submit" disabled={busy} variant="primary" className="w-full">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              حفظ السؤال في البنك
            </Button>
          </form>
        </Card>
      )}

      {activeCategory === "exams" && activeSubFeature === "bulk_questions_add" && (
        <Card className="mx-auto max-w-2xl space-y-4 p-6">
          <SectionHeader
            icon={Layers}
            title="استيراد وإضافة أسئلة مجمعة"
            actions={
              <Button onClick={() => setActiveSubFeature("questions_table")} variant="ghost" size="sm">
                العودة للبنك
              </Button>
            }
          />
          <Field label="الكورس">
            {/* The bulk path sent courseId: "" while the API requires a course,
                so every bulk import was rejected one question at a time. */}
            <Select
              value={bulkCourseId}
              onChange={(e) => {
                const next = e.target.value;
                setBulkCourseId(next);
                const picked = courses.find((c) => c.id === next);
                if (picked?.subjectId) setBulkSubjectId(picked.subjectId);
              }}
            >
              <option value="">اختر الكورس</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="الفرع">
              <Select value={bulkSubjectId} onChange={(e) => setBulkSubjectId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="الموضوع الموحد للأسئلة">
              <Input value={bulkTopic} onChange={(e) => setBulkTopic(e.target.value)} placeholder="عام" />
            </Field>
          </div>
          <div className="rounded-[12px] border border-line bg-surface2/60 p-4 text-sm leading-relaxed text-muted">
            <p className="font-semibold text-ink">صيغة كل سؤال:</p>
            <p>
              سطر السؤال (يمكن أن يبدأ بترقيم)، ثم كل خيار في سطر، ثم سطر{" "}
              <span className="font-mono text-xs" dir="rtl">الإجابة: رقم الخيار</span> — ويفصل بين الأسئلة سطر فارغ.
            </p>
          </div>
          <Textarea
            rows={10}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="font-mono text-xs"
            placeholder={"1. ما هو ميل المستقيم 2x + 3y = 6؟\n-2/3\n3/2\n2/3\n-3/2\nالإجابة: 1\n\n2. إذا كان جا(س) = 0.5 فإن س = ؟\n30\n45\n60\n90\nالإجابة: 1"}
            aria-label="نص الأسئلة المجمعة"
          />
          <Button type="button" onClick={handleBulkImport} disabled={bulkBusy || !bulkText.trim()} variant="primary" className="w-full">
            {bulkBusy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            {bulkBusy ? "جارٍ الإدراج..." : "معالجة وإدراج الأسئلة في البنك"}
          </Button>
          {bulkResult && (
            <div
              className={cn(
                "rounded-[12px] border p-4 text-sm leading-relaxed",
                bulkResult.added > 0 ? "border-success/30 bg-success/10" : "border-danger/30 bg-danger/10"
              )}
              role="status"
            >
              <p className="font-semibold text-ink">
                النتيجة: تم إدراج {bulkResult.added} من {bulkResult.total} سؤالاً
                {bulkResult.errors.length > 0 ? ` — ورفض ${bulkResult.errors.length}` : ""}.
              </p>
              {bulkResult.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-muted">
                  {bulkResult.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      )}

      {activeCategory === "exams" && activeSubFeature === "exam_results_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader icon={CheckCircle2} title="نتائج ومحاولات الطلاب" count={attempts.length} hint="تصحيح تلقائي فوري مع رصد الدرجة" />
          <AdminTable
            columns={attemptColumns}
            rows={attempts}
            emptyTitle="لا توجد محاولات بعد"
            emptyHint="ستظهر نتائج الطلاب هنا فور تقديم أول امتحان."
          />
        </Card>
      )}

      {/* ═══ 4. BILLING & ACTIVATION CODES ═══ */}
      {activeCategory === "billing_codes" && activeSubFeature === "create_codes" && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={Sparkles} title="توليد وحفظ أكواد" hint="أكواد تفعيل كورس للسنتر، أو شحن محفظة، أو كوبونات خصم — تُحفظ تلقائياً في قاعدة البيانات" />
            <form onSubmit={handleBatchGenerateCodes} className="space-y-4">
              <Field label="نوع الكود">
                <Select value={codeKind} onChange={(e) => setCodeKind(e.target.value as typeof codeKind)} className="h-10 text-xs">
                  <option value="course_access">كود تفعيل كورس (للسنتر)</option>
                  <option value="wallet_balance">كود شحن محفظة</option>
                  <option value="course_percent">كوبون خصم نسبة</option>
                </Select>
              </Field>
              {codeKind === "course_access" && (
                <Field label="الكورس الذي يفعّله الكود">
                  <Select value={codeCourseId} onChange={(e) => setCodeCourseId(e.target.value)} className="h-10 text-xs">
                    {localCourses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                </Field>
              )}
              {codeKind === "course_access" && (
                <div className="grid grid-cols-2 gap-4">
                  <Field label="السنتر (اختياري)">
                    <Select value={codeCenterId} onChange={(e) => { setCodeCenterId(e.target.value); setCodeCenterGroupId(""); }} className="h-10 text-xs">
                      <option value="">بدون سنتر</option>
                      {localCenters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="مجموعة السنتر (اختياري)">
                    <Select value={codeCenterGroupId} onChange={(e) => setCodeCenterGroupId(e.target.value)} className="h-10 text-xs">
                      <option value="">بدون مجموعة</option>
                      {localCenterGroups.filter((g) => g.centerId === codeCenterId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </Select>
                  </Field>
                </div>
              )}
              {codeKind === "wallet_balance" && (
                <Field label="قيمة الشحن (ج.م)">
                  <Input required type="number" dir="ltr" min="5" value={codeAmount} onChange={(e) => setCodeAmount(e.target.value)} placeholder="150" />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-4">
                <Field label="بادئة الكود (Prefix)">
                  <Input required dir="ltr" value={codePrefix} onChange={(e) => setCodePrefix(e.target.value.toUpperCase())} placeholder="MATH" />
                </Field>
                <Field label="عدد الأكواد">
                  <Input required type="number" dir="ltr" min="1" max="100" value={codeCount} onChange={(e) => setCodeCount(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {codeKind === "course_percent" && (
                  <Field label="نسبة الخصم %">
                    <Input required type="number" dir="ltr" min="1" max="100" value={codePercent} onChange={(e) => setCodePercent(e.target.value)} />
                  </Field>
                )}
                <Field label="أقصى استخدام">
                  <Input required type="number" dir="ltr" min="1" value={codeMaxUses} onChange={(e) => setCodeMaxUses(e.target.value)} />
                </Field>
                <Field label="صالح لمدة (يوم)">
                  <Input required type="number" dir="ltr" min="1" max="365" value={codeDaysValid} onChange={(e) => setCodeDaysValid(e.target.value)} />
                </Field>
              </div>
              <Button type="submit" disabled={busy} variant="primary" className="w-full">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                توليد وحفظ في قاعدة البيانات
              </Button>
            </form>
          </Card>

          <Card className="space-y-4 p-6">
            <SectionHeader
              icon={KeyRound}
              title="الأكواد المنشأة حديثاً"
              count={generatedCodes.length}
              actions={
                generatedCodes.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedCodes.join("\n"));
                        pushToast("ok", "تم نسخ جميع الأكواد إلى الحافظة بنجاح!");
                      }}
                      className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-brand hover:underline"
                    >
                      <Copy size={13} /> نسخ الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintVouchersModal(generatedCodes)}
                      className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--gold-ink)] hover:underline"
                    >
                      <Printer size={13} /> بطاقات السنتر
                    </button>
                  </div>
                ) : undefined
              }
            />
            {generatedCodes.length === 0 ? (
              <div className="space-y-2 py-12 text-center text-muted">
                <KeyRound size={32} className="mx-auto text-brand opacity-30" />
                <p className="text-[18px]">حدد الخيارات واضغط «توليد وحفظ» لإنشاء الأكواد وعرضها.</p>
              </div>
            ) : (
              <div className="custom-scrollbar grid max-h-96 gap-2 overflow-y-auto sm:grid-cols-2">
                {generatedCodes.map((code, idx) => (
                  <div key={code} className="flex items-center justify-between rounded-[12px] border border-line bg-surface2 p-3">
                    <span className="select-all font-mono text-xs font-semibold text-ink" dir="ltr">
                      {code}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(code);
                        setCopiedIndex(idx);
                        setTimeout(() => setCopiedIndex(null), 1500);
                      }}
                      aria-label={`نسخ الكود ${code}`}
                      className="cursor-pointer rounded-[12px] p-2 text-muted transition-colors hover:bg-surface hover:text-brand"
                    >
                      {copiedIndex === idx ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "codes_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={KeyRound}
            title="سجل الأكواد في قاعدة البيانات"
            count={filteredCoupons.length}
            hint="فعّل أو عطّل أو احذف أي كود مباشرة من الجدول"
            actions={
              <Button onClick={() => setActiveSubFeature("create_codes")} variant="primary" size="sm">
                <Plus size={14} /> توليد أكواد جديدة
              </Button>
            }
          />
          <AdminTable
            columns={couponColumns}
            rows={filteredCoupons}
            rowPending={(c) => pendingIds.has(`coupon-${c.id}`)}
            emptyTitle="لا توجد أكواد"
            emptyHint="ولّد دفعة أكواد جديدة لتظهر هنا."
            emptyAction={
              <Button onClick={() => setActiveSubFeature("create_codes")} variant="primary" size="sm">
                <Plus size={14} /> توليد أكواد
              </Button>
            }
          />
        </Card>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "coupons_create" && (
        <CouponsManageScreen coupons={coupons} courses={courses} mode="create" />
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "coupons_manage" && (
        <CouponsManageScreen coupons={coupons} courses={courses} mode="manage" />
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "coupons_table" && (
        <CouponsManageScreen coupons={coupons} courses={courses} mode="table" />
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "manual_payment" && (
        <Card className="mx-auto max-w-xl space-y-4 p-6">
          <SectionHeader
            icon={CreditCard}
            title="تفعيل اشتراك ودفع يدوي (سنتر / فودافون كاش)"
            actions={
              <Button onClick={() => setActiveSubFeature("subscriptions_table")} variant="ghost" size="sm">
                عرض الاشتراكات
              </Button>
            }
          />
          <form onSubmit={handleManualEnroll} className="space-y-4">
            <Field label="البريد الإلكتروني للطالب المسجل">
              <Input required type="email" dir="ltr" value={mpStudentEmail} onChange={(e) => setMpStudentEmail(e.target.value)} placeholder="student@example.com" />
            </Field>
            <Field label="المقرر المراد تفعيله">
              <Select
                value={mpCourseId}
                onChange={(e) => {
                  setMpCourseId(e.target.value);
                  const found = courses.find((c) => c.id === e.target.value);
                  if (found) setMpAmount(String(found.priceCents / 100));
                }}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} — {formatEGP(c.priceCents)}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="طريقة الدفع">
                <Select value={mpMethod} onChange={(e) => setMpMethod(e.target.value as typeof mpMethod)}>
                  <option value="center_cash">نقداً بالسنتر</option>
                  <option value="vodafone_cash">فودافون كاش</option>
                  <option value="instapay">إنستاباي</option>
                </Select>
              </Field>
              <Field label="المبلغ المحصل (ج.م)">
                <Input required type="number" dir="ltr" min="0" value={mpAmount} onChange={(e) => setMpAmount(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" disabled={busy} variant="primary" className="w-full">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
              تفعيل الاشتراك وتسجيل الإيصال
            </Button>
          </form>
        </Card>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "payment_requests" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Receipt}
            title="طلبات شحن الرصيد"
            count={paymentRequests.filter((r) => r.status === "pending").length}
            hint="راجع إيصال التحويل ثم أصدر كود شحن رصيد أو كود تفعيل كورس — يصل الطالب عبر الإشعارات"
            actions={
              <div className="flex gap-2">
                {(["pending", "approved", "rejected", "all"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPrFilter(f)}
                    className={`cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                      prFilter === f ? "bg-brand text-white" : "bg-surface2 text-muted hover:text-ink"
                    }`}
                  >
                    {f === "pending" ? "معلقة" : f === "approved" ? "مقبولة" : f === "rejected" ? "مرفوضة" : "الكل"}
                  </button>
                ))}
              </div>
            }
          />

          {!prLoaded ? (
            <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
          ) : paymentRequests.filter((r) => prFilter === "all" || r.status === prFilter).length === 0 ? (
            <div className="space-y-2 py-12 text-center text-muted">
              <Receipt size={32} className="mx-auto text-brand opacity-30" />
              <p className="text-[18px]">لا توجد طلبات في هذه القائمة.</p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {paymentRequests
                .filter((r) => prFilter === "all" || r.status === prFilter)
                .map((r) => {
                  const kind = prIssueKind[r.id] ?? "wallet_balance";
                  const busy = prBusyId === r.id;
                  return (
                    <div key={r.id} className="space-y-4 rounded-[16px] border border-line bg-surface2/40 p-4">
                      {/* student + request meta */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{r.studentName}</p>
                          <p className="truncate font-mono text-xs text-muted" dir="ltr">
                            {r.studentEmail}
                            {r.studentPhone ? ` · ${r.studentPhone}` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-2 text-xs font-bold ${
                            r.status === "pending"
                              ? "bg-amber-500/15 text-amber-600"
                              : r.status === "approved"
                                ? "bg-success/10 text-success"
                                : "bg-danger/10 text-danger"
                          }`}
                        >
                          {r.status === "pending" ? "معلق" : r.status === "approved" ? "مقبول" : "مرفوض"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted">
                        <span>
                          المبلغ: <span className="font-mono font-bold text-ink">{r.amountEgp} ج.م</span>
                        </span>
                        <span>الطريقة: {r.method}</span>
                        {r.senderName ? <span>المحوّل: {r.senderName}</span> : null}
                        <span className="font-mono text-xs">{new Date(r.createdAt).toLocaleString("ar-EG")}</span>
                      </div>

                      {/* proof screenshot */}
                      <a
                        href={`/api/v1/admin/payment-requests/${r.id}/screenshot`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline"
                      >
                        <ImageIcon size={13} /> عرض إيصال التحويل
                      </a>

                      {r.status === "approved" && r.issuedCode ? (
                        <div className="flex items-center justify-between gap-2 rounded-[12px] border border-success/30 bg-success/10 px-4 py-2">
                          <span className="select-all font-mono text-xs font-bold text-success" dir="ltr">
                            {r.issuedCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(r.issuedCode ?? "");
                              setPrCopiedId(r.id);
                              setTimeout(() => setPrCopiedId(null), 1500);
                            }}
                            className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-success hover:underline"
                          >
                            {prCopiedId === r.id ? <Check size={12} /> : <Copy size={12} />} نسخ
                          </button>
                        </div>
                      ) : null}

                      {r.status === "rejected" && r.adminNote ? (
                        <p className="text-xs text-muted">سبب الرفض: {r.adminNote}</p>
                      ) : null}

                      {/* actions for pending */}
                      {r.status === "pending" ? (
                        prRejectOpen === r.id ? (
                          <div className="space-y-2 rounded-[12px] border border-danger/30 bg-danger/5 p-4">
                            <Input
                              placeholder="سبب الرفض (يظهر للطالب)"
                              value={prRejectNote}
                              onChange={(e) => setPrRejectNote(e.target.value)}
                              maxLength={500}
                            />
                            <div className="flex gap-2">
                              <Button variant="danger" size="sm" disabled={busy} onClick={() => handleRejectRequest(r.id)}>
                                {busy ? <Loader2 size={14} className="animate-spin" /> : null} تأكيد الرفض
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setPrRejectOpen(null)}>
                                إلغاء
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5 border-t border-line pt-3">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setPrIssueKind({ ...prIssueKind, [r.id]: "wallet_balance" })}
                                className={`flex-1 cursor-pointer rounded-[12px] border px-4 py-2 text-xs font-bold transition-colors ${
                                  kind === "wallet_balance"
                                    ? "border-brand bg-neon-lime-soft text-brand"
                                    : "border-line text-muted hover:text-ink"
                                }`}
                              >
                                كود شحن رصيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setPrIssueKind({ ...prIssueKind, [r.id]: "course_access" })}
                                className={`flex-1 cursor-pointer rounded-[12px] border px-4 py-2 text-xs font-bold transition-colors ${
                                  kind === "course_access"
                                    ? "border-brand bg-neon-lime-soft text-brand"
                                    : "border-line text-muted hover:text-ink"
                                }`}
                              >
                                كود تفعيل كورس
                              </button>
                            </div>

                            {kind === "wallet_balance" ? (
                              <>
                                <Input
                                  type="number"
                                  min={1}
                                  placeholder="مبلغ الرصيد ج.م"
                                  value={prIssueAmount[r.id] ?? String(r.amountEgp)}
                                  onChange={(e) => setPrIssueAmount({ ...prIssueAmount, [r.id]: e.target.value })}
                                />
                                {Number(prIssueAmount[r.id] ?? r.amountEgp) !== r.amountEgp ? (
                                  <div className="space-y-1">
                                    <Input
                                      placeholder="سبب تعديل المبلغ (مطلوب)"
                                      value={prIssueReason[r.id] ?? ""}
                                      onChange={(e) => setPrIssueReason({ ...prIssueReason, [r.id]: e.target.value })}
                                    />
                                    <p className="text-xs text-warning">
                                      الإيصال {r.amountEgp} ج.م — أقصى مبلغ {r.amountEgp * 2} ج.م
                                    </p>
                                  </div>
                                ) : null}
                              </>
                            ) : (
                              <Select
                                value={prIssueCourse[r.id] ?? ""}
                                onChange={(e) => setPrIssueCourse({ ...prIssueCourse, [r.id]: e.target.value })}
                              >
                                <option value="">— اختر الكورس —</option>
                                {courses.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.title}
                                  </option>
                                ))}
                              </Select>
                            )}

                            <div className="flex gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                className="flex-1"
                                disabled={busy}
                                onClick={() => handleIssueRequestCode(r.id)}
                              >
                                {busy ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                                إصدار الكود وإشعار الطالب
                              </Button>
                              <Button variant="danger" size="sm" disabled={busy} onClick={() => setPrRejectOpen(r.id)}>
                                رفض
                              </Button>
                            </div>
                          </div>
                        )
                      ) : null}
                    </div>
                  );
                })}
            </div>
          )}
        </Card>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "orders_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader icon={Receipt} title="جدول الطلبات والمدفوعات" count={filteredOrders.length} hint="جميع عمليات الشراء عبر البوابة الإلكترونية" />
          <AdminTable
            columns={orderColumns}
            rows={filteredOrders}
            emptyTitle="لا توجد طلبات بعد"
            emptyHint="ستظهر عمليات الشراء الإلكترونية هنا فور حدوثها."
          />
        </Card>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "subscriptions_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Receipt}
            title="سجل الاشتراكات"
            count={filteredSubscriptions.length}
            actions={
              <Button onClick={() => setActiveSubFeature("manual_payment")} variant="primary" size="sm">
                <Plus size={14} /> تفعيل اشتراك يدوي
              </Button>
            }
          />
          <AdminTable
            columns={subscriptionColumns}
            rows={filteredSubscriptions}
            emptyTitle="لا توجد اشتراكات"
            emptyHint="فعّل اشتراكاً يدوياً أو انتظر اشتراكات الطلاب الإلكترونية."
          />
        </Card>
      )}

      {activeCategory === "billing_codes" && activeSubFeature === "invoices_table" && (
        <Card className="space-y-4 p-6">
          <SectionHeader icon={Receipt} title="الفواتير والإيصالات المالية" count={invoices.length} countLabel={invoicesLabel(invoices.length)} />
          <AdminTable
            columns={invoiceColumns}
            rows={invoices}
            emptyTitle="لا توجد فواتير"
            emptyHint="تُصدر الفواتير تلقائياً مع كل عملية اشتراك."
          />
        </Card>
      )}

      {/* ═══ 5. USERS & STUDENTS ═══ */}
      {activeCategory === "users" && activeSubFeature === "users_table" && (
        <div className="space-y-4">
          <PasswordRequestsCard />
        </div>
      )}

      {activeCategory === "users" && activeSubFeature === "users_table" && (
        <Card className="space-y-4 p-4 sm:p-6">
          {/* One toolbar, one card: the screen title lives in the page header,
              so the card carries the tools and the count - nothing else. */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full md:basis-0 md:flex-1">
              <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="ابحث بالاسم أو البريد أو الموبايل…"
                aria-label="بحث في المستخدمين"
                className="h-11 w-full ps-9 text-sm"
              />
            </div>
            <div className="hidden items-center gap-2 md:flex">
              <Select value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)} aria-label="فلتر رتبة المستخدم" className="h-11 w-32 text-sm">
                <option value="all">كل الرتب</option>
                <option value="student">طلاب</option>
                <option value="teacher">معلمون</option>
                <option value="admin">مديرون</option>
                <option value="assistant">مشرفون</option>
              </Select>
              <Select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} aria-label="فلتر حالة المستخدم" className="h-11 w-32 text-sm">
                <option value="all">كل الحالات</option>
                <option value="active">نشط فقط</option>
                <option value="inactive">مجمد فقط</option>
              </Select>
            </div>
            {/* Phone: one control instead of two full-width filters. */}
            <button
              type="button"
              onClick={() => setUsersFiltersOpen((v) => !v)}
              aria-expanded={usersFiltersOpen}
              aria-controls="users-filters"
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-sm font-semibold text-ink md:hidden"
            >
              <SlidersHorizontal size={15} className="text-muted" />
              فلاتر
              {activeUserFilterCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-brand text-xs font-bold text-white">{activeUserFilterCount}</span>
              )}
            </button>
            <Button onClick={() => setActiveSubFeature("add_student")} variant="primary" size="sm" className="h-11 shrink-0">
              <UserPlus size={15} /> إضافة طالب
            </Button>
          </div>
          {usersFiltersOpen ? (
            <div id="users-filters" className="flex flex-col gap-2 md:hidden">
              <Select value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)} aria-label="فلتر رتبة المستخدم" className="h-11 w-full text-sm">
                <option value="all">كل الرتب</option>
                <option value="student">طلاب</option>
                <option value="teacher">معلمون</option>
                <option value="admin">مديرون</option>
                <option value="assistant">مشرفون</option>
              </Select>
              <Select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} aria-label="فلتر حالة المستخدم" className="h-11 w-full text-sm">
                <option value="all">كل الحالات</option>
                <option value="active">نشط فقط</option>
                <option value="inactive">مجمد فقط</option>
              </Select>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span>
              <span className="font-bold tabular-nums text-ink">{filteredUsers.length}</span> مستخدم
            </span>
            <span className="hidden sm:inline">تعديل الرتب · تجميد/تفعيل · شحن المحفظة</span>
          </div>
          <AdminTable
            columns={userColumns}
            rows={filteredUsers}
            rowPending={(u) => pendingIds.has(`user-${u.id}`)}
            mobileTitle={(u) => (
              <div>
                <p className="font-semibold text-ink">{u.name}</p>
                <span className="flex items-center gap-2 text-xs text-muted">
                  <span dir="ltr">{u.email}</span>
                  <button
                    type="button"
                    onClick={() => copyText(u.email, `تم نسخ بريد ${u.name}`)}
                    aria-label={`نسخ بريد ${u.name}`}
                    className="cursor-pointer rounded-[12px] p-0.5 transition-colors hover:bg-surface2 hover:text-brand"
                  >
                    <Copy size={11} />
                  </button>
                </span>
              </div>
            )}
            emptyTitle="لا يوجد مستخدمون مطابقون"
            emptyHint="جرّب تعديل البحث أو عوامل التصفية."
          />
        </Card>
      )}

      {activeCategory === "users" && activeSubFeature === "add_student" && (
        <Card className="mx-auto max-w-xl space-y-4 p-6">
          <SectionHeader
            icon={UserPlus}
            title="تسجيل حساب طالب جديد يدوياً"
            actions={
              <Button onClick={() => setActiveSubFeature("users_table")} variant="ghost" size="sm">
                العودة للجدول
              </Button>
            }
          />
          <form onSubmit={handleAddStudent} className="space-y-4">
            <Field label="الاسم الرباعي للطالب">
              <Input required value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="أحمد محمد السيد علي" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="البريد الإلكتروني">
                <Input required type="email" dir="ltr" value={newStudentEmail} onChange={(e) => setNewStudentEmail(e.target.value)} placeholder="student@gmail.com" />
              </Field>
              <Field label="رقم الموبايل / واتساب">
                <Input dir="ltr" value={newStudentPhone} onChange={(e) => setNewStudentPhone(e.target.value)} placeholder="01012345678" />
              </Field>
            </div>
            <Field label="كلمة المرور الافتراضية" hint="يُنصح بأن يغيّر الطالب كلمة المرور بعد أول دخول">
              <Input required dir="ltr" value={newStudentPass} onChange={(e) => setNewStudentPass(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy} variant="primary" className="w-full">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />}
              تسجيل الطالب وتفعيل الحساب
            </Button>
          </form>
        </Card>
      )}

      {activeCategory === "users" && activeSubFeature === "manage_admin" && (
        <Card className="space-y-4 p-6">
          <SectionHeader icon={ShieldCheck} title="المسؤولون والمشرفون" hint="الفريق الذي يملك صلاحيات الدخول إلى لوحة الإدارة" />
          <div className="divide-y divide-line">
            {localUsers.filter((u) => isAdminRole(u.role)).length === 0 ? (
              <p className="py-6 text-center text-[18px] text-muted">لا يوجد حسابات إدارية بعد.</p>
            ) : (
              localUsers
                // Only roles that actually reach the admin console. Parents and
                // students were listed here as if they were staff.
                .filter((u) => isAdminRole(u.role))
                .map((admin) => (
                  <div key={admin.id} className="flex items-center justify-between py-4 text-xs">
                    <div>
                      <p className="font-semibold text-ink">{admin.name}</p>
                      <p className="text-muted" dir="ltr">{admin.email}</p>
                    </div>
                    <Badge tone="muted">{ROLE_LABELS[admin.role]}</Badge>
                  </div>
                ))
            )}
          </div>
        </Card>
      )}

      {activeCategory === "users" && activeSubFeature === "user_profile" && (
        <UserProfileScreen users={users} subscriptions={subscriptions} orders={orders} />
      )}

      {activeCategory === "users" && activeSubFeature === "users_stats" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard icon={Users} label="إجمالي الطلاب" value={localUsers.length} hint="جميع الحسابات المسجلة" />
          <KpiCard
            icon={UserCheck}
            label="الحسابات النشطة"
            value={localUsers.filter((u) => u.isActive).length}
            hint="غير مجمدة"
            hintTone="success"
            iconTone="success"
          />
          <KpiCard
            icon={Wallet}
            label="إجمالي أرصدة المحافظ"
            value={formatEGP(localUsers.reduce((sum, u) => sum + u.balanceCents, 0))}
            hint="أرصدة قابلة للاستخدام"
            hintTone="brand"
            iconTone="gold"
          />
        </div>
      )}

      {/* ═══ 6. COMMUNICATIONS & FORUM ═══ */}
      {activeCategory === "communications" && activeSubFeature === "community_groups" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={Users}
            title="مجموعات المجتمع"
            count={cgList.length}
            hint="أنشئ مجموعات نقاش عامة، أو مرتبطة بكورس محدد، أو بمرحلة، أو مخصصة لمستخدمين بعينهم"
            actions={
              <Button onClick={() => setCgFormOpen((v) => !v)} variant="primary" size="sm">
                <Plus size={14} /> مجموعة جديدة
              </Button>
            }
          />

          {cgFormOpen && (
            <form
              onSubmit={createCommunityGroup}
              className="space-y-4 rounded-[12px] border border-brand/40 bg-brand/5 p-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <Field label="اسم المجموعة">
                  <Input required value={cgName} onChange={(e) => setCgName(e.target.value)} placeholder="مثال: جروب الفائقين" />
                </Field>
                <Field label="النطاق (من يستطيع رؤية النقاشات)">
                  <Select value={cgScope} onChange={(e) => setCgScope(e.target.value as typeof cgScope)}>
                    <option value="public">متاح للعامه</option>
                    <option value="course">للمشتركين في كورس محدد</option>
                    <option value="stage">لطلاب مرحلة محددة</option>
                    <option value="custom">حسب تخصيص الأدمن (يدوي)</option>
                  </Select>
                </Field>
              </div>
              {cgScope === "course" && (
                <Field label="اختر الكورس">
                  <Select value={cgCourseId} onChange={(e) => setCgCourseId(e.target.value)}>
                    <option value="">— اختر كورس —</option>
                    {localCourses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                </Field>
              )}
              {cgScope === "stage" && (
                <Field label="اختر المرحلة الدراسية">
                  <Select value={cgStageId} onChange={(e) => setCgStageId(e.target.value)}>
                    <option value="">— اختر مرحلة —</option>
                    {localStages.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              {cgScope === "custom" && (
                <Field label="IDs الأعضاء (افصل بفواصل)">
                  <Input value={cgNewMemberIds} onChange={(e) => setCgNewMemberIds(e.target.value)} placeholder="uuid1,uuid2,uuid3" className="font-mono text-xs" />
                </Field>
              )}
              <Field label="الوصف">
                <Input value={cgDescription} onChange={(e) => setCgDescription(e.target.value)} placeholder="وصف مختصر للمجموعة" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="رابط صورة الغلاف (اختياري)">
                  <Input dir="ltr" value={cgCover} onChange={(e) => setCgCover(e.target.value)} placeholder="https://..." />
                </Field>
                <Field label="الترتيب">
                  <Input type="number" min="0" value={cgSortOrder} onChange={(e) => setCgSortOrder(e.target.value)} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                <input type="checkbox" checked={cgModeration} onChange={(e) => setCgModeration(e.target.checked)} className="rounded-[12px] accent-brand" />
                تتطلب مراجعة المشرفين قبل ظهور المنشورات
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" onClick={() => setCgFormOpen(false)} variant="ghost" size="sm">إلغاء</Button>
                <Button type="submit" disabled={cgBusy} variant="primary" size="sm">
                  {cgBusy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  إنشاء المجموعة
                </Button>
              </div>
            </form>
          )}

          {cgList.length === 0 ? (
            <p className="py-8 text-center text-[18px] text-muted">لا توجد مجموعات بعد — أنشئ أول مجموعة باستخدام الزر أعلاه.</p>
          ) : (
            <DraggableList
              items={cgList}
              onReorder={(newOrder) => {
                const previous = cgList;
                setCgList(newOrder.map((g, i) => ({ ...g, sortOrder: i + 1 })));
                /* Persisted, not just shown: a drag that survives until reload
                   and then snaps back is lost work. */
                void persistReorder("community_groups", newOrder.map((g) => g.id)).then((saved) => {
                  if (!saved) setCgList(previous);
                });
              }}
              renderItem={(g, handleProps) => {
                const scopeLabels: Record<string, { label: string; cls: string }> = {
                  public: { label: "عام", cls: "bg-brand/10 text-brand" },
                  course: { label: "كورس", cls: "bg-gold/10 text-[var(--gold-ink)]" },
                  stage: { label: "مرحلة", cls: "bg-success/10 text-success" },
                  custom: { label: "مخصص", cls: "bg-surface2 text-muted" },
                };
                const sl = scopeLabels[g.scope] ?? scopeLabels.public;
                return (
                  <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-line bg-surface2/40 p-4">
                    <button type="button" {...handleProps} title="اسحب" aria-label="اسحب المجموعة">
                      <GripVertical size={14} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-ink">{g.name}</p>
                        <span className={`rounded-full px-2 py-2 text-xs font-bold ${sl.cls}`}>{sl.label}</span>
                        {!g.isActive && <span className="rounded-full border border-line bg-surface px-2 py-2 text-xs font-bold text-muted">معطل</span>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">{g.description || "—"}</p>
                      <p className="font-mono text-xs text-muted">
                        {(g as any).courseTitle ?? ""} {(g as any).stageName ?? ""} · {g.postsCount} منشور · {g.membersCount} عضو
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCgActive(g)}
                        className={`rounded-[12px] border px-2 py-2 text-xs font-bold transition-colors ${
                          g.isActive ? "border-success/30 text-success" : "border-line text-muted"
                        }`}
                        title={g.isActive ? "تعطيل" : "تفعيل"}
                      >
                        {g.isActive ? "مفعّل" : "معطل"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`حذف المجموعة "${g.name}"؟`)) void deleteCommunityGroup(g.id);
                        }}
                        className="rounded-[12px] p-2 text-muted transition-colors hover:text-danger"
                        aria-label={`حذف ${g.name}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              }}
            />
          )}
          <CgMembersManager />
        </Card>
      )}

      {activeCategory === "communications" && activeSubFeature === "sms_messages" && (
        <Card className="mx-auto max-w-xl space-y-4 p-6">
          <SectionHeader icon={Send} title="إرسال تنبيه جماعي" hint="يصل التنبيه كإشعار داخلي داخل منصة الطالب فوراً" />
          <form
            onSubmit={handleSendBroadcast}
            className="space-y-4"
          >
            <Field label="الشريحة المستهدفة">
              <Select value={smsTarget} onChange={(e) => setSmsTarget(e.target.value as typeof smsTarget)} className="h-10 text-xs">
                <option value="all">جميع المستخدمين المسجلين</option>
                <option value="students">الطلاب فقط</option>
                <option value="parents">أولياء الأمور</option>
                <option value="centers">السناتر</option>
                <option value="specific_students">طلاب محددون (بالمعرف/الإيميل)</option>
                <option value="course_students">طلاب كورس محدد</option>
              </Select>
            </Field>
            {smsTarget === "specific_students" && (
              <>
                <Field label="معرفات الطلاب (اختياري)">
                  <Textarea
                    rows={3}
                    value={smsStudentIds}
                    onChange={(e) => setSmsStudentIds(e.target.value)}
                    placeholder="معرفات مفصولة بفواصل: uuid1,uuid2,uuid3..."
                    className="font-mono text-xs"
                  />
                </Field>
                <Field label="إيميلات الطلاب (اختياري)">
                  <Textarea
                    rows={3}
                    value={smsStudentEmails}
                    onChange={(e) => setSmsStudentEmails(e.target.value)}
                    placeholder="إيميلات مفصولة بفواصل: email1@test.com,email2@test.com"
                    className="font-mono text-xs"
                  />
                </Field>
              </>
            )}
            {smsTarget === "course_students" && (
              <Field label="اختر الكورس">
                <Select value={smsCourseId} onChange={(e) => setSmsCourseId(e.target.value)} className="h-10 text-xs">
                  <option value="">اختر كورس...</option>
                  {localCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="عنوان التنبيه">
              <Input required value={smsTitle} onChange={(e) => setSmsTitle(e.target.value)} maxLength={120} placeholder="تم رفع امتحان التفاضل الشامل" />
            </Field>
            <Field label="نص التنبيه">
              <Textarea
                required
                rows={4}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                maxLength={500}
                placeholder="تنبيه: تم رفع امتحان التفاضل والتكامل الشامل على المنصة، يرجى الدخول والحل قبل نهاية الأسبوع..."
              />
            </Field>
            <Button type="submit" disabled={busy} variant="primary" className="w-full">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              إرسال التنبيه الآن
            </Button>
          </form>
        </Card>
      )}

      {activeCategory === "academic" && activeSubFeature === "course_categories_manage" && (
        <CourseCategoriesScreen />
      )}

      {activeCategory === "academic" && activeSubFeature === "course_sections_manage" && (
        <CourseSectionsScreen mode="manage" />
      )}

      {activeCategory === "academic" && activeSubFeature === "course_sections_edit" && (
        <CourseSectionsScreen mode="edit" />
      )}

      {activeCategory === "academic" && activeSubFeature === "course_sections_move" && (
        <CourseSectionsScreen mode="move" />
      )}

      {activeCategory === "communications" && activeSubFeature === "community_groups_table" && (
        <CommunityGroupsTableScreen />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_admin_published" && (
        <ForumPostsScreen view="published" />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_admin_deleted" && (
        <ForumPostsScreen view="deleted" />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_admin_approved" && (
        <ForumPostsScreen view="approved" />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_admin_comments" && (
        <ForumCommentsScreen />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_post_notifications" && (
        <ForumNotificationsScreen />
      )}

      {activeCategory === "communications" && activeSubFeature === "forum_pending_topics" && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            icon={MessageSquare}
            title="مراجعة منشورات المجتمع"
            count={communityPosts.filter((p) => (p.status || "approved") === "pending").length}
            hint="اعتمد المنشورات لتظهر للطلاب، وردّ على أسئلة الطلاب بحل مصور أو فيديو يظهر كتعليق أسفل المنشور"
            actions={
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية بالحالة">
                {([
                  ["pending", "قيد المراجعة"],
                  ["approved", "معتمدة"],
                  ["rejected", "مرفوضة"],
                  ["all", "الكل"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPostStatusFilter(value)}
                    aria-pressed={postStatusFilter === value}
                    className={cn(
                      "cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-all",
                      postStatusFilter === value
                        ? "border-brand bg-brand/10 text-brand"
                        : "border-line bg-surface text-muted hover:text-ink"
                    )}
                  >
                    {label}
                    {value !== "all" && (
                      <span className="ms-1 tabular-nums opacity-70">
                        ({communityPosts.filter((p) => (p.status || "approved") === value).length})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            }
          />

          {visiblePosts.length === 0 ? (
            <p className="py-8 text-center text-[18px] text-muted">لا توجد منشورات في هذه الحالة.</p>
          ) : (
            <div className="divide-y divide-line">
              {visiblePosts.map((p) => {
                const key = `post-${p.id}`;
                const status = (p.status || "approved") as string;
                const draft = replyDrafts[p.id] ?? { body: "", mediaKind: "none", file: null as File | null };
                const replies = postReplies[p.id];
                return (
                  <div key={p.id} className={cn("space-y-4 py-4", pendingIds.has(key) && "opacity-50")}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">
                        {p.authorName}
                        {p.repliesCount > 0 && (
                          <span className="ms-2 rounded-full bg-brand/10 px-2 py-2 text-xs font-semibold tabular-nums text-brand">
                            {p.repliesCount} رد
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge tone={status === "approved" ? "success" : status === "rejected" ? "danger" : "gold"}>
                          {status === "approved" ? "معتمد" : status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                        </Badge>
                        <Badge tone="brand">{p.courseTitle ?? "منتدى عام"}</Badge>
                        <span className="tabular-nums text-muted" dir="ltr">{formatDate(p.createdAt)}</span>
                      </div>
                    </div>
                    <p className="rounded-[12px] bg-surface2 p-4 text-sm leading-relaxed text-ink">{p.body}</p>

                    <div className="flex flex-wrap items-center gap-2">
                      {status !== "approved" && (
                        <Button onClick={() => setPostStatus(p, "approved")} variant="primary" size="sm" disabled={pendingIds.has(key)}>
                          <CheckCheck size={13} /> اعتماد
                        </Button>
                      )}
                      {status !== "rejected" && (
                        <Button onClick={() => setPostStatus(p, "rejected")} variant="outline" size="sm" disabled={pendingIds.has(key)}>
                          <Ban size={13} /> رفض
                        </Button>
                      )}
                      <Button onClick={() => toggleReplies(p.id)} variant="ghost" size="sm">
                        <MessageSquare size={13} />
                        {replies ? "إخفاء الردود" : `الردود${p.repliesCount > 0 ? ` (${p.repliesCount})` : ""}`}
                      </Button>
                      <span className="tabular-nums text-xs text-muted">👍 {p.likesCount}</span>
                      <button
                        type="button"
                        onClick={() => requestDeletePost(p)}
                        disabled={pendingIds.has(key)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs transition-colors hover:border-danger/50 hover:text-danger"
                      >
                        <Trash2 size={12} /> حذف
                      </button>
                    </div>

                    {/* Assistant replies thread */}
                    {replies && (
                      <div className="space-y-2 rounded-[12px] border border-line bg-surface2/30 p-4">
                        {replies.loading ? (
                          <p className="flex items-center justify-center gap-2 py-4 text-xs text-muted">
                            <Loader2 size={14} className="animate-spin" /> جارٍ تحميل الردود...
                          </p>
                        ) : replies.rows.length === 0 ? (
                          <p className="py-2 text-center text-[18px] text-muted">لا توجد ردود بعد — كن أول من يجيب على الطالب.</p>
                        ) : (
                          replies.rows.map((r) => (
                            <div key={r.id} className="space-y-1.5 rounded-[12px] border border-line bg-surface p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-2 font-semibold text-brand">
                                  <ShieldCheck size={12} /> {r.authorName}
                                  <span className="text-muted">· مشرف</span>
                                </span>
                                <span className="tabular-nums text-muted" dir="ltr">{formatDate(r.createdAt)}</span>
                              </div>
                              {r.body && <p className="text-xs leading-relaxed text-ink">{r.body}</p>}
                              {r.mediaKey && r.mediaKind === "image" && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={`/api/v1/community/replies/${r.id}/media`}
                                  alt="مرفق الحل"
                                  className="max-h-64 rounded-[12px] border border-line object-contain"
                                />
                              )}
                              {r.mediaKey && r.mediaKind === "video" && (
                                <video controls src={`/api/v1/community/replies/${r.id}/media`} className="max-h-64 w-full rounded-[12px] border border-line" />
                              )}
                              {r.mediaKey && (r.mediaKind === "file" || r.mediaKind === "none") && (
                                <a
                                  href={`/api/v1/community/replies/${r.id}/media`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline"
                                >
                                  <Paperclip size={12} /> فتح المرفق
                                </a>
                              )}
                            </div>
                          ))
                        )}

                        {/* Reply composer */}
                        <div className="space-y-2 rounded-[12px] border border-dashed border-line bg-surface p-4">
                          <Textarea
                            rows={2}
                            value={draft.body}
                            onChange={(e) => updateReplyDraft(p.id, { body: e.target.value })}
                            placeholder="اكتب حل السؤال أو شرحاً للطالب..."
                            aria-label={`الرد على منشور ${p.authorName}`}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <Select
                              value={draft.mediaKind}
                              onChange={(e) => updateReplyDraft(p.id, { mediaKind: e.target.value, file: null })}
                              aria-label="نوع المرفق"
                              className="h-8 w-36 text-xs"
                            >
                              <option value="none">بدون مرفق</option>
                              <option value="image">صورة حل</option>
                              <option value="video">فيديو حل</option>
                              <option value="file">ملف (PDF...)</option>
                            </Select>
                            {draft.mediaKind !== "none" && (
                              <>
                                <FileField
                                  label="اختر مرفق"
                                  fileName={draft.file?.name}
                                  accept={draft.mediaKind === "image" ? "image/*" : draft.mediaKind === "video" ? "video/mp4,video/webm,video/quicktime" : ".pdf,.doc,.docx,.zip"}
                                  onChange={(e) => updateReplyDraft(p.id, { file: e.target.files?.[0] ?? null })}
                                  aria-label="اختيار ملف المرفق"
                                  className="max-w-64"
                                />
                              </>
                            )}
                            <Button
                              onClick={() => submitReply(p)}
                              disabled={replyBusy[p.id]}
                              variant="primary"
                              size="sm"
                              className="ms-auto"
                            >
                              {replyBusy[p.id] ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                              نشر الرد
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ═══ ADVANCED SEARCH & FILTERS ═══ */}
      {activeCategory === "advanced_search" && activeSubFeature === "users_advanced" && (
        <div className="space-y-4">
          <Card className="space-y-4 p-6">
            <SectionHeader
              icon={UserPlus}
              title="البحث المتقدم في المستخدمين والطلاب"
              count={filteredAdvancedUsers.length}
              hint="ابحث بالاسم أو البريد أو رقم الموبايل، وصفّي النتائج بالرتبة والحالة والاشتراك في كورس محدد وتاريخ التسجيل"
            />
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="بحث فوري">
                <div className="relative">
                  <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    value={advQuery}
                    onChange={(e) => setAdvQuery(e.target.value)}
                    placeholder="اسم / بريد / موبايل..."
                    className="h-10 border-line bg-surface2 pr-9 text-xs"
                    aria-label="بحث في المستخدمين"
                  />
                </div>
              </Field>
              <Field label="الاشتراك في كورس">
                <Select value={advCourse} onChange={(e) => setAdvCourse(e.target.value)} className="h-10 text-xs">
                  <option value="all">كل الكورسات (أو بدون)</option>
                  {localCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="من تاريخ">
                  <input
                    type="date"
                    value={advFrom}
                    onChange={(e) => setAdvFrom(e.target.value)}
                    aria-label="التسجيل من تاريخ"
                    className="h-10 cursor-pointer rounded-[12px] border border-line bg-surface px-2 text-xs tabular-nums text-ink outline-none focus:border-brand"
                  />
                </Field>
                <Field label="إلى تاريخ">
                  <input
                    type="date"
                    value={advTo}
                    onChange={(e) => setAdvTo(e.target.value)}
                    aria-label="التسجيل إلى تاريخ"
                    className="h-10 cursor-pointer rounded-[12px] border border-line bg-surface px-2 text-xs tabular-nums text-ink outline-none focus:border-brand"
                  />
                </Field>
              </div>
            </div>
            <FilterChips
              label="تصفية بالرتبة"
              value={advRole}
              onChange={setAdvRole}
              options={[
                { value: "all", label: "كل الرتب" },
                { value: "student", label: "طلاب", count: localUsers.filter((u) => u.role === "student").length },
                { value: "parent", label: "أولياء أمور", count: localUsers.filter((u) => u.role === "parent").length },
                { value: "center", label: "سناتر", count: localUsers.filter((u) => u.role === "center").length },
                { value: "teacher", label: "مدرّسون", count: localUsers.filter((u) => u.role === "teacher").length },
                { value: "admin", label: "مشرفون", count: localUsers.filter((u) => u.role === "admin").length },
              ]}
            />
            <FilterChips
              label="تصفية بالحالة"
              value={advStatus}
              onChange={setAdvStatus}
              options={[
                { value: "all", label: "الكل" },
                { value: "active", label: "نشط", count: localUsers.filter((u) => u.isActive).length },
                { value: "frozen", label: "مجمّد", count: localUsers.filter((u) => !u.isActive).length },
              ]}
            />
            {(advQuery || advCourse !== "all" || advRole !== "all" || advStatus !== "all" || advFrom || advTo) && (
              <button
                type="button"
                onClick={() => {
                  setAdvQuery("");
                  setAdvCourse("all");
                  setAdvRole("all");
                  setAdvStatus("all");
                  setAdvFrom("");
                  setAdvTo("");
                }}
                className="cursor-pointer text-xs font-bold text-brand hover:underline"
              >
                مسح كل عوامل التصفية ✕
              </button>
            )}
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-ink">
                النتائج: <span className="tabular-nums text-brand">{filteredAdvancedUsers.length}</span> مستخدم
              </p>
              {canManageUsers && filteredAdvancedUsers.length > 0 && (
                <Button
                  onClick={() =>
                    downloadCSV(
                      "advanced_users_search",
                      filteredAdvancedUsers,
                      [
                        { key: "name", label: "الاسم" },
                        { key: "email", label: "البريد الإلكتروني" },
                        { key: "phone", label: "الموبايل" },
                        { key: "roleLabel", label: "الرتبة" },
                        { key: "status", label: "الحالة" },
                        { key: "courses", label: "الكورسات المشترك بها" },
                        { key: "balance", label: "رصيد المحفظة" },
                        { key: "createdAt", label: "تاريخ التسجيل" },
                      ]
                    )
                  }
                  variant="outline"
                  size="sm"
                  className="text-xs"
                >
                  <Download size={14} className="text-muted" /> تصدير CSV
                </Button>
              )}
            </div>
            <AdminTable
              loading={isRefreshing}
              columns={advancedUserColumns}
              rows={filteredAdvancedUsers}
              emptyTitle="لا توجد نتائج مطابقة"
              emptyHint="جرّب تعديل كلمة البحث أو إزالة بعض الفلاتر."
            />
          </Card>
        </div>
      )}

      {/* ═══ MODAL: COURSE CONTENT MANAGER (videos & lessons) ═══ */}
      {contentCourseId && (
        (() => {
          const course = localCourses.find((c) => c.id === contentCourseId);
          if (!course) return null;
          const courseLessons = localLessons
            .filter((l) => l.courseId === contentCourseId)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          return (
            <div
              className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setContentCourseId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setContentCourseId(null);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="content-manager-title"
                className="flex max-h-[88vh] w-full max-w-3xl animate-in fade-in zoom-in-95 flex-col overflow-hidden rounded-[16px] border border-line bg-surface shadow-lift"
              >
                {/* dialog header */}
                <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-6 py-4">
                  <div className="min-w-0">
                    <h3 id="content-manager-title" className="truncate type-card-heading">
                      {course.title}
                    </h3>
                    <p className="text-xs text-muted">
                      لوحة التخصيص الكاملة · {courseLessons.length} درس ·{" "}
                      {videos.filter((v) => courseLessons.some((l) => l.id === v.lessonId)).length} فيديو
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setContentCourseId(null)}
                    aria-label="إغلاق لوحة التخصيص"
                    className="cursor-pointer rounded-[12px] p-3 text-muted transition-colors hover:bg-surface2 hover:text-ink"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* dialog body */}
                <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-6">
                  {/* Tabs: Lessons | Videos | Files */}
                  <div className="flex items-center gap-2 border-b border-line pb-3">
                    <span className="inline-flex items-center gap-2 rounded-[12px] bg-surface2 px-4 py-2 text-xs font-bold text-ink">
                      <Layers size={12} /> الدروس ({courseLessons.length})
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-[12px] bg-surface2 px-4 py-2 text-xs font-bold text-ink">
                      <Film size={12} /> الفيديوهات ({videos.filter((v) => courseLessons.some((l) => l.id === v.lessonId)).length})
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-[12px] bg-surface2 px-4 py-2 text-xs font-bold text-ink">
                      <FileText size={12} /> الملازم ({localCourseFiles.filter((f) => f.courseId === contentCourseId).length})
                    </span>
                    <div className="ms-auto flex items-center gap-2">
                      <Button onClick={() => setAddLessonOpen((v) => !v)} variant="primary" size="sm">
                        <Plus size={13} /> إضافة درس
                      </Button>
                      <Button onClick={() => setAddFileOpen((v) => !v)} variant="outline" size="sm">
                        <Upload size={13} /> رفع ملزم
                      </Button>
                    </div>
                  </div>

                  {/* Add lesson form */}
                  {addLessonOpen && (
                    <form onSubmit={createNewLesson} className="space-y-2 rounded-[12px] border border-brand/40 bg-brand/5 p-4">
                      <Input
                        placeholder="عنوان الدرس"
                        value={nlTitle}
                        onChange={(e) => setNlTitle(e.target.value)}
                        autoFocus
                        className="h-9 text-sm"
                      />
                      <Input
                        placeholder="وصف اختياري"
                        value={nlDescription}
                        onChange={(e) => setNlDescription(e.target.value)}
                        className="h-9 text-xs"
                      />
                      <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <input
                          type="checkbox"
                          checked={nlFree}
                          onChange={(e) => setNlFree(e.target.checked)}
                          className="rounded-[12px] accent-[var(--brand)]"
                        />
                        معاينة مجانية (متاح بدون اشتراك)
                      </label>
                      <div className="flex justify-end gap-2">
                        <Button type="button" onClick={() => setAddLessonOpen(false)} variant="ghost" size="sm">إلغاء</Button>
                        <Button type="submit" disabled={nlBusy} variant="primary" size="sm">
                          {nlBusy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                          حفظ الدرس
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Add file form */}
                  {addFileOpen && (
                    <form onSubmit={uploadCourseFileAction} className="space-y-2 rounded-[12px] border border-brand/40 bg-brand/5 p-4">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          placeholder="عنوان الملف"
                          value={nfTitle}
                          onChange={(e) => setNfTitle(e.target.value)}
                          className="h-9 text-sm"
                        />
                        <Select value={nfKind} onChange={(e) => setNfKind(e.target.value as typeof nfKind)} className="h-9 text-xs">
                          <option value="book">كتاب/منهج</option>
                          <option value="worksheet">ورقة عمل</option>
                          <option value="exam_paper">ورقة امتحان</option>
                          <option value="attachment">مرفق عام</option>
                        </Select>
                      </div>
                      <FileField
                        label="اختر ملف"
                        fileName={nfFile?.name}
                        onChange={(e) => setNfFile(e.target.files?.[0] ?? null)}
                        aria-label="ملف الملزمة"
                      />
                      <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <input
                          type="checkbox"
                          checked={nfFree}
                          onChange={(e) => setNfFree(e.target.checked)}
                          className="rounded-[12px] accent-[var(--brand)]"
                        />
                        معاينة مجانية
                      </label>
                      {nfError && <p className="text-xs text-danger">{nfError}</p>}
                      <div className="flex justify-end gap-2">
                        <Button type="button" onClick={() => setAddFileOpen(false)} variant="ghost" size="sm">إلغاء</Button>
                        {/* Not disabled on a missing file: a dead button never
                            fires the form, so the reason was never shown. */}
                        <Button type="submit" disabled={nfBusy} variant="primary" size="sm">
                          {nfBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                          رفع الملف
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Files list (booklets, worksheets, etc.) */}
                  {(() => {
                    const courseFilesList = localCourseFiles.filter((f) => f.courseId === contentCourseId);
                    if (courseFilesList.length === 0) return null;
                    return (
                      <details className="rounded-[12px] border border-line bg-surface2/30 p-4" open>
                        <summary className="cursor-pointer text-xs font-bold text-ink">
                          الملفات والملازم ({courseFilesList.length})
                        </summary>
                        <ul className="mt-2 space-y-1.5">
                          {courseFilesList.map((f) => (
                            <li key={f.id} className="flex items-center justify-between gap-2 rounded-[12px] border border-line bg-surface px-4 py-2 text-xs">
                              <div className="flex min-w-0 items-center gap-2">
                                <FileText size={12} className="text-muted" />
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-ink">{f.title}</p>
                                  <p className="text-muted">
                                    {f.kind === "book" ? "كتاب" : f.kind === "worksheet" ? "ورقة عمل" : f.kind === "exam_paper" ? "امتحان" : "مرفق"} ·{" "}
                                    {(f.sizeBytes / 1024 / 1024).toFixed(1)} MB
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {f.isFreePreview && <Badge tone="success">مجاني</Badge>}
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`حذف الملف "${f.title}"؟`)) void deleteCourseFile(f.id);
                                  }}
                                  aria-label={`حذف ${f.title}`}
                                  className="cursor-pointer rounded-[12px] p-2 text-muted transition-colors hover:text-danger"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })()}

                  {/* Lessons & videos with drag-and-drop */}
                  {courseLessons.length === 0 ? (
                    <div className="grid place-items-center gap-2 py-10 text-center">
                      <Layers size={22} className="text-muted" />
                      <p className="text-sm font-bold">لا توجد دروس بعد</p>
                      <p className="max-w-sm text-xs leading-relaxed text-muted">
                        ابدأ بإضافة أول درس للكورس، ثم أضف الفيديوهات والملازم من نفس اللوحة.
                      </p>
                    </div>
                  ) : (
                    <DraggableList
                      items={courseLessons}
                      onReorder={(newOrder) => {
                        const ids = newOrder.map((l) => l.id);
                        const previous = localLessons;
                        setLocalLessons((prev) =>
                          prev.map((l) => {
                            const idx = ids.indexOf(l.id);
                            return idx >= 0 ? { ...l, sortOrder: idx + 1 } : l;
                          })
                        );
                        void persistReorder("lessons", ids).then((saved) => {
                          if (!saved) setLocalLessons(previous);
                        });
                      }}
                      className="space-y-4"
                      renderItem={(lesson, handleProps) => {
                        const lessonVideos = videos.filter((v) => v.lessonId === lesson.id);
                        const isRenaming = renameTarget?.kind === "lesson" && renameTarget.id === lesson.id;
                        return (
                          <section className="rounded-[12px] border border-line bg-surface2/30 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <button type="button" {...handleProps} title="اسحب لإعادة الترتيب" aria-label="اسحب">
                                <GripVertical size={14} />
                              </button>
                              {isRenaming ? (
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <Input
                                    value={renameTarget.title}
                                    onChange={(e) => updateRename({ title: e.target.value })}
                                    onKeyDown={(e) => { if (e.key === "Enter") saveRename(); if (e.key === "Escape") setRenameTarget(null); }}
                                    autoFocus
                                    className="h-8 flex-1 text-xs"
                                  />
                                  <Button onClick={saveRename} disabled={renameBusy} variant="primary" size="sm" className="h-7 px-2 text-xs">حفظ</Button>
                                  <Button onClick={() => setRenameTarget(null)} variant="ghost" size="sm" className="h-7 px-2 text-xs"><X size={11} /></Button>
                                </div>
                              ) : (
                                <p className="min-w-0 flex-1 truncate text-xs font-bold text-ink">{lesson.title}</p>
                              )}
                              {lesson.isFreePreview && <Badge tone="success">مجاني</Badge>}
                              <span className="rounded-[12px] bg-surface px-2 py-2 text-xs font-semibold tabular-nums text-muted">
                                {lessonVideos.length} فيديو
                              </span>
                              <button
                                type="button"
                                onClick={() => setRenameTarget({ kind: "lesson", id: lesson.id, title: lesson.title })}
                                aria-label={`تعديل ${lesson.title}`}
                                className="cursor-pointer rounded-[12px] p-2 text-muted transition-colors hover:bg-surface hover:text-brand"
                              >
                                <Pencil size={11} />
                              </button>
                            </div>

                            {/* Videos (draggable) */}
                            <div className="mt-2 space-y-1.5 ms-5 border-s-2 border-line ps-3">
                              {lessonVideos.length === 0 && addVideoForLesson !== lesson.id && (
                                <p className="text-xs text-muted">لا توجد فيديوهات.</p>
                              )}
                              <DraggableList
                                items={lessonVideos}
                                onReorder={(newOrder) => {
                                  const ids = newOrder.map((v) => v.id);
                                  void persistReorder("videos", ids).then((saved) => {
                                    if (saved) router.refresh();
                                  });
                                }}
                                renderItem={(v, vHandle) => {
                                  const draft = maxViewsDraft[v.id] ?? (v.maxViews != null ? String(v.maxViews) : "");
                                  const isV = renameTarget?.kind === "video" && renameTarget.id === v.id;
                                  return (
                                    <div key={v.id} className={cn("rounded-[12px] border border-line bg-surface px-2 py-2", pendingIds.has(`video-${v.id}`) && "opacity-50")}>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button type="button" {...vHandle} title="اسحب" aria-label="اسحب الفيديو">
                                          <GripVertical size={12} />
                                        </button>
                                        {isV ? (
                                          <div className="flex flex-1 flex-col gap-2">
                                            <Input
                                              value={renameTarget.title}
                                              onChange={(e) => updateRename({ title: e.target.value })}
                                              className="h-7 text-xs"
                                            />
                                            <div className="flex items-center gap-2" dir="ltr">
                                              <Input
                                                value={renameTarget.youtubeId}
                                                onChange={(e) => updateRename({ youtubeId: e.target.value })}
                                                placeholder="YouTube ID"
                                                className="h-7 flex-1 font-mono text-xs"
                                              />
                                              <Button onClick={saveRename} disabled={renameBusy} variant="primary" size="sm" className="h-6 px-2 text-xs">حفظ</Button>
                                              <Button onClick={() => setRenameTarget(null)} variant="ghost" size="sm" className="h-6 px-2 text-xs"><X size={10} /></Button>
                                            </div>
                                          </div>
                                        ) : (
                                          <>
                                            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">{v.title}</p>
                                            <p className="font-mono text-xs text-muted" dir="ltr">{v.youtubeVideoId}</p>
                                            <Input
                                              type="number"
                                              min="1"
                                              dir="ltr"
                                              value={draft}
                                              onChange={(e) => setMaxViewsDraft((prev) => ({ ...prev, [v.id]: e.target.value }))}
                                              placeholder="∞"
                                              aria-label="حد مشاهدات"
                                              className="h-6 w-14 text-center text-xs"
                                            />
                                            <Button onClick={() => saveMaxViews(v)} variant="outline" size="sm" className="h-6 px-2 text-xs">حفظ</Button>
                                            <button
                                              type="button"
                                              onClick={() => setRenameTarget({ kind: "video", id: v.id, title: v.title, youtubeId: v.youtubeVideoId })}
                                              aria-label="تعديل"
                                              className="cursor-pointer rounded-[12px] p-2 text-muted hover:text-brand"
                                            >
                                              <Pencil size={10} />
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  );
                                }}
                              />

                              {/* Add video form (inline) */}
                              {addVideoForLesson === lesson.id ? (
                                <form onSubmit={createNewVideo} className="rounded-[12px] border border-brand/30 bg-brand/5 p-2 space-y-1.5">
                                  <Input
                                    placeholder="عنوان الفيديو"
                                    value={nvTitle}
                                    onChange={(e) => setNvTitle(e.target.value)}
                                    autoFocus
                                    className="h-7 text-xs"
                                  />
                                  <div className="flex items-center gap-2" dir="ltr">
                                    <Input
                                      value={nvYoutubeId}
                                      onChange={(e) => setNvYoutubeId(e.target.value)}
                                      placeholder="YouTube ID"
                                      className="h-7 flex-1 font-mono text-xs"
                                    />
                                    <Input
                                      type="number"
                                      dir="ltr"
                                      min="0"
                                      value={nvDuration}
                                      onChange={(e) => setNvDuration(e.target.value)}
                                      placeholder="دقيقة"
                                      className="h-7 w-16 text-center text-xs"
                                    />
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <Button type="button" onClick={() => setAddVideoForLesson(null)} variant="ghost" size="sm" className="h-6 px-2 text-xs">إلغاء</Button>
                                    <Button type="submit" disabled={nvBusy} variant="primary" size="sm" className="h-6 px-2 text-xs">
                                      {nvBusy ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />}
                                      إضافة
                                    </Button>
                                  </div>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setAddVideoForLesson(lesson.id); setNvTitle(""); setNvYoutubeId(""); }}
                                  className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-line py-2 text-xs font-bold text-muted transition-colors hover:border-brand hover:text-brand"
                                >
                                  <Plus size={11} /> إضافة فيديو للدرس
                                </button>
                              )}
                            </div>
                          </section>
                        );
                      }}
                    />
                  )}
                </div>

                {/* dialog footer */}
                <div className="flex shrink-0 items-center justify-between border-t border-line px-6 py-4">
                  <p className="text-xs leading-relaxed text-muted">
                    الترتيب هنا هو نفسه ترتيب المشاهدة عند الطالب — والتسلسل الإجباري يتبعه أيضاً.
                  </p>
                  <Button onClick={() => setContentCourseId(null)} variant="primary" size="sm">
                    تم
                  </Button>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* ═══ MODAL: COURSE COVER EDITOR ═══ */}
      {coverModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCoverModal(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setCoverModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cover-modal-title"
            className="flex max-h-[88vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-[16px] border border-line bg-surface p-6 shadow-lift animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id="cover-modal-title" className="flex items-center gap-2 type-card-heading">
                <ImagePlus size={18} className="text-muted" /> صورة غلاف الكورس
              </h3>
              <button
                type="button"
                onClick={() => setCoverModal(null)}
                aria-label="إغلاق"
                className="cursor-pointer rounded-[12px] p-2 text-muted transition-colors hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs font-bold text-ink">{coverModal.course.title}</p>
            <Field label="رابط الصورة" hint="الصق رابط صورة مباشر (JPG/PNG/WebP) — اتركه فارغاً للغلاف التلقائي حسب المادة">
              <Input
                dir="ltr"
                value={coverModal.url}
                onChange={(e) => setCoverModal({ ...coverModal, url: e.target.value })}
                placeholder="https://i.ytimg.com/vi/.../maxresdefault.jpg"
              />
            </Field>
            <div className="grid h-36 place-items-center overflow-hidden rounded-[12px] border border-line bg-surface2">
              {coverModal.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverModal.url} alt="معاينة الغلاف" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-muted">معاينة الغلاف التلقائي</span>
              )}
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSaveCover} disabled={coverBusy} variant="primary" className="flex-1">
                {coverBusy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                حفظ الغلاف
              </Button>
              <Button onClick={() => setCoverModal(null)} variant="ghost">إلغاء</Button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MODAL: WALLET ADJUSTMENT ═══ */}
      {walletModalUser && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setWalletModalUser(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setWalletModalUser(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
            className="flex max-h-[88vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-[16px] border border-line bg-surface p-6 shadow-lift animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id="wallet-modal-title" className="flex items-center gap-2 type-card-heading">
                <Wallet size={18} className="text-muted" /> تعديل رصيد محفظة الطالب
              </h3>
              <button
                type="button"
                onClick={() => { setWalletModalUser(null); setWalletError(null); }}
                aria-label="إغلاق"
                className="cursor-pointer rounded-[12px] p-2 text-muted transition-colors hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1 rounded-[12px] bg-surface2 p-4 text-xs">
              <p>
                <strong>اسم الطالب:</strong> {walletModalUser.name}
              </p>
              <p>
                <strong>الرصيد الحالي:</strong>{" "}
                <span className="font-semibold tabular-nums text-brand">{formatEGP(walletModalUser.balanceCents)}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {["50", "100", "200", "-50"].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setWalletAdjustAmount(amt)}
                  className={cn(
                    "cursor-pointer rounded-[12px] border px-4 py-2 text-xs font-semibold tabular-nums transition-colors",
                    walletAdjustAmount === amt
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-line bg-surface text-muted hover:text-ink"
                  )}
                >
                  {Number(amt) > 0 ? `+${amt}` : amt} ج.م
                </button>
              ))}
            </div>
            <form onSubmit={handleAdjustWallet} className="space-y-4">
              <Field label="المبلغ المراد إضافته أو خصمه (ج.م) — استخدم السالب للخصم">
                <Input
                  required
                  type="number"
                  dir="ltr"
                  aria-label="المبلغ"
                  value={walletAdjustAmount}
                  onChange={(e) => setWalletAdjustAmount(e.target.value)}
                  placeholder="50 أو -50"
                />
              </Field>
              <Field label="سبب التعديل">
                {/* no `required`: the browser answers a missing value with
                    "Please fill out this field" in English, inside an Arabic
                    screen. The check below says it in Arabic. */}
                <Input value={walletAdjustReason} onChange={(e) => setWalletAdjustReason(e.target.value)} placeholder="مكافأة أو شحن يدوي بالسنتر" />
              </Field>
              {walletError ? (
                <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-2 text-xs font-bold text-danger">
                  {walletError}
                </p>
              ) : null}
              <div className="flex items-center gap-2 pt-2">
                <Button type="submit" disabled={busy} variant="primary" className="flex-1">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  حفظ وتعديل الرصيد
                </Button>
                <Button type="button" onClick={() => setWalletModalUser(null)} variant="ghost" className="flex-initial">
                  إلغاء
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ MODAL: PRINTABLE CENTER VOUCHER CARDS ═══ */}
      {printVouchersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-xs">
          <div className="my-8 flex max-h-[90vh] w-full max-w-4xl flex-col space-y-4 rounded-[16px] border border-line bg-surface p-6 shadow-lift">
            <div className="no-print flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="flex items-center gap-2 type-card-heading">
                  <Printer size={18} className="text-muted" /> بطاقات كروت السنتر الجاهزة للطباعة والقص
                </h3>
                <p className="text-xs text-muted">ستُطبع البطاقات فقط دون باقي عناصر الصفحة</p>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={printVouchers} variant="primary" size="sm" className="gap-2 text-xs">
                  <Printer size={14} /> طباعة البطاقات
                </Button>
                <button
                  type="button"
                  onClick={() => setPrintVouchersModal(null)}
                  aria-label="إغلاق"
                  className="cursor-pointer p-2 text-muted transition-colors hover:text-ink"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="print-area custom-scrollbar grid gap-4 overflow-y-auto p-2 sm:grid-cols-2 lg:grid-cols-3">
              {printVouchersModal.map((code, idx) => (
                <div
                  key={`${code}-${idx}`}
                  className="relative space-y-4 overflow-hidden rounded-[16px] border-2 border-dashed border-line bg-surface2/60 p-4"
                >
                  <div className="flex items-center justify-between border-b border-line/60 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-brand" />
                      <span className="text-xs font-semibold text-ink">دروس ماث Dros Math</span>
                    </div>
                    <span className="rounded-full bg-brand/10 px-2 py-2 text-xs font-semibold text-brand">
                      كارت تفعيل كورس
                    </span>
                  </div>

                  <div className="space-y-1 py-2 text-center">
                    <p className="text-xs text-muted">كود التفعيل والشحن</p>
                    <div className="select-all rounded-[12px] border border-line bg-surface px-2 py-2 font-mono text-[18px] font-bold tracking-wider text-brand">
                      {code}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-line/40 pt-1 text-xs text-muted">
                    <span>صالح لكورس واحد كامل</span>
                    <span>www.dros-math.com</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Global overlays ── */}
      {/* Login sessions review */}
      {activeCategory === "users" && activeSubFeature === "login_sessions" && <LoginSessionsSection />}

      {/* Community moderator stats */}
      {activeCategory === "communications" && activeSubFeature === "moderator_stats" && <ModeratorStatsSection />}

      {/* Cancel subscription */}
      {activeCategory === "billing_codes" && activeSubFeature === "cancel_subscription" && (
        <CancelSubscriptionSection subscriptions={localSubscriptions} />
      )}

      <StudentProfileModal
        student={profileUser}
        subscriptions={localSubscriptions}
        orders={orders}
        attempts={attempts}
        onClose={() => setProfileUser(null)}
        onAdjustWallet={(s) => {
          setProfileUser(null);
          setWalletModalUser(s);
        }}
      />
      <ConfirmDialog request={confirmReq} onDone={() => setConfirmReq(null)} />
      {/* ══ STUDY CENTERS ══════════════════════════════════════════════ */}
      {activeCategory === "centers" && activeSubFeature === "centers_manage" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={Building2} title="السناتر" count={localCenters.length} hint="أضف السناتر التي تبيع كروت الكورسات، وتابع طلابها ومجموعاتها" />
            <form onSubmit={saveCenter} className="grid gap-4 rounded-[16px] border border-line bg-surface2/50 p-4 sm:grid-cols-3">
              <Field label="اسم السنتر"><Input required value={centerForm.name} onChange={(e) => setCenterForm({ ...centerForm, name: e.target.value })} placeholder="مثال: سنتر النخبة" /></Field>
              <Field label="التليفون"><Input dir="ltr" value={centerForm.phone} onChange={(e) => setCenterForm({ ...centerForm, phone: e.target.value })} placeholder="01000000000" /></Field>
              <Field label="العنوان"><Input value={centerForm.address} onChange={(e) => setCenterForm({ ...centerForm, address: e.target.value })} placeholder="المعادي — القاهرة" /></Field>
              <Field label="المسؤول"><Input value={centerForm.managerName} onChange={(e) => setCenterForm({ ...centerForm, managerName: e.target.value })} placeholder="اسم مسؤول السنتر" /></Field>
              <Field label="نسبة الخصم %"><Input type="number" dir="ltr" min="0" max="100" value={centerForm.discountPercent} onChange={(e) => setCenterForm({ ...centerForm, discountPercent: e.target.value })} /></Field>
              <Field label="ملاحظات"><Input value={centerForm.notes} onChange={(e) => setCenterForm({ ...centerForm, notes: e.target.value })} placeholder="اختياري" /></Field>
              <div className="flex items-end gap-2 sm:col-span-3">
                <Button type="submit" disabled={busy} variant="primary">{centerEditId ? "حفظ التعديل" : "إضافة السنتر"}</Button>
                {centerEditId ? <Button type="button" variant="outline" onClick={() => { setCenterEditId(null); setCenterForm(emptyCenterForm); }}>إلغاء</Button> : null}
              </div>
            </form>

            {localCenters.length === 0 ? (
              <p className="py-8 text-center text-[18px] text-muted">لا توجد سناتر بعد — أضف أول سنتر من النموذج أعلاه.</p>
            ) : (
              <div className="overflow-auto rounded-[16px] border border-line">
                <table className="w-full text-sm">
                  <thead><tr className="bg-surface2 text-xs font-bold text-ink-secondary">
                    <th className="p-4 text-start">السنتر</th><th className="p-4 text-start">التليفون</th><th className="p-4 text-start">العنوان</th>
                    <th className="p-4 text-start">المسؤول</th><th className="p-4 text-start">الطلاب</th><th className="p-4 text-start">المجموعات</th>
                    <th className="p-4 text-start">الحالة</th><th className="p-4 text-start">إجراءات</th>
                  </tr></thead>
                  <tbody className="divide-y divide-line">
                    {localCenters.map((c) => (
                      <tr key={c.id} className="hover:bg-surface2/40">
                        <td className="p-4 font-semibold text-ink">{c.name}</td>
                        <td className="p-4 tabular-nums" dir="ltr">{c.phone || "—"}</td>
                        <td className="p-4 text-muted">{c.address || "—"}</td>
                        <td className="p-4 text-muted">{c.managerName || "—"}</td>
                        <td className="p-4 tabular-nums">{c.studentsCount}</td>
                        <td className="p-4 tabular-nums">{c.groupsCount}</td>
                        <td className="p-4"><Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? "مفعل" : "معطل"}</Badge></td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" onClick={() => { setCenterEditId(c.id); setCenterForm({ name: c.name, phone: c.phone ?? "", address: c.address ?? "", managerName: c.managerName ?? "", discountPercent: String(c.discountPercent), notes: c.notes }); }}>تعديل</Button>
                            <Button size="sm" variant="outline" onClick={() => void toggleCenter(c)}>{c.isActive ? "تعطيل" : "تفعيل"}</Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setConfirmReq({
                                  title: `حذف سنتر «${c.name}»؟`,
                                  description:
                                    "السنتر ومجموعاته هيختفوا من الجداول. الحذف نهائي — لو فيه طلبة أو كروت شغالة، عطّله بدل ما تحذفه.",
                                  confirmLabel: "حذف السنتر",
                                  tone: "danger",
                                  onConfirm: () => removeCenter(c),
                                })
                              }
                            >
                              حذف
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeCategory === "centers" && activeSubFeature === "center_groups_manage" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={Layers} title="مجموعات السنتر" count={localCenterGroups.length} hint="كل سنتر بيقسم طلابه لمجموعات حسب الصف والمواعيد" />
            <form onSubmit={saveGroup} className="grid gap-4 rounded-[16px] border border-line bg-surface2/50 p-4 sm:grid-cols-3">
              <Field label="السنتر">
                <Select value={groupForm.centerId} onChange={(e) => setGroupForm({ ...groupForm, centerId: e.target.value })}>
                  <option value="">اختر السنتر</option>
                  {localCenters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="اسم المجموعة"><Input required value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} placeholder="مثال: ثالثة ثانوي — أ" /></Field>
              <Field label="الصف">
                <Select value={groupForm.gradeId} onChange={(e) => setGroupForm({ ...groupForm, gradeId: e.target.value })}>
                  <option value="">بدون</option>
                  {grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </Select>
              </Field>
              <Field label="المدرس"><Input value={groupForm.teacherName} onChange={(e) => setGroupForm({ ...groupForm, teacherName: e.target.value })} /></Field>
              <Field label="المواعيد"><Input value={groupForm.scheduleNote} onChange={(e) => setGroupForm({ ...groupForm, scheduleNote: e.target.value })} placeholder="السبت 4 عصرًا" /></Field>
              <Field label="السعة"><Input type="number" dir="ltr" min="0" value={groupForm.capacity} onChange={(e) => setGroupForm({ ...groupForm, capacity: e.target.value })} /></Field>
              <div className="flex items-end gap-2 sm:col-span-3">
                <Button type="submit" disabled={busy} variant="primary">{groupEditId ? "حفظ التعديل" : "إضافة المجموعة"}</Button>
                {groupEditId ? <Button type="button" variant="outline" onClick={() => { setGroupEditId(null); setGroupForm({ centerId: "", name: "", gradeId: "", teacherName: "", scheduleNote: "", capacity: "0" }); }}>إلغاء</Button> : null}
              </div>
            </form>

            {localCenterGroups.length === 0 ? (
              <p className="py-8 text-center text-[18px] text-muted">لا توجد مجموعات بعد.</p>
            ) : (
              <div className="overflow-auto rounded-[16px] border border-line">
                <table className="w-full text-sm">
                  <thead><tr className="bg-surface2 text-xs font-bold text-ink-secondary">
                    <th className="p-4 text-start">السنتر</th><th className="p-4 text-start">المجموعة</th><th className="p-4 text-start">الصف</th>
                    <th className="p-4 text-start">المدرس</th><th className="p-4 text-start">المواعيد</th><th className="p-4 text-start">المسجلين</th><th className="p-4 text-start">إجراءات</th>
                  </tr></thead>
                  <tbody className="divide-y divide-line">
                    {localCenterGroups.map((g) => (
                      <tr key={g.id} className="hover:bg-surface2/40">
                        <td className="p-4 text-muted">{g.centerName}</td>
                        <td className="p-4 font-semibold text-ink">{g.name}</td>
                        <td className="p-4 text-muted">{g.gradeName || "—"}</td>
                        <td className="p-4 text-muted">{g.teacherName || "—"}</td>
                        <td className="p-4 text-muted">{g.scheduleNote || "—"}</td>
                        <td className="p-4 tabular-nums">{g.studentsCount}{g.capacity ? ` / ${g.capacity}` : ""}</td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" onClick={() => { setGroupEditId(g.id); setGroupForm({ centerId: g.centerId, name: g.name, gradeId: g.gradeId ?? "", teacherName: g.teacherName ?? "", scheduleNote: g.scheduleNote ?? "", capacity: String(g.capacity) }); }}>تعديل</Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setConfirmReq({
                                  title: `حذف مجموعة «${g.name}»؟`,
                                  description:
                                    "طلبة المجموعة هيفضلوا في السنتر، بس المجموعة نفسها هتتشال. الحذف نهائي.",
                                  confirmLabel: "حذف المجموعة",
                                  tone: "danger",
                                  onConfirm: () => removeGroup(g),
                                })
                              }
                            >
                              حذف
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeCategory === "centers" && activeSubFeature === "center_users" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={Users} title="طلاب السناتر" count={localCenterStudents.length} hint="كل طالب مرتبط بسنتر ومجموعة وكارت، مع حالة اشتراكه" />
            <div className="grid gap-2 rounded-[16px] border border-line bg-surface2/50 p-4 sm:grid-cols-4">
              <Select value={centerFilters.centerId} onChange={(e) => setCenterFilters({ ...centerFilters, centerId: e.target.value })}>
                <option value="all">كل السناتر</option>
                {localCenters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Select value={centerFilters.groupId} onChange={(e) => setCenterFilters({ ...centerFilters, groupId: e.target.value })}>
                <option value="all">كل المجموعات</option>
                {localCenterGroups.filter((g) => centerFilters.centerId === "all" || g.centerId === centerFilters.centerId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
              <Select value={centerFilters.status} onChange={(e) => setCenterFilters({ ...centerFilters, status: e.target.value })}>
                <option value="all">كل الحالات</option>
                <option value="active">نشط</option>
                <option value="removed">مزال</option>
              </Select>
              <Input type="search" placeholder="بحث بالاسم أو التليفون أو الكود" value={centerFilters.q} onChange={(e) => setCenterFilters({ ...centerFilters, q: e.target.value })} />
            </div>
            {(() => {
              const q = centerFilters.q.trim();
              const rows = localCenterStudents.filter((r) =>
                (centerFilters.centerId === "all" || r.centerId === centerFilters.centerId) &&
                (centerFilters.groupId === "all" || r.groupId === centerFilters.groupId) &&
                (centerFilters.status === "all" || r.status === centerFilters.status) &&
                (!q || r.studentName.includes(q) || (r.studentPhone ?? "").includes(q) || (r.cardCode ?? "").toUpperCase().includes(q.toUpperCase()))
              );
              if (rows.length === 0) return <p className="py-8 text-center text-[18px] text-muted">لا يوجد طلاب مطابقون.</p>;
              return (
                <div className="overflow-auto rounded-[16px] border border-line">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-surface2 text-xs font-bold text-ink-secondary">
                      <th className="p-4 text-start">الطالب</th><th className="p-4 text-start">التليفون</th><th className="p-4 text-start">السنتر</th>
                      <th className="p-4 text-start">المجموعة</th><th className="p-4 text-start">الكود</th><th className="p-4 text-start">الكورس</th>
                      <th className="p-4 text-start">الاشتراك</th><th className="p-4 text-start">إجراءات</th>
                    </tr></thead>
                    <tbody className="divide-y divide-line">
                      {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-surface2/40">
                          <td className="p-4 font-semibold text-ink">{r.studentName}</td>
                          <td className="p-4 tabular-nums" dir="ltr">{r.studentPhone || "—"}</td>
                          <td className="p-4 text-muted">{r.centerName}</td>
                          <td className="p-4 text-muted">{r.groupName || "—"}</td>
                          <td className="p-4 font-mono text-xs" dir="ltr">
                            {r.cardCode || "—"}
                            {r.cardCenterId && r.cardCenterId !== r.centerId ? (
                              <span
                                className="ms-2 inline-flex items-center rounded-full bg-gold-soft px-2 py-2 align-middle font-sans text-xs font-bold text-gold-ink"
                                title={`الكارت من ${r.cardCenterName ?? "سنتر آخر"} — الطالب اتنقل`}
                              >
                                كارت سنتر آخر
                              </span>
                            ) : null}
                          </td>
                          <td className="p-4 text-muted">{r.courseTitle || "—"}</td>
                          <td className="p-4"><Badge tone={r.subscriptionStatus === "active" ? "success" : r.subscriptionStatus ? "muted" : "gold"}>{r.subscriptionStatus === "active" ? "نشط" : r.subscriptionStatus === "cancelled" ? "ملغي" : r.subscriptionStatus ?? "—"}</Badge></td>
                          <td className="p-4">
                            <Button size="sm" variant="outline" onClick={() => { setReplaceTarget({ id: r.id, name: r.studentName, code: r.cardCode }); setActiveCategory("centers"); setActiveSubFeature("center_replace_code"); }}>استبدال كود</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Card>
        </div>
      )}

      {activeCategory === "centers" && activeSubFeature === "center_add_student" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={UserPlus} title="اضافة طالب بكارت سنتر" hint="إنشاء حساب الطالب واستهلاك الكارت وفتح اشتراك الكورس في عملية واحدة" />
            <form onSubmit={submitCenterStudent} className="grid gap-4 sm:grid-cols-3">
              <Field label="السنتر">
                <Select required value={centerStudentForm.centerId} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, centerId: e.target.value, groupId: "" })}>
                  <option value="">اختر السنتر</option>
                  {localCenters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="المجموعة">
                <Select value={centerStudentForm.groupId} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, groupId: e.target.value })}>
                  <option value="">بدون مجموعة</option>
                  {localCenterGroups.filter((g) => g.centerId === centerStudentForm.centerId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </Select>
              </Field>
              <Field label="اسم الطالب"><Input required value={centerStudentForm.name} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, name: e.target.value })} /></Field>
              <Field label="التليفون"><Input required dir="ltr" value={centerStudentForm.phone} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, phone: e.target.value })} placeholder="01000000000" /></Field>
              <Field label="البريد الإلكتروني (اختياري)"><Input dir="ltr" type="email" value={centerStudentForm.email} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, email: e.target.value })} /></Field>
              <Field label="كلمة مرور مبدئية"><Input required dir="ltr" type="text" value={centerStudentForm.password} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, password: e.target.value })} placeholder="8 أحرف على الأقل" /></Field>
              <Field label="كود الكارت"><Input required dir="ltr" value={centerStudentForm.code} onChange={(e) => setCenterStudentForm({ ...centerStudentForm, code: e.target.value.toUpperCase() })} placeholder="CARD-XXXX" /></Field>
              <div className="flex items-end sm:col-span-3">
                <Button type="submit" disabled={busy} variant="primary">تسجيل الطالب واستهلاك الكارت</Button>
              </div>
            </form>
            <p className="text-xs text-muted">الكارت لازم يكون من نوع «كورس» ومفعل وغير مستخدم. بعد التسجيل الطالب بيقدر يدخل بحسابه، وبيتطلب منه يغير كلمة المرور.</p>
          </Card>
        </div>
      )}

      {activeCategory === "centers" && activeSubFeature === "center_replace_code" && (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <SectionHeader icon={KeyRound} title="استبدال كود السنتر" hint="بنلغي اشتراك الكارت القديم ونفتح الجديد في نفس العملية — الطالب مايفقدش وصوله" />
            <form onSubmit={submitReplaceCard} className="grid gap-4 sm:grid-cols-3">
              <Field label="الطالب">
                <Select required value={replaceTarget?.id ?? ""} onChange={(e) => { const r = localCenterStudents.find((x) => x.id === e.target.value); setReplaceTarget(r ? { id: r.id, name: r.studentName, code: r.cardCode } : null); }}>
                  <option value="">اختر الطالب</option>
                  {localCenterStudents.map((r) => <option key={r.id} value={r.id}>{r.studentName} — {r.centerName}</option>)}
                </Select>
              </Field>
              <Field label="الكود الحالي">
                <Input readOnly dir="ltr" value={replaceTarget?.code ?? ""} placeholder="—" />
              </Field>
              <Field label="الكود الجديد">
                <Input required dir="ltr" value={replaceCode} onChange={(e) => setReplaceCode(e.target.value.toUpperCase())} placeholder="CARD-YYYY" />
              </Field>
              <div className="flex items-end sm:col-span-3">
                <Button type="submit" disabled={busy || !replaceTarget} variant="primary">استبدال الكارت</Button>
              </div>
            </form>
            {replaceTarget ? (
              <p className="rounded-[12px] border border-line bg-surface2/50 p-4 text-xs text-muted">
                هيتلغي اشتراك كارت <span className="font-mono" dir="ltr">{replaceTarget.code ?? "—"}</span> ويتفتح اشتراك الكارت الجديد، وتتسجل العملية في سجل التدقيق باسمك.
              </p>
            ) : null}
          </Card>
        </div>
      )}

      {activeCategory === "centers" && activeSubFeature === "center_subscribers_stats" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <KpiCard icon={Building2} label="السناتر" value={localCenterStats.length} />
            <KpiCard icon={Users} label="طلاب السناتر" value={localCenterStats.reduce((a, s) => a + s.students, 0)} iconTone="gold" />
            <KpiCard icon={CheckCircle2} label="اشتراكات نشطة" value={localCenterStats.reduce((a, s) => a + s.activeSubscriptions, 0)} iconTone="success" />
            <KpiCard icon={Banknote} label="الإيراد المحصّل" value={formatEGP(localCenterStats.reduce((a, s) => a + s.revenueCents, 0))} iconTone="brand" />
          </div>
          <Card className="space-y-4 p-6">
            <SectionHeader icon={BarChart3} title="احصائيات المشتركين" count={localCenterStats.length} hint="أعداد الطلاب والاشتراكات والإيراد لكل سنتر" />
            {localCenterStats.length === 0 ? (
              <p className="py-8 text-center text-[18px] text-muted">لا توجد بيانات بعد.</p>
            ) : (
              <div className="overflow-auto rounded-[16px] border border-line">
                <table className="w-full text-sm">
                  <thead><tr className="bg-surface2 text-xs font-bold text-ink-secondary">
                    <th className="p-4 text-start">السنتر</th><th className="p-4 text-start">المجموعات</th><th className="p-4 text-start">الطلاب</th>
                    <th className="p-4 text-start">اشتراكات نشطة</th><th className="p-4 text-start">اشتراكات ملغية</th><th className="p-4 text-start">الإيراد المحصّل</th>
                    <th className="p-4 text-start" title="سعر الكورس × عدد الكروت المستهلكة — رقم تقديري مش فلوس محصّلة">قيمة الكروت المستهلكة</th>
                  </tr></thead>
                  <tbody className="divide-y divide-line">
                    {localCenterStats.map((s2) => (
                      <tr key={s2.centerId} className="hover:bg-surface2/40">
                        <td className="p-4 font-semibold text-ink">{s2.centerName}</td>
                        <td className="p-4 tabular-nums">{s2.groups}</td>
                        <td className="p-4 tabular-nums">{s2.students}</td>
                        <td className="p-4 tabular-nums text-success">{s2.activeSubscriptions}</td>
                        <td className="p-4 tabular-nums text-danger">{s2.cancelledSubscriptions}</td>
                        <td className="p-4 tabular-nums font-semibold">{formatEGP(s2.revenueCents)}</td>
                        <td className="p-4 tabular-nums text-muted">
                          {formatEGP(s2.cardsValueCents)}
                          <span className="ms-1 text-xs text-muted">تقديري ({s2.cardsUsed} كارت)</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={paletteCommands} />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
    </TablePrefsProvider>
  );
}

/* ── Login sessions review (live session audit) ── */
/* Device + browser from the raw user-agent, so a session row says what it is.
   Deliberately coarse: the console needs "iPhone / Safari", not a parser. */
function describeDevice(ua: string | null | undefined) {
  const s = (ua ?? "").toLowerCase();
  if (!s) return { device: "جهاز غير معروف", icon: "🖥", kind: "unknown" as const };
  if (/ipad|tablet/.test(s)) return { device: "تابلت", icon: "▭", kind: "tablet" as const };
  if (/iphone|android.*mobile|windows phone/.test(s)) return { device: "موبايل", icon: "▯", kind: "phone" as const };
  if (/android/.test(s)) return { device: "تابلت أندرويد", icon: "▭", kind: "tablet" as const };
  if (/mac os|macintosh/.test(s)) return { device: "ماك", icon: "▭", kind: "desktop" as const };
  if (/windows/.test(s)) return { device: "ويندوز", icon: "▭", kind: "desktop" as const };
  if (/linux/.test(s)) return { device: "لينكس", icon: "▭", kind: "desktop" as const };
  return { device: "جهاز غير معروف", icon: "🖥", kind: "unknown" as const };
}

function describeBrowser(ua: string | null | undefined) {
  const s = ua ?? "";
  if (/Edg\//.test(s)) return "Edge";
  if (/OPR\/|Opera/.test(s)) return "Opera";
  if (/Chrome\//.test(s) && !/Chromium/.test(s)) return "Chrome";
  if (/Firefox\//.test(s)) return "Firefox";
  if (/Safari\//.test(s)) return "Safari";
  return "—";
}

/* "منذ ٣ ساعات" without a date library: one unit, the biggest that fits. */
function spanLabel(fromMs: number, toMs: number) {
  const m = Math.max(0, Math.round((toMs - fromMs) / 60000));
  if (m < 60) return `${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} ساعة`;
  return `${Math.round(h / 24)} يوم`;
}

const SESSIONS_PER_PAGE = 20;

function LoginSessionsSection() {
  const [rows, setRows] = useState<Array<{ id: string; userId: string; userName: string; userEmail: string; userRole: string; expiresAt: string; createdAt: string; userAgent?: string | null }>>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  useEffect(() => {
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    fetch("/api/v1/admin/sessions", { headers: { cookie: "dros_session=" + cookie } })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setRows(j.data.sessions || []); })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  const totalPages = Math.max(1, Math.ceil(rows.length / SESSIONS_PER_PAGE));
  const current = Math.min(page, totalPages);
  const pageRows = rows.slice((current - 1) * SESSIONS_PER_PAGE, current * SESSIONS_PER_PAGE);
  return (
    <Card className="space-y-4 p-4 sm:p-6">
      <SectionHeader
        icon={Clock}
        title="جلسات الدخول النشطة"
        count={rows.length}
        hint="مراجعة الأجهزة النشطة — يمكنك إلغاء جلسة مشبوهة"
        actions={
          totalPages > 1 ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={current === 1}
                aria-label="الصفحة السابقة"
                className="grid size-9 cursor-pointer place-items-center rounded-[12px] border border-line text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={15} />
              </button>
              <span className="tabular-nums">{current} / {totalPages}</span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={current === totalPages}
                aria-label="الصفحة التالية"
                className="grid size-9 cursor-pointer place-items-center rounded-[12px] border border-line text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
              </button>
            </div>
          ) : null
        }
      />
      {revokeError ? (
        <p role="status" className="rounded-[12px] border border-danger/30 bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{revokeError}</p>
      ) : null}
      {loaded && rows.length === 0 ? (
        <p className="py-8 text-center text-[18px] text-muted">لا توجد جلسات نشطة.</p>
      ) : (
        <div className="space-y-2">
          {pageRows.map((r) => {
            const dev = describeDevice(r.userAgent);
            const started = new Date(r.createdAt).getTime();
            const now = Date.now();
            return (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-[12px] border border-line bg-surface2/40 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{r.userName}</p>
                <p className="font-mono text-xs text-muted" dir="ltr">{r.userEmail} · {r.userRole}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-2 rounded-[12px] bg-surface px-2 py-2 font-semibold text-ink">
                    <span aria-hidden>{dev.icon}</span>{dev.device}
                  </span>
                  <span className="rounded-[12px] bg-surface px-2 py-2" dir="ltr">{describeBrowser(r.userAgent)}</span>
                  <span>·</span>
                  <span>بدأت منذ {spanLabel(started, now)}</span>
                  <span>·</span>
                  <span>متبقٍ {spanLabel(now, new Date(r.expiresAt).getTime())}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted">بدأت: {new Date(r.createdAt).toLocaleString("ar-EG")} · تنتهي: {new Date(r.expiresAt).toLocaleString("ar-EG")}</p>
              </div>
              <Button
                disabled={busy === r.id}
                onClick={async () => {
                  setBusy(r.id);
                  setRevokeError(null);
                  const res = await fetch(`/api/v1/admin/sessions/${r.id}`, { method: "DELETE", headers: { cookie: "dros_session=" + (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "") } });
                  setBusy(null);
                  /* The row leaves the list only when the server said it is gone:
                     a card that disappears on a failed DELETE is a lie. */
                  if (res.ok) setRows((prev) => prev.filter((x) => x.id !== r.id));
                  else setRevokeError("تعذّر إلغاء الجلسة — لم يتغيّر شيء على السيرفر. أعد المحاولة.");
                }}
                variant="outline"
                size="sm"
                className="text-danger"
              >
                {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                إلغاء الجلسة
              </Button>
            </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ── Community moderator stats ── */
function ModeratorStatsSection() {
  const [data, setData] = useState<{ totals: { replies: number; approvedPosts: number; pendingPosts: number; rejectedPosts: number }; top: Array<{ userId: string; userName: string; repliesCount: number; lastReplyAt: string }> } | null>(null);
  useEffect(() => {
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    fetch("/api/v1/admin/community/stats", { headers: { cookie: "dros_session=" + cookie } })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setData(j.data); })
      .catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-4">
        <KpiCard icon={MessagesSquare} label="منشورات معتمدة" value={data?.totals.approvedPosts ?? 0} hint="ظهرت للطلاب" />
        <KpiCard icon={HelpCircle} label="قيد المراجعة" value={data?.totals.pendingPosts ?? 0} hint="بانتظار المشرفين" />
        <KpiCard icon={MessageSquare} label="ردود المشرفين" value={data?.totals.replies ?? 0} hint="إجمالي الردود" />
        <KpiCard icon={Send} label="مرفوضة" value={data?.totals.rejectedPosts ?? 0} hint="لم تظهر" />
      </div>
      <Card className="space-y-4 p-6">
        <SectionHeader icon={ShieldCheck} title="أكثر المشرفين نشاطاً" count={data?.top.length ?? 0} hint="حسب عدد الردود على منشورات الطلاب" />
        {data && data.top.length > 0 ? (
          <ul className="space-y-2">
            {data.top.map((m) => (
              <li key={m.userId} className="flex items-center justify-between gap-2 rounded-[12px] border border-line bg-surface2/40 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{m.userName}</p>
                  <p className="text-xs text-muted">آخر رد: {new Date(m.lastReplyAt).toLocaleString("ar-EG")}</p>
                </div>
                <span className="rounded-[12px] bg-brand/10 px-2 py-2 text-xs font-bold text-brand">{m.repliesCount} رد</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-[18px] text-muted">لا توجد بيانات بعد.</p>
        )}
      </Card>
    </div>
  );
}

/* ── Cancel subscription (admin) ── */
function CancelSubscriptionSection({ subscriptions }: { subscriptions: SubscriptionRow[] }) {
  const router = useRouter();
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();
  const [subscriptionId, setSubscriptionId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  /* Only a live subscription can be cancelled — showing expired and
     already-cancelled rows here would just produce failed submits. */
  const cancellable = subscriptions.filter((s) => s.status === "active");
  const selected = subscriptions.find((s) => s.id === subscriptionId) ?? null;

  return (
    <Card className="mx-auto max-w-xl space-y-4 p-6">
      <SectionHeader icon={Banknote} title="إلغاء اشتراك طالب" hint="يستخدمه الأدمن لإلغاء اشتراك قائم لمستخدم بعينه، غالباً في حالات الإرجاع أو الاحتيال" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!subscriptionId || !selected) return;
          /* Money never moves on a single press: the admin sees who, which
             course and how much before anything is cancelled. */
          setConfirmReq({
            title: "تأكيد إلغاء الاشتراك؟",
            description: [
              `الطالب: ${selected.studentName} — الكورس: ${selected.courseTitle} — المبلغ المدفوع: ${formatEGP(selected.priceCents)}.`,
              selected.priceCents > 0
                ? "الإلغاء بيمنع الطالب من الكورس فورًا، والفواتير القديمة بتفضل زي ما هي."
                : "الإلغاء بيمنع الطالب من الكورس فورًا، والفواتير القديمة بتفضل زي ما هي. المبلغ المدفوع: 0 ج.م — مفيش مبلغ هيتأثر.",
              selected.priceCents > 0 ? "المبلغ المدفوع مش بيرجع للمحفظة." : "",
            ]
              .filter(Boolean)
              .join(" "),
            confirmLabel: selected.priceCents > 0 ? "تأكيد الإلغاء بدون استرداد" : "تأكيد الإلغاء",
            tone: "danger",
            onConfirm: async () => {
              setBusy(true);
              const res = await fetch(`/api/v1/admin/subscriptions/${subscriptionId}/cancel`, {
                method: "POST",
                headers: { cookie: "dros_session=" + (document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? ""), "content-type": "application/json" },
                body: JSON.stringify({ reason: reason || undefined }),
              });
              const json = await res.json().catch(() => null);
              setBusy(false);
              if (json?.ok) {
                setDone(subscriptionId);
                setSubscriptionId("");
                setReason("");
                pushToast("ok", `تم إلغاء اشتراك «${selected.studentName}» في «${selected.courseTitle}».`);
                router.refresh();
              } else {
                pushToast("err", json?.error?.message ?? "فشل الإلغاء");
              }
            },
          });
        }}
        className="space-y-4"
      >
        <Field label="اختر الاشتراك من السجل">
          <Select
            value={subscriptionId}
            onChange={(e) => setSubscriptionId(e.target.value)}
            aria-label="اختر الاشتراك المراد إلغاؤه"
          >
            <option value="">— اختر الطالب والكورس —</option>
            {cancellable.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studentName} — {s.courseTitle} (…{s.id.slice(-8)})
              </option>
            ))}
          </Select>
        </Field>

        {selected ? (
          <div className="space-y-1 rounded-[12px] border border-line bg-surface2/60 px-4 py-2 text-xs">
            <p className="font-semibold text-ink">{selected.studentName}</p>
            <p className="text-muted">
              {selected.courseTitle} · {formatEGP(selected.priceCents)} · {statusLabel(selected.status)}
            </p>
            <p className="font-mono text-muted" dir="ltr">…{selected.id.slice(-8)}</p>
          </div>
        ) : null}

        <Field label="أو الصق معرّف الاشتراك (UUID)">
          <Input dir="ltr" required value={subscriptionId} onChange={(e) => setSubscriptionId(e.target.value)} placeholder="معرّف من جدول الاشتراكات" className="font-mono" />
        </Field>
        <Field label="سبب الإلغاء (اختياري)">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: طلب استرداد، احتيال..." />
        </Field>
        {done && (
          <p className="rounded-[12px] border border-success/30 bg-success/10 px-4 py-2 text-xs font-bold text-success">تم إلغاء الاشتراك {done.slice(0, 8)}…</p>
        )}
        <Button type="submit" disabled={busy || !subscriptionId} variant="primary" className="w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Banknote size={16} />}
          إلغاء الاشتراك
        </Button>
      </form>
      <ConfirmDialog request={confirmReq} onDone={() => setConfirmReq(null)} />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </Card>
  );
}

/* ── Community group members manager (admin) ── */
function CgMembersManager() {
  const [groups, setGroups] = useState<{ id: string; name: string; scope: string }[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [members, setMembers] = useState<{ id: string; userId: string; name: string; email: string; role: string }[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    if (!cookie) return;
    fetch("/api/v1/admin/community-groups", { headers: { cookie: "dros_session=" + cookie } })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          const list = Array.isArray(j.data) ? j.data : (j.data?.groups ?? []);
          setGroups(list.map((g: any) => ({ id: g.id, name: g.name, scope: g.scope })));
          setSelected((prev) => prev || (list[0]?.id ?? ""));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMembers([]);
      return;
    }
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    fetch(`/api/v1/admin/community-groups/${selected}/members`, { headers: { cookie: "dros_session=" + cookie } })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setMembers(j.data?.members || []); })
      .catch(() => {});
  }, [selected]);

  async function add() {
    if (!selected || !email.trim()) return;
    setBusy(true);
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    const res = await fetch(`/api/v1/admin/users/lookup?email=${encodeURIComponent(email.trim())}`, { headers: { cookie: "dros_session=" + cookie } });
    const lookup = await res.json();
    if (!lookup?.ok) {
      setBusy(false);
      alert("لم يتم العثور على مستخدم بهذا الإيميل");
      return;
    }
    const addRes = await fetch(`/api/v1/admin/community-groups/${selected}/members`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "dros_session=" + cookie },
      body: JSON.stringify({ userId: lookup.data.userId }),
    });
    setBusy(false);
    if (addRes.ok) {
      setEmail("");
      const r = await fetch(`/api/v1/admin/community-groups/${selected}/members`, { headers: { cookie: "dros_session=" + cookie } });
      const j = await r.json();
      if (j.ok) setMembers(j.data?.members || []);
    } else {
      alert("فشل إضافة العضو");
    }
  }

  async function remove(userId: string) {
    if (!selected) return;
    if (!confirm("حذف هذا العضو من المجموعة؟")) return;
    const cookie = (typeof document !== "undefined" ? document.cookie.match(/dros_session=([^;]+)/)?.[1] ?? "" : "");
    await fetch(`/api/v1/admin/community-groups/${selected}/members?userId=${userId}`, {
      method: "DELETE",
      headers: { cookie: "dros_session=" + cookie },
    });
    const r = await fetch(`/api/v1/admin/community-groups/${selected}/members`, { headers: { cookie: "dros_session=" + cookie } });
    const j = await r.json();
    if (j.ok) setMembers(j.data?.members || []);
  }

  if (groups.length === 0) return null;

  return (
    <div className="rounded-[12px] border border-line bg-surface2/30 p-4">
      <p className="text-xs font-bold text-muted">إدارة أعضاء المجموعات (custom)</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Select value={selected} onChange={(e) => setSelected(e.target.value)} className="h-9 max-w-64 text-xs">
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name} ({g.scope})</option>
          ))}
        </Select>
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="إيميل العضو لإضافته"
          className="h-9 max-w-64 text-xs"
        />
        <Button onClick={add} disabled={busy || !email.trim()} variant="primary" size="sm">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          إضافة عضو
        </Button>
      </div>
      {members.length > 0 && (
        <ul className="mt-4 space-y-1">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 rounded-[12px] border border-line bg-surface px-4 py-2 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-ink">{m.name}</span>
                <span className="ms-2 text-muted" dir="ltr">{m.email}</span>
                <span className="ms-2 rounded-[12px] bg-surface2 px-2 py-2 text-xs font-bold text-muted">{m.role}</span>
              </div>
              <button type="button" onClick={() => remove(m.userId)} className="rounded-[12px] p-2 text-muted hover:text-danger">
                <Trash2 size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

