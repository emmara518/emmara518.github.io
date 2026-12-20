"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MessagesSquare, Layers, RotateCcw, EyeOff } from "lucide-react";
import { ConfirmDialog, type ConfirmRequest } from "@/components/admin/confirm-dialog";
import { ToastViewport, useToasts } from "@/components/admin/toast";

/* جدول مجموعات المنتدى + جدول مجموعات الاسئلة — table-only screens that read the
   same admin lists their editing screens use. */

type CommunityGroup = {
  id: string; name: string; description: string; scope: string;
  courseTitle?: string | null; stageName?: string | null;
  isActive: boolean; moderationRequired: boolean; sortOrder: number;
  postsCount: number; membersCount: number; createdAt: string;
};
type ExamGroup = {
  id: string; name: string; description?: string; courseId: string;
  courseTitle?: string; sortOrder: number; isActive?: boolean; examsCount?: number;
};

const th = "whitespace-nowrap px-4 py-4 text-right text-xs font-bold text-muted";
const td = "px-4 py-4 align-middle text-sm text-ink";
const SCOPE: Record<string, string> = { public: "عام", course: "كورس", stage: "مرحلة", custom: "مخصص" };

function useList(url: string) {
  const [rows, setRows] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "تعذر التحميل");
      const list = Array.isArray(json.data) ? json.data : (json.data?.groups ?? []);
      setRows(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر التحميل");
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { rows, loading, error, reload: load };
}

