"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { formatDate } from "@/lib/format";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { cn } from "@/lib/utils";
import { Bell, MessageSquare, RotateCcw, Send, Trash2, MessagesSquare } from "lucide-react";

/**
 * Forum screens that the reference panel keeps separate, each one a view over
 * `community_posts` / `community_replies` / `notifications`:
 *   published — posts the admin team wrote and published
 *   deleted   — posts an admin removed (soft delete, restorable)
 *   approved  — posts that passed moderation
 *   comments  — every comment the admin team wrote, across all posts
 *   notifications — forum notifications sent to students
 */

type PostRow = {
  id: string;
  body: string;
  status: string;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  courseTitle: string | null;
  groupName: string | null;
  likesCount: number;
  repliesCount: number;
  reviewedAt: string | null;
  deletedAt: string | null;
  deletedByName: string | null;
  createdAt: string;
};

type CommentRow = {
  id: string;
  postId: string;
  postBody: string;
  postAuthorName: string;
  body: string;
  mediaKind: string;
  authorName: string;
  authorEmail: string;
  createdAt: string;
};

type NotificationRow = {
  id: string;
  userName: string;
  userEmail: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  createdAt: string;
};

const ROLE_LABEL: Record<string, string> = {
  admin: "مدير",
  teacher: "مدرّس",
  assistant: "مساعد",
  student: "طالب",
  parent: "ولي أمر",
  center: "سنتر",
};

const VIEW_META = {
  published: {
    title: "مواضيع الأدمن المنشوره",
    hint: "المنشورات اللي كتبها فريق الإدارة وظهرت للطلاب — تقدر تحذف أي منشور ويترجع في أي وقت",
    icon: MessageSquare,
  },
  deleted: {
    title: "مواضيع اللي حذفها الأدمن",
    hint: "المنشورات المحذوفة — محفوظة بالردود بتاعتها وممكن ترجّعها بضغطة",
    icon: Trash2,
  },
  approved: {
    title: "مواضيع اللي قبلها الأدمن",
    hint: "المنشورات اللي عدّت المراجعة وظهرت في المنتدى",
    icon: MessagesSquare,
  },
} as const;

const th = "whitespace-nowrap px-4 py-4 text-right text-xs font-bold text-muted";
const td = "px-4 py-4 align-top text-sm text-ink";

