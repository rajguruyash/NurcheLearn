import { PageHeader } from "@/components/app/page-header";
import { TeacherForm } from "../teacher-form";

export const metadata = { title: "Add teacher" };

export default function NewTeacherPage() {
  return (
    <>
      <PageHeader title="Add a teacher" description="They will sign in with an emailed code, so use an address they can open." />
      <TeacherForm />
    </>
  );
}
