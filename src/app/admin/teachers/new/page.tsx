import { PageHeader } from "@/components/app/page-header";
import { TeacherForm } from "../teacher-form";

export const metadata = { title: "Add teacher" };

export default function NewTeacherPage() {
  return (
    <>
      <PageHeader title="Add a teacher" description="They can sign in with an emailed code (use an address they can open) and, if you set one, a password." />
      <TeacherForm />
    </>
  );
}
