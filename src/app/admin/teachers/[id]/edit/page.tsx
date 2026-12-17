import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { PageHeader } from "@/components/app/page-header";
import { getProfile } from "@/lib/data/queries";
import { TeacherForm } from "../../teacher-form";

export const metadata = { title: "Edit teacher" };

export default async function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const teacher = await getProfile(id);
  if (!teacher || teacher.role !== "teacher") notFound();
  return (
    <>
      <PageHeader title={`Edit ${teacher.full_name}`} />
      <TeacherForm teacher={teacher} />
    </>
  );
}
