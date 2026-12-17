import { PageHeader } from "@/components/app/page-header";
import { ModuleForm } from "../module-form";

export const metadata = { title: "New module" };

export default function NewModulePage() {
  return (
    <>
      <PageHeader title="Create a training module" description="Title, description and text content are required. Resource links are optional." />
      <ModuleForm />
    </>
  );
}
