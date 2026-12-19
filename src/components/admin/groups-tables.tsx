"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MessagesSquare, Layers } from "lucide-react";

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

const th = "whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-muted";
const td = "px-3 py-3 align-middle text-sm text-ink";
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
  return { rows, loading, error };
}

export function CommunityGroupsTableScreen() {
  const { rows, loading, error } = useList("/api/v1/admin/community-groups");
  const groups = rows as CommunityGroup[];
  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={MessagesSquare} title="جدول مجموعات المنتدى" count={groups.length} hint="كل مجموعات المنتدى بنطاقها وعدد أعضائها ومنشوراتها" />
      {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-base text-muted">جارِ التحميل…</p>
      ) : groups.length === 0 ? (
        <p className="py-10 text-center text-base text-muted">لا توجد مجموعات بعد.</p>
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
  const { rows, loading, error } = useList("/api/v1/admin/exam-groups");
  const groups = rows as ExamGroup[];
  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={Layers} title="جدول مجموعات الاسئلة" count={groups.length} hint="كل مجموعة أسئلة بالكورس اللي تتبعها وعدد امتحاناتها" />
      {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-base text-muted">جارِ التحميل…</p>
      ) : groups.length === 0 ? (
        <p className="py-10 text-center text-base text-muted">لا توجد مجموعات أسئلة بعد.</p>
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
                    <td className={td}><Badge tone={g.isActive === false ? "muted" : "success"}>{g.isActive === false ? "معطّلة" : "مفعّلة"}</Badge></td>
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