export function CommunityGroupsTableScreen() {
  const { rows, loading, error } = useList("/api/v1/admin/community-groups");
  const groups = rows as CommunityGroup[];
  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={MessagesSquare} title="جدول مجموعات المنتدى" count={groups.length} hint="كل مجموعات المنتدى بنطاقها وعدد أعضائها ومنشوراتها" />
      {error && <p className="rounded-[12px] bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
      ) : groups.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد مجموعات بعد.</p>
      ) : (
        <>
          <MobileList
            items={groups}
            render={(g) => (
              <MobileRow
                key={g.id}
                title={g.name}
                badge={<Badge tone={g.isActive ? "success" : "muted"}>{g.isActive ? "مفعّلة" : "معطّلة"}</Badge>}
                meta={[
                  { label: "النطاق", value: SCOPE[g.scope] ?? g.scope },
                  { label: "الكورس/المرحلة", value: g.courseTitle ?? g.stageName ?? "عام" },
                  { label: "الأعضاء", value: g.membersCount },
                  { label: "المنشورات", value: g.postsCount },
                ]}
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[40rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>المجموعة</th><th className={th}>النطاق</th><th className={th}>الكورس / المرحلة</th>
                  <th className={th}>الأعضاء</th><th className={th}>المنشورات</th><th className={th}>المراجعة</th>
                  <th className={th}>الحالة</th><th className={th}>أُنشئت</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id} className="border-b border-line/60">
                    <td className={td}>
                      <p className="font-semibold">{g.name}</p>
                      {g.description && <p className="line-clamp-1 text-xs text-muted">{g.description}</p>}
                    </td>
                    <td className={td}><Badge tone="brand">{SCOPE[g.scope] ?? g.scope}</Badge></td>
                    <td className={cn(td, "text-muted")}>{g.courseTitle ?? g.stageName ?? "عام"}</td>
                    <td className={cn(td, "tabular-nums")}>{g.membersCount}</td>
                    <td className={cn(td, "tabular-nums")}>{g.postsCount}</td>
                    <td className={td}><Badge tone={g.moderationRequired ? "gold" : "muted"}>{g.moderationRequired ? "بمراجعة" : "مباشر"}</Badge></td>
                    <td className={td}><Badge tone={g.isActive ? "success" : "muted"}>{g.isActive ? "مفعّلة" : "معطّلة"}</Badge></td>
                    <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(g.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

export function ExamGroupsTableScreen() {
  const { rows, loading, error, reload } = useList("/api/v1/admin/exam-groups");
  const groups = rows as ExamGroup[];
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();

  /* The API could archive a group but the screen had no button either way, so a
     group switched off by any other path had no way back from the UI. Both
     directions live here: تعطيل and استرجاع, each behind a confirm. */
  function requestToggle(g: ExamGroup, next: boolean) {
    setConfirmReq({
      title: next ? `استرجاع مجموعة «${g.name}» من الأرشيف؟` : `تعطيل مجموعة «${g.name}»؟`,
      description: next
        ? "هترجع تظهر في غرفة الكورس، والامتحانات اللي جواها بتفضل زي ما هي."
        : "هتتشال من غرفة الكورس، لكن الامتحانات اللي جواها والمحاولات بتتحفظ زي ما هي، وتقدر ترجّعها في أي وقت.",
      confirmLabel: next ? "استرجاع" : "تعطيل",
      tone: next ? "primary" : "danger",
      onConfirm: async () => {
        setPending(g.id);
        try {
          const res = await fetch(`/api/v1/admin/exam-groups/${g.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isActive: next }),
          });
          const json = await res.json().catch(() => null);
          if (!res.ok) throw new Error(json?.error?.message ?? "تعذر الحفظ");
          pushToast("ok", next ? `اترجعت المجموعة «${g.name}».` : `اتعطّلت المجموعة «${g.name}» — تقدر ترجّعها من نفس الزرار.`);
          await reload();
        } catch (e) {
          pushToast("err", e instanceof Error ? e.message : "تعذر الحفظ");
        } finally {
          setPending(null);
        }
      },
    });
  }

  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={Layers} title="جدول مجموعات الاسئلة" count={groups.length} hint="كل مجموعة أسئلة بالكورس اللي تتبعها وعدد امتحاناتها" />
      {error && <p className="rounded-[12px] bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
      ) : groups.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد مجموعات أسئلة بعد.</p>
      ) : (
        <>
          <MobileList
            items={groups}
            render={(g) => (
              <MobileRow
                key={g.id}
                title={g.name}
                badge={<Badge tone={g.isActive === false ? "muted" : "success"}>{g.isActive === false ? "معطّلة" : "مفعّلة"}</Badge>}
                meta={[
                  { label: "الكورس", value: g.courseTitle ?? "—" },
                  { label: "عدد الامتحانات", value: g.examsCount ?? 0 },
                  { label: "الترتيب", value: g.sortOrder },
                ]}
                actions={
                  g.isActive === false ? (
                    <button
                      type="button"
                      disabled={pending === g.id}
                      onClick={() => requestToggle(g, true)}
                      className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted disabled:opacity-50"
                    >
                      <RotateCcw size={14} /> استرجاع من الأرشيف
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pending === g.id}
                      onClick={() => requestToggle(g, false)}
                      className="inline-flex items-center gap-2 rounded-[12px] border border-line px-2 py-2 text-xs text-muted disabled:opacity-50"
                    >
                      <EyeOff size={14} /> تعطيل
                    </button>
                  )
                }
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>المجموعة</th><th className={th}>الكورس</th><th className={th}>عدد الامتحانات</th>
                  <th className={th}>الترتيب</th><th className={th}>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id} className="border-b border-line/60">
                    <td className={td}>
                      <p className="font-semibold">{g.name}</p>
                      {g.description && <p className="line-clamp-1 text-xs text-muted">{g.description}</p>}
                    </td>
                    <td className={cn(td, "text-muted")}>{g.courseTitle ?? "—"}</td>
                    <td className={cn(td, "tabular-nums")}>{g.examsCount ?? 0}</td>
                    <td className={cn(td, "tabular-nums text-muted")}>{g.sortOrder}</td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <Badge tone={g.isActive === false ? "muted" : "success"}>{g.isActive === false ? "معطّلة" : "مفعّلة"}</Badge>
                        {g.isActive === false ? (
                          <button
                            type="button"
                            disabled={pending === g.id}
                            onClick={() => requestToggle(g, true)}
                            aria-label={`استرجاع ${g.name} من الأرشيف`}
                            title="استرجاع من الأرشيف"
                            className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw size={14} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={pending === g.id}
                            onClick={() => requestToggle(g, false)}
                            aria-label={`تعطيل ${g.name}`}
                            title="تعطيل"
                            className="inline-flex items-center rounded-[12px] border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger cursor-pointer disabled:opacity-50"
                          >
                            <EyeOff size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <ConfirmDialog request={confirmReq} onDone={() => setConfirmReq(null)} />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </Card>
  );
}
