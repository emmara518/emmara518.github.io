import {
  Bell,
  BookOpen,
  ClipboardList,
  CreditCard,
  Eye,
  FileText,
  Home,
  MessagesSquare,
  ReceiptText,
  ShieldCheck,
  Ticket,
  UserRound,
} from "lucide-react";
import type { ComponentType } from "react";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  exact?: boolean;
  /** Extra pathnames that belong to this item. `/dashboard/account` is a
   *  legacy alias that redirects to `/dashboard/settings?tab=profile`, so
   *  without this the item lost its active state the moment it was clicked. */
  match?: string[];
};

/** Sidebar nav for the student workspace shell — the reference's ten items,
 *  same order and same names. Items with no data behind them yet still show
 *  (the screen renders an empty state) because the reference is the target.
 *
 *  «الرئيسية» was added here on 2026-12-19 so `/dashboard` would have an active
 *  item, then removed the same day by the owner: side by side with the
 *  reference the sidebar read eleven items against ten, and parity wins. The
 *  home screen stays reachable by pressing the logo, which is standard. */
export const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard/account", label: "ملف المستخدم", icon: UserRound, match: ["/dashboard/settings"] },
  { href: "/dashboard/wallet", label: "شحن كود", icon: Ticket },
  { href: "/dashboard/center-codes", label: "محاضرات و اكواد السنتر", icon: BookOpen },
  { href: "/dashboard/courses", label: "كورساتي", icon: BookOpen },
  { href: "/dashboard/security", label: "الآمان و تاريخ تسجيل الدخول", icon: ShieldCheck },
  { href: "/dashboard/activity", label: "تفاصيل المشاهدات", icon: Eye },
  { href: "/dashboard/invoices", label: "الفواتير", icon: ReceiptText },
  { href: "/dashboard/subscriptions", label: "الاشتراكات", icon: CreditCard },
  { href: "/dashboard/exams", label: "نتائج الامتحانات", icon: ClipboardList },
  { href: "/dashboard/assignments", label: "نتائج الواجب", icon: FileText },
  { href: "/dashboard/community", label: "مجتمع الطلاب", icon: MessagesSquare },
];

/** Top-strip nav for the parent portal. */
export const PARENT_NAV: NavItem[] = [
  { href: "/parent", label: "أبنائي", icon: Home, exact: true },
  { href: "/notifications", label: "الإشعارات", icon: Bell },
];
