import {
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Database,
  FilePlus2,
  Film,
  ArrowRightLeft,
  Pencil,
  FolderTree,
  Gauge,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Lock,
  ClipboardCheck,
  ListPlus,
  ListVideo,
  Ticket,
  Trash2,
  MessageSquare,
  MessagesSquare,
  MonitorPlay,
  Notebook,
  PieChart,
  Receipt,
  Send,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserPlus,
  UserSearch,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/rbac";

/* ── Primary Functional Hubs (shared by console, sidebar, topbar & palette) ── */
export type CategoryId =
  | "overview"
  | "academic"
  | "exams"
  | "users"
  | "billing_codes"
  | "communications"
  | "advanced_search"
  | "centers";

export interface SubFeatureDef {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Screens reachable from a table action, not worth a sidebar entry. */
  hidden?: boolean;
}

export interface CategoryDef {
  id: CategoryId;
  label: string;
  description: string;
  icon: LucideIcon;
  subFeatures: SubFeatureDef[];
  /** Optional RBAC gate. A category is visible if `requires` is empty
   *  or the actor's role grants at least one of these permissions. */
  requires?: Permission[];
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: "overview",
    label: "الرئيسية",
    icon: Home,
    description: "الصفحة الرئيسية، آخر تحديثات المنصة، والاحصائيات",
    subFeatures: [
      { id: "home", label: "الصفحة الرئيسية", icon: Gauge },
      { id: "updates", label: "آخر تحديثات المنصة", icon: History },
      { id: "statistics", label: "الاحصائيات", icon: PieChart },
    ],
  },
  {
    id: "billing_codes",
    label: "الأكواد والمالية",
    icon: KeyRound,
    description: "توليد الأكواد، الدفع اليدوي، الاشتراكات، والفواتير",
    requires: ["admin:write"],
    subFeatures: [
      { id: "create_codes", label: "انشاء اكواد", icon: Sparkles },
      { id: "codes_table", label: "جدول الأكواد", icon: KeyRound },
      { id: "coupons_create", label: "انشاء كوبونات فردية", icon: Ticket },
      { id: "coupons_manage", label: "اضافة و تعديل الكوبونات", icon: Ticket },
      { id: "coupons_table", label: "جدول الكوبونات", icon: Ticket },
      { id: "manual_payment", label: "الدفع اليدوي", icon: Banknote },
      { id: "cancel_subscription", label: "الغاء الإشتراك", icon: Banknote },
      { id: "subscriptions_table", label: "جداول الإشتراكات", icon: CalendarClock },
      { id: "invoices_table", label: "جداول الفواتير", icon: Receipt },
      { id: "payment_requests", label: "طلبات شحن الرصيد", icon: Wallet },
      { id: "orders_table", label: "جدول الطلبات", icon: ShoppingCart },
    ],
  },
  {
    id: "academic",
    label: "المحتوى",
    icon: BookOpen,
    description: "الأقسام، الكورسات، الفيديوهات، والمذكرات",
    requires: ["admin:write"],
    subFeatures: [
      { id: "sections_manage", label: "اضافة وتعديل الأقسام", icon: Layers },
      { id: "stages_table", label: "جدول الاقسام", icon: ListVideo },
      { id: "courses_manage", label: "اضافة وتعديل الكورسات", icon: FilePlus2 },
      { id: "course_categories_manage", label: "اضافه وتعديل فئات الكورسات", icon: FolderTree },
      { id: "course_sections_manage", label: "اضافة و تعديل المجموعات", icon: Layers },
      { id: "course_sections_edit", label: "تعديل مجموعات الكورس", icon: Pencil },
      { id: "course_sections_move", label: "نقل مجموعات الكورس", icon: ArrowRightLeft },
      { id: "videos_manage", label: "اضافة وتعديل الفيديوهات", icon: MonitorPlay },
      { id: "videos_table", label: "جدول الفيديوهات", icon: Film },
      { id: "video_stats", label: "احصائيات الفيديوهات", icon: BarChart3 },
      { id: "booklets_manage", label: "اضافة وتعديل المذكرات", icon: Notebook },
      { id: "courses_table", label: "جدول الكورسات", icon: ListVideo },
    ],
  },
  {
    id: "exams",
    label: "الامتحانات والأسئلة",
    icon: GraduationCap,
    description: "الامتحانات، مجاميع الأسئلة، بنك الأسئلة، والنتائج",
    requires: ["admin:write"],
    subFeatures: [
      { id: "exams_manage", label: "اضافة وتعديل الامتحانات", icon: FilePlus2 },
      { id: "exam_groups_table", label: "اضافة وتعديل مجاميع الأسئلة", icon: Layers },
      { id: "exam_groups_list", label: "جدول مجموعات الاسئلة", icon: Layers },
      { id: "questions_manage", label: "اضافة وتعديل الأسئلة", icon: HelpCircle },
      { id: "bulk_questions_add", label: "اضافة اكثر من سؤال", icon: ListPlus },
      { id: "exams_table", label: "جدول الامتحانات", icon: ClipboardList },
      { id: "questions_table", label: "جدول الاسئلة", icon: Database },
      { id: "exam_stats", label: "احصائيات الامتحانات", icon: BarChart3 },
      { id: "exam_results_table", label: "جدول نتائج الامتحانات", icon: Trophy },
      { id: "assignment_results", label: "جدول نتائج الواجبات", icon: ClipboardCheck },
    ],
  },
  {
    id: "users",
    label: "المستخدمون",
    icon: Users,
    description: "تسجيلات الدخول، الطلاب، المسؤولون، واحصائيات المستخدمين",
    requires: ["admin:read"],
    subFeatures: [
      { id: "login_sessions", label: "مراجعة تسجيلات الدخول", icon: History },
      { id: "add_student", label: "اضافة طالب", icon: UserPlus },
      { id: "manage_admin", label: "اضافه وتعديل مسئول", icon: ShieldCheck },
      { id: "users_table", label: "جدول المستخدمين", icon: Users },
      { id: "user_profile", label: "ملف المستخدم", icon: UserRound },
      { id: "users_stats", label: "احصائيات المستخدمين", icon: BarChart3 },
    ],
  },
  {
    id: "communications",
    label: "المنتدى والرسائل",
    icon: MessageSquare,
    description: "رسائل SMS، مجموعات المنتدى، المواضيع، واحصائيات المشرفين",
    requires: ["admin:write"],
    subFeatures: [
      { id: "sms_messages", label: "رسائل SMS", icon: Send },
      { id: "community_groups", label: "اضافة و تعديل مجموعات المنتدى", icon: Users },
      { id: "community_groups_table", label: "جدول مجموعات المنتدى", icon: MessagesSquare },
      { id: "forum_admin_published", label: "مواضيع الأدمن المنشوره", icon: MessageSquare },
      { id: "forum_admin_deleted", label: "مواضيع اللي حذفها الأدمن", icon: Trash2 },
      { id: "forum_admin_approved", label: "مواضيع اللي قبلها الأدمن", icon: CheckCircle2 },
      { id: "forum_admin_comments", label: "تعليقات الأدمن المنشوره", icon: MessagesSquare },
      { id: "forum_post_notifications", label: "اشعارات مواضيع المنتدى", icon: Bell },
      { id: "forum_pending_topics", label: "مواضيع المنتدى الغير مقبوله - بالتواريخ", icon: MessagesSquare },
      { id: "moderator_stats", label: "احصائيات مشرفين المنتدى", icon: BarChart3 },
    ],
  },
  {
    id: "advanced_search",
    label: "البحث المتقدم",
    icon: SlidersHorizontal,
    description: "بحث دقيق في الطلاب والمشتركين حسب الكورس والحالة وتاريخ التسجيل",
    requires: ["admin:read"],
    subFeatures: [
      { id: "users_advanced", label: "بحث الطلاب المتقدم", icon: UserSearch },
      { id: "essay_review_daily_target", label: "مواعيد تصحيح المقالي", icon: CalendarClock },
      { id: "essay_review_by_date", label: "مراجعة الاسئلة المقالي - بالتواريخ", icon: ClipboardCheck },
      { id: "essay_review_admin_followup", label: "متابعة مراجعة المسؤولين المقالي", icon: ClipboardCheck },
      { id: "essay_questions_review", label: "مراجعة الاسئلة المقالي", icon: ClipboardCheck },
      { id: "prepaid_lessons", label: "تعديل المحاضرات مسبقة الدفع", icon: Lock },
      { id: "logout_review", label: "مراجعة تسجيلات الخروج", icon: LogOut },
    ],
  },
  {
    id: "centers",
    label: "السناتر",
    icon: Building2,
    description: "السناتر ومجموعاتها، طلاب السنتر، كروت السنتر، واحصائيات المشتركين",
    requires: ["admin:read"],
    subFeatures: [
      { id: "centers_manage", label: "اضافة و تعديل السناتر", icon: Building2 },
      { id: "center_groups_manage", label: "اضافة و تعديل مجموعات السنتر", icon: Layers },
      { id: "center_users", label: "جدول مستخدمين السنتر", icon: Users },
      { id: "center_add_student", label: "اضافة طالب بكرت سنتر", icon: UserPlus },
      { id: "center_replace_code", label: "استبدال كود السنتر", icon: KeyRound },
      { id: "center_subscribers_stats", label: "جدول احصائيات المشتركين", icon: BarChart3 },
    ],
  },
];


