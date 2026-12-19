import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getWalletSummary, listInvoices } from "@/lib/services/billing.service";
import { listMyPaymentRequests } from "@/lib/services/payment-requests.service";
import { TXN_KIND_LABELS } from "@/lib/format";
import { listMyEnrollments, getRecentActivity } from "@/lib/services/dashboard.service";
import { listMyAttempts } from "@/lib/services/exams.service";
import { buildXlsx, type Cell } from "@/lib/xlsx";

/**
 * «تحميل ملف اكسيل» — the reference puts a working Excel download on the
 * invoices, exam results, watch details and subscriptions screens.
 *
 * One route builds the workbook for whichever table asked for it, from the
 * same service the screen uses, so the file never disagrees with the page.
 */
export const dynamic = "force-dynamic";

type Kind = "invoices" | "exams" | "activity" | "subscriptions" | "wallet" | "requests";

const TITLES: Record<Kind, { file: string; sheet: string }> = {
  invoices: { file: "فواتيري", sheet: "الفواتير" },
  exams: { file: "نتائج-الامتحانات", sheet: "نتائج الامتحانات" },
  activity: { file: "تفاصيل-المشاهدات", sheet: "تفاصيل المشاهدات" },
  subscriptions: { file: "الاشتراكات", sheet: "الاشتراكات" },
  wallet: { file: "حركات-المحفظة", sheet: "حركات المحفظة" },
  requests: { file: "طلبات-الشحن", sheet: "طلبات الشحن" },
};

const REQUEST_STATUS: Record<string, string> = {
  pending: "قيد المراجعة",
  approved: "مقبول",
  rejected: "مرفوض",
};

const STATUS: Record<string, string> = {
  paid: "مدفوعة",
  pending: "قيد الدفع",
  failed: "فاشلة",
  refunded: "مستردة",
};

function stamp(value: Date | string | null | undefined): Cell {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "short", timeStyle: "short" }).format(d);
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "سجل الدخول مطلوب" } }, { status: 401 });

  const kind = (new URL(request.url).searchParams.get("type") ?? "") as Kind;
  if (!TITLES[kind]) {
    return NextResponse.json({ ok: false, error: { code: "BAD_TYPE", message: "نوع التصدير غير معروف" } }, { status: 400 });
  }

  let header: string[] = [];
  let rows: Cell[][] = [];

  if (kind === "invoices") {
    const invoices = await listInvoices(user.id, 500);
    header = ["رقم الفاتورة", "الكورس", "الحالة", "المبلغ (ج.م)", "التاريخ"];
    rows = invoices.map((inv) => [
      inv.number,
      inv.courseTitle,
      STATUS[inv.status] ?? inv.status,
      Math.round(inv.totalCents) / 100,
      stamp(inv.issuedAt),
    ]);
  } else if (kind === "exams") {
    const attempts = await listMyAttempts(user.id);
    header = ["الامتحان", "الدرجة", "من", "النسبة %", "تاريخ التسليم"];
    rows = attempts.map((a) => [
      a.examTitle,
      a.score,
      a.totalMarks,
      a.totalMarks > 0 ? Math.round((a.score / a.totalMarks) * 100) : 0,
      stamp(a.submittedAt),
    ]);
  } else if (kind === "activity") {
    const items = await getRecentActivity(user, 500);
    header = ["النشاط", "التفاصيل", "التاريخ"];
    rows = items.map((item) => [item.title, item.meta ?? "", stamp(item.at)]);
  } else if (kind === "wallet") {
    const wallet = await getWalletSummary(user.id);
    header = ["النوع", "المبلغ (ج.م)", "ملاحظة", "التاريخ"];
    rows = wallet.transactions.map((t) => [
      TXN_KIND_LABELS[t.kind] ?? t.kind,
      Math.round(t.amountCents) / 100,
      t.note ?? "",
      stamp(t.createdAt),
    ]);
  } else if (kind === "requests") {
    const requests = await listMyPaymentRequests(user.id);
    header = ["المبلغ (ج.م)", "الطريقة", "الحالة", "ملاحظة الإدارة", "الكود", "تاريخ الطلب", "تاريخ المراجعة"];
    rows = requests.map((r) => [
      r.amountEgp,
      r.method,
      REQUEST_STATUS[r.status] ?? r.status,
      r.adminNote ?? "",
      r.issuedCode ?? "",
      stamp(r.createdAt),
      stamp(r.reviewedAt),
    ]);
  } else {
    const enrollments = await listMyEnrollments(user);
    header = ["الكورس", "التقدم", "إجمالي الدروس", "الدروس المكتملة", "تاريخ الاشتراك"];
    rows = enrollments.map((e) => [
      e.title,
      e.progress.total > 0 ? `${Math.round((e.progress.completed / e.progress.total) * 100)}%` : "0%",
      e.progress.total,
      e.progress.completed,
      stamp(e.startsAt),
    ]);
  }

  const file = buildXlsx({ sheetName: TITLES[kind].sheet, header, rows });

  return new NextResponse(new Uint8Array(file), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${TITLES[kind].file}.xlsx`)}`,
      "cache-control": "no-store",
    },
  });
}
