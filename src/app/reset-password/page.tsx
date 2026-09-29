import { resetPasswordAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <div className="mx-auto w-full max-w-xl rounded-[2.5rem] border border-black/10 bg-white/90 p-8 shadow-sm shadow-emerald-950/5">
      <div className="mb-6">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
          Reset Password
        </div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Choose a new password
        </h1>
      </div>
      <form action={resetPasswordAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <input
          name="password"
          type="password"
          placeholder="New password"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <SubmitButton className="w-full rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
          Update Password
        </SubmitButton>
      </form>
    </div>
  );
}