export function ForumPostsScreen({ view }: { view: keyof typeof VIEW_META }) {
  const [rows, setRows] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/community/posts?view=${view}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "تعذر تحميل المنشورات");
      setRows(json.data.posts as PostRow[]);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل المنشورات");
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moderate(id: string, action: "delete" | "restore") {
    setBusy(id);
    setNote(null);
    try {
      const res = await fetch(`/api/v1/admin/community/posts/${id}/moderate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "تعذر تنفيذ العملية");
      setNote(res.ok ? (action === "delete" ? "تم حذف المنشور" : "تم استرجاع المنشور") : "تعذر تنفيذ الإجراء");
      await load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "تعذر تنفيذ العملية");
    } finally {
      setBusy(null);
    }
  }

  const meta = VIEW_META[view];
  const empty = !loading && rows.length === 0;

  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={meta.icon} title={meta.title} count={rows.length} hint={meta.hint} />
      {note && <p className="rounded-[12px] bg-surface2 px-4 py-2 text-xs font-semibold text-muted">{note}</p>}
      {error && <p className="rounded-[12px] bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
      ) : empty ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد منشورات في هذه القائمة.</p>
      ) : (
        <>
        <MobileList
          items={rows}
          render={(p) => (
            <MobileRow
              key={p.id}
              title={p.body}
              badge={<Badge tone="brand">{ROLE_LABEL[p.authorRole] ?? p.authorRole}</Badge>}
              meta={[
                { label: "الكاتب", value: p.authorName },
                { label: "المكان", value: p.groupName ?? p.courseTitle ?? "منتدى عام" },
                { label: "الردود", value: p.repliesCount },
                { label: view === "deleted" ? "حذفه" : "التاريخ", value: view === "deleted" ? (p.deletedByName ?? "—") : formatDate(view === "approved" ? (p.reviewedAt ?? p.createdAt) : p.createdAt) },
              ]}
              actions={
                view === "deleted" ? (
                  <Button type="button" variant="outline" size="sm" className="h-9 gap-2 text-xs" disabled={busy === p.id} onClick={() => void moderate(p.id, "restore")}>
                    <RotateCcw size={13} /> استرجاع
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" className="h-9 gap-2 text-xs" disabled={busy === p.id} onClick={() => void moderate(p.id, "delete")}>
                    <Trash2 size={13} /> حذف
                  </Button>
                )
              }
            />
          )}
        />
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[42rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className={th}>المنشور</th>
                <th className={th}>الكاتب</th>
                <th className={th}>الرتبة</th>
                <th className={th}>الكورس / المجموعة</th>
                <th className={th}>الردود</th>
                <th className={th}>{view === "deleted" ? "حذفه" : view === "approved" ? "روجِع في" : "تاريخ النشر"}</th>
                <th className={th}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={cn("border-b border-line/60", busy === p.id && "opacity-50")}>
                  <td className={cn(td, "max-w-[22rem]")}>
                    <p className="line-clamp-3 leading-relaxed">{p.body}</p>
                  </td>
                  <td className={td}>
                    <p className="font-semibold">{p.authorName}</p>
                    <span className="text-xs text-muted" dir="ltr">{p.authorEmail}</span>
                  </td>
                  <td className={td}>
                    <Badge tone="brand">{ROLE_LABEL[p.authorRole] ?? p.authorRole}</Badge>
                  </td>
                  <td className={cn(td, "text-muted")}>{p.groupName ?? p.courseTitle ?? "منتدى عام"}</td>
                  <td className={cn(td, "tabular-nums")}>{p.repliesCount}</td>
                  <td className={cn(td, "tabular-nums text-muted")} dir="ltr">
                    {formatDate(view === "deleted" ? (p.deletedAt ?? p.createdAt) : view === "approved" ? (p.reviewedAt ?? p.createdAt) : p.createdAt)}
                    {view === "deleted" && p.deletedByName && (
                      <span className="block text-xs">بواسطة {p.deletedByName}</span>
                    )}
                  </td>
                  <td className={td}>
                    {view === "deleted" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 gap-2 text-xs"
                        disabled={busy === p.id}
                        onClick={() => void moderate(p.id, "restore")}
                      >
                        <RotateCcw size={13} /> استرجاع
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 gap-2 text-xs"
                        disabled={busy === p.id}
                        onClick={() => void moderate(p.id, "delete")}
                      >
                        <Trash2 size={13} /> حذف
                      </Button>
                    )}
                  </td>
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

export function ForumCommentsScreen() {
  const [rows, setRows] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/v1/admin/community/comments");
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "تعذر تحميل التعليقات");
        setRows(json.data.comments as CommentRow[]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "تعذر تحميل التعليقات");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const visible = useMemo(
    () => rows.filter((r) => !q || `${r.body} ${r.postBody} ${r.authorName} ${r.postAuthorName}`.includes(q)),
    [rows, q],
  );

  return (
    <Card className="space-y-4 p-6">
      <SectionHeader
        icon={MessagesSquare}
        title="تعليقات الأدمن المنشوره"
        count={rows.length}
        hint="كل تعليق كتبه فريق الإدارة تحت منشور طالب — مرتب من الأحدث"
        actions={
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث في التعليقات…"
            className="h-9 w-48 rounded-[12px] border border-line bg-surface px-4 text-xs text-ink"
          />
        }
      />
      {error && <p className="rounded-[12px] bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-[18px] text-muted">لا توجد تعليقات مطابقة.</p>
      ) : (
        <>
        <MobileList
          items={visible}
          render={(c) => (
            <MobileRow
              key={c.id}
              title={c.body || "—"}
              badge={<Badge tone={c.mediaKind === "none" ? "muted" : "brand"}>{c.mediaKind === "none" ? "نص" : c.mediaKind === "image" ? "صورة" : c.mediaKind === "video" ? "فيديو" : "ملف"}</Badge>}
              meta={[
                { label: "الكاتب", value: c.authorName },
                { label: "على منشور", value: c.postBody },
                { label: "كاتب المنشور", value: c.postAuthorName },
                { label: "التاريخ", value: formatDate(c.createdAt) },
              ]}
            />
          )}
        />
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className={th}>التعليق</th>
                <th className={th}>على منشور</th>
                <th className={th}>كاتب المنشور</th>
                <th className={th}>الكاتب</th>
                <th className={th}>النوع</th>
                <th className={th}>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="border-b border-line/60">
                  <td className={cn(td, "max-w-[20rem]")}>{c.body || "—"}</td>
                  <td className={cn(td, "max-w-[16rem] text-muted")}>
                    <span className="line-clamp-2">{c.postBody}</span>
                  </td>
                  <td className={td}>{c.postAuthorName}</td>
                  <td className={td}>
                    <p className="font-semibold">{c.authorName}</p>
                    <span className="text-xs text-muted" dir="ltr">{c.authorEmail}</span>
                  </td>
                  <td className={td}>
                    <Badge tone={c.mediaKind === "none" ? "muted" : "brand"}>
                      {c.mediaKind === "none" ? "نص" : c.mediaKind === "image" ? "صورة" : c.mediaKind === "video" ? "فيديو" : "ملف"}
                    </Badge>
                  </td>
                  <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(c.createdAt)}</td>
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

export function ForumNotificationsScreen() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<"post_authors" | "all_students">("post_authors");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/community/notifications");
      const json = await res.json();
      if (res.ok) setRows(json.data.notifications as NotificationRow[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setNote(null);
    try {
      const res = await fetch("/api/v1/admin/community/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, body, audience }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "تعذر إرسال الإشعار");
      setNote(`تم الإرسال إلى ${json.data.sent} مستخدم`);
      setTitle("");
      setBody("");
      await load();
    } catch (err) {
      setNote(err instanceof Error ? err.message : "تعذر إرسال الإشعار");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader icon={Send} title="إرسال إشعار عن مواضيع المنتدى" hint="يوصل الإشعار لجرس المستخدم داخل المنصة" />
        <form onSubmit={send} className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-muted">عنوان الإشعار</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={3}
              placeholder="مثال: مواضيع جديدة في منتدى الصف الثالث"
              className="w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm text-ink outline-none focus:border-brand"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-muted">المستلمون</span>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as "post_authors" | "all_students")}
              className="w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm text-ink outline-none focus:border-brand"
            >
              <option value="post_authors">كل من كتب منشور في المنتدى</option>
              <option value="all_students">كل الطلاب</option>
            </select>
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-bold text-muted">نص الإشعار</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              placeholder="نص يظهر تحت العنوان…"
              className="w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm text-ink outline-none focus:border-brand"
            />
          </label>
          <div className="flex items-center gap-4 sm:col-span-2">
            <Button type="submit" disabled={sending} className="gap-2">
              <Send size={14} /> {sending ? "جارِ الإرسال…" : "إرسال الإشعار"}
            </Button>
            {note && <span className="text-xs font-semibold text-muted">{note}</span>}
          </div>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <SectionHeader icon={Bell} title="اشعارات مواضيع المنتدى" count={rows.length} hint="آخر الإشعارات المرتبطة بالمنتدى" />
        {loading ? (
          <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-[18px] text-muted">لم يُرسل إشعار منتدى بعد.</p>
        ) : (
          <>
          <MobileList
            items={rows}
            render={(n) => (
              <MobileRow
                key={n.id}
                title={n.title}
                badge={<Badge tone={n.read ? "muted" : "success"}>{n.read ? "مقروء" : "لم يُقرأ"}</Badge>}
                meta={[
                  { label: "المستلم", value: n.userName },
                  { label: "التاريخ", value: formatDate(n.createdAt) },
                ]}
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>العنوان</th>
                  <th className={th}>المستلم</th>
                  <th className={th}>الحالة</th>
                  <th className={th}>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n) => (
                  <tr key={n.id} className="border-b border-line/60">
                    <td className={td}>
                      <p className="font-semibold">{n.title}</p>
                      {n.body && <p className="line-clamp-2 text-xs text-muted">{n.body}</p>}
                    </td>
                    <td className={td}>
                      <p>{n.userName}</p>
                      <span className="text-xs text-muted" dir="ltr">{n.userEmail}</span>
                    </td>
                    <td className={td}>
                      <Badge tone={n.read ? "muted" : "success"}>{n.read ? "مقروء" : "لم يُقرأ"}</Badge>
                    </td>
                    <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(n.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  );
}
