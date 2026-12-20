"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle as Loader2, Send } from "lucide-react";
import { Button, Card, Textarea } from "./ui";

/**
 * Writes a topic into one community group. The API decides the status from the
 * group's own moderation setting and returns it, so the message the student
 * reads matches what will actually happen to the post.
 */
export function GroupPostComposer({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (body.trim().length < 2) {
      setNotice({ kind: "err", text: "اكتب موضوعك الأول (حرفين على الأقل)." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/community/groups/${groupId}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const status = json.data?.status as string | undefined;
        setBody("");
        setNotice({
          kind: "ok",
          text:
            status === "pending"
              ? "تم إرسال موضوعك للمراجعة، هيظهر في المجموعة بعد الموافقة."
              : "تم نشر موضوعك في المجموعة.",
        });
        router.refresh();
      } else {
        setNotice({ kind: "err", text: json.error?.message ?? "تعذّر نشر الموضوع" });
      }
    } catch {
      setNotice({ kind: "err", text: "تعذّر الاتصال بالسيرفر، جرّب تاني." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-3 p-4">
      <p className="text-sm font-bold text-ink">اكتب موضوع جديد</p>
      <form onSubmit={submit} className="space-y-3">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          placeholder="اكتب سؤالك أو موضوعك هنا…"
          aria-label="نص الموضوع"
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted">الحد الأدنى حرفين.</p>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            نشر الموضوع
          </Button>
        </div>
      </form>
      {notice ? (
        <p
          role="status"
          className={`text-sm font-semibold ${notice.kind === "ok" ? "text-success" : "text-danger"}`}
        >
          {notice.text}
        </p>
      ) : null}
    </Card>
  );
}
