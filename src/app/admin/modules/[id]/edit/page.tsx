import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { PageHeader } from "@/components/app/page-header";
import { getModule } from "@/lib/data/queries";
import { ModuleForm } from "../../module-form";

export const metadata = { title: "Edit module" };

export default async function EditModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const m = await getModule(id);
  if (!m) notFound();
  return (
    <>
      <PageHeader title={`Edit: ${m.title}`} />
      <ModuleForm module={m} />
    </>
  );
}