/**
 * The reference panel's sidebar, read off the owner's screenshot (2026-12-20):
 * 57 items in 19 groups, no accordion, a hairline between groups. The order is
 * the owner's, item for item; our extra screens sit at the end of the group
 * they belong to, never in the middle. Ids that the reference has and we do
 * not are listed in `MISSING_FROM_OURS` so the gap is visible instead of
 * being filled with something invented.
 */
export const REFERENCE_GROUPS: readonly (readonly string[])[] = [
  ["home"],
  ["updates", "statistics"],
  ["create_codes", "codes_table", "prepaid_lessons", "coupons_create"],
  ["login_sessions", "logout_review"],
  ["sms_messages"],
  ["community_groups"],
  ["forum_pending_topics"],
  ["moderator_stats", "sections_manage"],
  ["courses_manage", "course_categories_manage", "coupons_manage"],
  ["course_sections_manage", "course_sections_edit", "course_sections_move"],
  ["videos_manage", "booklets_manage"],
  ["exams_manage", "exam_groups_table", "questions_manage", "bulk_questions_add"],
  ["manual_payment", "cancel_subscription"],
  ["user_profile", "add_student"],
  ["manage_admin"],
  ["community_groups_table", "center_users"],
  ["center_add_student", "center_replace_code", "centers_manage", "center_groups_manage"],
  ["users_table", "users_stats", "center_subscribers_stats"],
  [
    "stages_table",
    "coupons_table",
    "courses_table",
    "videos_table",
    "exams_table",
    "exam_groups_list",
    "questions_table",
    "video_stats",
    "exam_stats",
    "exam_results_table",
    "assignment_results",
    "subscriptions_table",
    "invoices_table",
    "essay_review_daily_target",
    "essay_review_by_date",
    "essay_review_admin_followup",
    "essay_questions_review",
  ],
  /* Our own screens, in one group at the very end: the owner's 57 must stay
     consecutive, so nothing of ours sits between two reference items. */
  [
    "forum_admin_published",
    "forum_admin_deleted",
    "forum_admin_approved",
    "forum_admin_comments",
    "forum_post_notifications",
    "payment_requests",
    "orders_table",
    "users_advanced",
  ],
];

