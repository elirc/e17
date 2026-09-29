import { forgotPasswordAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[2.5rem] border border-black/10 bg-white/90 p-8 shadow-sm shadow-emerald-950/5">
      <div className="mb-6">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
          Password Reset
        </div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Request a reset link
        </h1>
      </div>
      <form action={forgotPasswordAction} className="space-y-4">
        <input
          name="email"
          type="email"
          placeholder="you@example.com"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <SubmitButton className="w-full rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
          Send Reset Link
        </SubmitButton>
      </form>
    </div>
  );
}
