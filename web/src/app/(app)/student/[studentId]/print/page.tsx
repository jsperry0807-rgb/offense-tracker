import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { classLabel, classShort, nameOf } from "@/lib/format";
import { studentQrDataUrl } from "@/lib/qr";
import { getStudent, getStudentClass } from "@/lib/store";
import { getCurrentTeacher } from "@/lib/session";

/** Page metadata for the single-student print card. */
export const metadata = {
  title: "Print QR card",
};

/** Printable single-student QR card. */
export default async function PrintStudentQrPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const teacher = await getCurrentTeacher();
  if (!teacher) redirect("/login");

  const { studentId } = await params;
  const student = await getStudent(teacher.id, studentId);
  if (!student) notFound();

  const classroom = await getStudentClass(teacher.id, student.id);
  if (!classroom) notFound();

  const qr = await studentQrDataUrl(student.qrToken);

  return (
    <main className="print-page px-5 pb-8 pt-5 lg:px-10 lg:py-10">
      <header className="no-print flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={`/student/${student.id}`}
            aria-label={`Back to ${nameOf(student)}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              {classLabel(classroom)}
            </p>
            <h1 className="text-2xl font-extrabold tracking-[-0.04em]">Print card</h1>
          </div>
        </div>
        <PrintButton />
      </header>

      <div className="no-print mt-4 rounded-2xl border border-line bg-surface p-4 text-[11px] leading-5 text-muted">
        This code is a link to this site that opens {nameOf(student)}’s form after sign-in, so
        any phone camera can scan it. The code is opaque and tied to this teacher account, not
        the student ID. Print on a 2×6 label or card stock.
      </div>

      <h2 className="mt-6 hidden text-sm font-bold print:block">
        {classLabel(classroom)} · {nameOf(student)}
      </h2>

      <div className="mt-5 grid max-w-[180px] grid-cols-1 print:mt-3 print:max-w-none print:grid-cols-2 print:gap-4">
        <article className="print-card break-inside-avoid rounded-2xl border border-dashed border-line-strong bg-surface p-3 text-center print:border-gray-300 print:p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt={`QR code for ${nameOf(student)}`}
            width={160}
            height={160}
            className="mx-auto aspect-square w-full max-w-[150px]"
          />
          <p className="mt-2 truncate text-[11px] font-extrabold print:text-[10px]">
            {nameOf(student)}
          </p>
          <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">
            {classShort(classroom)}
          </p>
        </article>
      </div>
    </main>
  );
}