/** Reference screens we have no equivalent for yet. */
export const MISSING_FROM_OURS: readonly string[] = [
];

/** One sidebar group in render order, resolved to real sub-features. */
export function referenceSidebarGroups(): { key: string; items: SubFeatureDef[] }[] {
  return REFERENCE_GROUPS.map((ids, index) => ({
    key: `group-${index + 1}`,
    items: ids.flatMap((id) => {
      const hit = findSubFeature(id);
      return hit ? [hit.sub] : [];
    }),
  }));
}

export function findCategory(id: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

/** Returns the categories an actor is allowed to see based on RBAC.
 *  If the actor has no permissions (e.g. dev preview fallback) the
 *  full set is returned so the dev path keeps working. */
export function visibleCategories(
  actorPermissions: readonly string[] | undefined
): CategoryDef[] {
  if (!actorPermissions || actorPermissions.length === 0) return CATEGORIES;
  return CATEGORIES.filter((cat) => {
    if (!cat.requires || cat.requires.length === 0) return true;
    return cat.requires.some((p) => actorPermissions.includes(p));
  });
}

/** Locates a sub-feature anywhere in the tree, returning its owning category. */
export function findSubFeature(
  id: string
): { category: CategoryDef; sub: SubFeatureDef } | undefined {
  for (const category of CATEGORIES) {
    const sub = category.subFeatures.find((s) => s.id === id);
    if (sub) return { category, sub };
  }
  return undefined;
}

/** The reference panel's sidebar, in its own order and with its own wording.
 *  57 rows, one flat list, no section heads - the reference has none. Rows 54-57
 *  repeat two screens because the reference lists them twice; each row is kept
 *  so the order matches 1:1. */
export const REFERENCE_FLAT: readonly { id: string; label: string }[] = [
  { id: "home", label: "الصفحة الرئيسية" },
  { id: "updates", label: "آخر تحديثات المنصة" },
  { id: "statistics", label: "الاحصائيات" },
  { id: "create_codes", label: "انشاء اكواد" },
  { id: "codes_table", label: "جدول الأكواد" },
  { id: "prepaid_lessons", label: "تعديل المحاضرات مسبقة الدفع" },
  { id: "coupons_manage", label: "انشاء كوبونات فردية" },
  { id: "login_sessions", label: "مراجعة تسجيلات الدخول" },
  { id: "logout_review", label: "مراجعة تسجيلات الخروج" },
  { id: "sms_messages", label: "رسائل SMS" },
  { id: "community_groups", label: "اضافه و تعديل مجموعات المنتدى" },
  { id: "forum_pending_topics", label: "مواضيع المنتدى الغير مقبوله - بالتوازي" },
  { id: "moderator_stats", label: "احصائيات مشرفين المنتدى" },
  { id: "sections_manage", label: "اضافه وتعديل الأقسام" },
  { id: "courses_manage", label: "اضافه وتعديل الكورسات" },
  { id: "course_categories_manage", label: "اضافه وتعديل فئات الكورسات" },
  { id: "coupons_manage", label: "اضافه و تعديل الكوبونات" },
  { id: "community_groups", label: "اضافه و تعديل المجموعات" },
  { id: "course_sections_edit", label: "تعديل مجموعات الكورس" },
  { id: "course_sections_move", label: "نقل مجموعات الكورس" },
  { id: "videos_manage", label: "اضافه وتعديل الفيديوهات" },
  { id: "booklets_manage", label: "اضافه وتعديل المذكرات" },
  { id: "exams_manage", label: "اضافه وتعديل الامتحانات" },
  { id: "exam_groups_list", label: "اضافه وتعديل مجاميع الأسئلة" },
  { id: "questions_manage", label: "اضافه وتعديل الأسئلة" },
  { id: "bulk_questions_add", label: "اضافه اكثر من سؤال" },
  { id: "manual_payment", label: "الدفع اليدوي" },
  { id: "cancel_subscription", label: "الغاء الإشتراك" },
  { id: "user_profile", label: "ملف المستخدم" },
  { id: "add_student", label: "اضافة طالب" },
  { id: "manage_admin", label: "اضافه وتعديل مسؤول" },
  { id: "community_groups_table", label: "جدول مجموعات المنتدى" },
  { id: "center_users", label: "جدول مستخدمين السنتر" },
  { id: "center_add_student", label: "اضافة طالب بكارات سنتر" },
  { id: "center_replace_code", label: "استبدال كود السنتر" },
  { id: "centers_manage", label: "اضافه و تعديل السناتر" },
  { id: "center_groups_manage", label: "اضافه و تعديل مجموعات السنتر" },
  { id: "users_table", label: "جدول المستخدمين" },
  { id: "users_stats", label: "احصائيات المستخدمين" },
  { id: "center_subscribers_stats", label: "جدول احصائيات المشتركين" },
  { id: "stages_table", label: "جدول الاقسام" },
  { id: "coupons_manage", label: "جدول الكوبونات" },
  { id: "courses_table", label: "جدول الكورسات" },
  { id: "videos_table", label: "جدول الفيديوهات" },
  { id: "exams_table", label: "جدول الامتحانات" },
  { id: "exam_groups_list", label: "جدول مجموعات الاسئلة" },
  { id: "questions_table", label: "جدول الاسئلة" },
  { id: "video_stats", label: "احصائيات الفيديوهات" },
  { id: "exam_stats", label: "احصائيات الامتحانات" },
  { id: "exam_results_table", label: "جدول نتائج الامتحانات" },
  { id: "assignment_results", label: "جدول نتائج الواجبات" },
  { id: "subscriptions_table", label: "جداول الإشتراكات" },
  { id: "invoices_table", label: "جداول الفواتير" },
  { id: "essay_review_daily_target", label: "مواعيد تصحيح المقالي" },
  { id: "essay_questions_review", label: "مراجعة الاسئلة المقالي - بالتوازي" },
  { id: "essay_questions_review", label: "متابعة مراجعة المسؤولين المقالي" },
  { id: "essay_questions_review", label: "مراجعة الاسئلة المقالي" },
];
