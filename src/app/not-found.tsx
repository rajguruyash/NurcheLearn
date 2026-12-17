import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium text-primary">404</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">We could not find that page</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          It may have been removed, or it may not be something you have access to.
        </p>
        <Link href="/" className={`${buttonVariants({ size: "lg" })} mt-5`}>
          Back to my dashboard
        </Link>
      </div>
    </div>
  );
}
