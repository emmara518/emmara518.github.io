/** Formatting utilities — one place for money, time and date display (Arabic-first). */

/** Money is stored as integer EGP cents everywhere. */
export function formatEGP(cents: number): string {
  const egp = cents / 100;
  return `${egp % 1 === 0 ? egp.toLocaleString("en-US", { maximumFractionDigits: 0 }) : egp.toFixed(2)} ج.م`;
}

/**
 * The reference's own money shape on course surfaces: two decimals then
 * «جنيهًا» («400.00 جنيهًا»). Internal screens keep formatEGP.
 */
export function formatEGPRef(cents: number): string {
  return `${(cents / 100).toFixed(2)} جنيهًا`;
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} ساعة` : `${hours} س ${rest} د`;
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "الآن";
  if (mins < 60) return `منذ ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `منذ ${days} يوم`;
  return formatDate(d);
}

/** Shared labels for wallet transaction kinds — used by `wallet-card.tsx` and `wallet-ops.tsx`. */
export const TXN_KIND_LABELS: Record<string, string> = {
  topup: "شحن رصيد",
  grant: "شحن بكود",
  purchase: "شراء كورس",
  refund: "استرداد",
};

/** Deterministic hue per id — drives generative course artwork. */
export function hueFromId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

/**
 * Arabic plural for a mark count: 1 «درجة واحدة» · 2 «درجتان» · 3–10 «درجات» ·
 * 11+ «درجة». «7 درجة» reads as broken Arabic on a header the teacher sees.
 */
export function marksLabel(n: number): string {
  if (n === 1) return "درجة واحدة";
  if (n === 2) return "درجتان";
  if (n >= 3 && n <= 10) return `${n} درجات`;
  return `${n} درجة`;
}

/**
 * Arabic plural for a count of questions: 1 «سؤال» · 2 «سؤالان» · 3–10
 * «أسئلة» · 11+ «سؤالًا». The header used to say «5 سؤال».
 */
export function questionsLabel(n: number): string {
  if (n === 1) return "1 سؤال";
  if (n === 2) return "سؤالان";
  if (n >= 3 && n <= 10) return `${n} أسئلة`;
  return `${n} سؤالًا`;
}

/** Arabic plural for a count of invoices: 1 فاتورة · 2 فاتورتان · 3–10 فواتير · 11+ فاتورة. */
export function invoicesLabel(n: number): string {
  if (n === 1) return "فاتورة واحدة";
  if (n === 2) return "فاتورتان";
  if (n >= 3 && n <= 10) return `${n} فواتير`;
  return `${n} فاتورة`;
}

/** Arabic plural for a count of course sections: 1 قسم · 2 قسمان · 3–10 أقسام · 11+ قسمًا. */
export function sectionsLabel(n: number): string {
  if (n === 1) return "قسم واحد";
  if (n === 2) return "قسمان";
  if (n >= 3 && n <= 10) return `${n} أقسام`;
  return `${n} قسمًا`;
}

/** Arabic plural for a count of videos: 1 فيديو · 2 فيديوهان · 3–10 فيديوهات · 11+ فيديو. */
export function videosLabel(n: number): string {
  if (n === 1) return "فيديو واحد";
  if (n === 2) return "فيديوهان";
  if (n >= 3 && n <= 10) return `${n} فيديوهات`;
  return `${n} فيديو`;
}

/**
 * A course title in the database is the course name plus its placement:
 * «التفاضل والتكامل — الصف الثاني الثانوي · الترم الأول». In a table cell or a
 * narrow card that whole string is cut mid-word, and the parent learns nothing.
 * Lists show the course name; the placement lives on the course page.
 */
export function courseName(title: string): string {
  const cut = title.split(/\s+—\s+|\s+–\s+|\s+·\s+/)[0];
  return (cut || title).trim();
}
