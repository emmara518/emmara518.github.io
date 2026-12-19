import {
  Bell,
  BookOpen,
  ClipboardList,
  CreditCard,
  Eye,
  FileText,
  Home,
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
 *  «الرئيسية» is ours, not the reference's (owner decision 2026-12-19). Without
 *  it `/dashboard` had no active item at all: the student's own home screen was
 *  the one page where the sidebar could not say where they were. Recorded as a
 *  documented exception in reference/README.md. */
export const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "الرئيسية", icon: Home, exact: true },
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
];

/** Top-strip nav for the parent portal. */
export const PARENT_NAV: NavItem[] = [
  { href: "/parent", label: "أبنائي", icon: Home, exact: true },
  { href: "/notifications", label: "الإشعارات", icon: Bell },
];
