import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { BrandLogo } from "@/components/app/brand-logo";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-[#fbfbfa] p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex items-center justify-center gap-3">
          <BrandLogo size="sm" />
          <span className="text-xl font-semibold">乾元科技</span>
        </div>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
