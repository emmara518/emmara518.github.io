import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getExamResultForStudent, getExamRoom } from "@/lib/services/exams.service";
import { ServiceError } from "@/lib/errors";
import { ExamRoom } from "@/components/exam-room";
import { ExamResultView } from "@/components/exam-result";
import { Card, buttonStyles } from "@/components/ui";

export const metadata: Metadata = { title: "قاعة الاختبار" };

function ExamError({ code, message }: { code: string; message: string }) {
  const notEnrolled = code === "NOT_ENROLLED";
  return (
    <Card className="grid place-items-center gap-4 p-12 text-center">
      <Lock size={28} className="text-muted" />
      <h1 className="type-headline-display">
        {notEnrolled ? "الاختبار للمشتركين فقط" : "الاختبار غير متاح"}
      </h1>
      <div className="type-flourish" aria-hidden />
      <p className="text-sm leading-7 text-muted">{message}</p>
      <Link href="/dashboard/exams" className={buttonStyles("primary", "md")}>
        العودة إلى الاختبارات
      </Link>
    </Card>
  );
}

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/dashboard/exams/${id}`);

  let room: Awaited<ReturnType<typeof getExamRoom>>;
  let error: ServiceError | null = null;

  try {
    room = await getExamRoom(id, user.id);
  } catch (e) {
    if (e instanceof ServiceError) {
      error = e;
    } else {
      throw e;
    }
  }

  if (error) {
    /* Attempts used up is not an error for the student: it is their result.
       Before this, the page showed "الاختبار غير متاح" with a single way out. */
    if (error.code === "ATTEMPTS_EXHAUSTED") {
      const result = await getExamResultForStudent(id, user.id);
      if (result?.latest) {
        return (
          <ExamResultView
            title={result.examTitle}
            score={result.latest.score}
            totalMarks={result.latest.totalMarks}
            results={result.latest.results}
            autoSubmitted={result.latest.autoSubmitted}
            note={
              <p className="mt-2 text-sm text-muted">
                دي آخر محاولة من {result.attemptsCount}
                {result.attemptsCount === 1 ? " محاولة" : " محاولات"}، وأفضل نتيجة ليك{" "}
                <b className="font-mono text-ink">{result.bestScore}</b> من{" "}
                <b className="font-mono text-ink">{result.bestTotal}</b>.
              </p>
            }
            actions={
              <>
                <Link href="/dashboard/exams" className={buttonStyles("primary", "md")}>
                  العودة للاختبارات
                </Link>
                <Link href="/dashboard/community" className={buttonStyles("outline", "md")}>
                  كلّم المستر
                </Link>
              </>
            }
          />
        );
      }
    }
    /* A missing exam is a 404, like a missing course page, instead of a card
       that answers 200 for a URL that does not exist. */
    if (error.code === "EXAM_NOT_FOUND") notFound();
    return <ExamError code={error.code} message={error.message} />;
  }

  return <ExamRoom room={room!} />;
}
