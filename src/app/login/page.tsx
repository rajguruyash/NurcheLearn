import { redirect } from "next/navigation";
import { Logo } from "@/components/app/logo";
import { getCurrentProfile, homePathFor } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect(homePathFor(profile.role));
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-between bg-[#14532d] p-10 text-white max-lg:hidden">
        <Logo size={88} withName={false} />
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            Teachers who guide, ready before the first live class.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/75">
            Nurche Learn keeps teacher training in one place: modules, assignments, and the notes teachers write when they
            finish. Think independently. Express confidently. Participate actively.
          </p>
        </div>
        <p className="text-xs text-white/60">Internal tool for Nurche · Future-ready skills. For everyday life.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo size={56} />
          </div>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
