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
};

/** Sidebar nav for the student workspace shell — the reference's ten items,
 *  same order and same names. Items with no data behind them yet still show
 *  (the screen renders an empty state) because the reference is the target. */
export const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard/account", label: "ملف المستخدم", icon: UserRound },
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
