import Link from "next/link";

import { registerAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export default function RegisterPage() {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[2.5rem] border border-black/10 bg-white/90 p-8 shadow-sm shadow-emerald-950/5">
      <div className="mb-6">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">Sign Up</div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Create a community-ready account
        </h1>
      </div>
      <form action={registerAction} className="space-y-4">
        <input
          name="displayName"
          placeholder="Display name"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <input
          name="username"
          placeholder="Username"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <input
          name="email"
          type="email"
          placeholder="Email"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
        />
        <SubmitButton className="w-full rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
          Create Account
        </SubmitButton>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        You’ll get a verification link immediately in this local demo flow.
      </p>
      <div className="mt-3 text-sm text-slate-600">
        Already a member? <Link href="/login" className="font-semibold text-emerald-800">Log in</Link>
      </div>
    </div>
  );
}
