import Link from "next/link";

import { loginAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[2.5rem] border border-black/10 bg-white/90 p-8 shadow-sm shadow-emerald-950/5">
      <div className="mb-6">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">Login</div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Welcome back to Pulse Forum
        </h1>
      </div>
      <form action={loginAction} className="space-y-4">
        <input
          name="identifier"
          placeholder="Email or username"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <SubmitButton className="w-full rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
          Log In
        </SubmitButton>
      </form>
      <div className="mt-6 flex justify-between text-sm text-slate-600">
        <Link href="/forgot-password">Forgot password?</Link>
        <Link href="/register">Create account</Link>
      </div>
    </div>
  );
}
