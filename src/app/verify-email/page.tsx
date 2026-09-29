import Link from "next/link";

import { verifyEmail } from "@/lib/auth";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  let success = false;
  let error = "";

  if (token) {
    try {
      await verifyEmail(token);
      success = true;
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Verification failed.";
    }
  } else {
    error = "No verification token was provided.";
  }

  return (
    <div className="mx-auto w-full max-w-xl rounded-[2.5rem] border border-black/10 bg-white/90 p-8 shadow-sm shadow-emerald-950/5">
      <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
        Email Verification
      </div>
      <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
        {success ? "Your email is verified" : "Verification problem"}
      </h1>
      <p className="mt-4 text-slate-600">
        {success
          ? "You can now participate with normal member capabilities."
          : error}
      </p>
      <Link
        href={success ? "/" : "/login"}
        className="mt-6 inline-flex rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white"
      >
        Continue
      </Link>
    </div>
  );
}
