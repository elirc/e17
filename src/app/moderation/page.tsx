import { performModerationActionAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { getModerationQueue } from "@/lib/moderation";

export default async function ModerationPage() {
  const user = await requireUser();
  const flags = await getModerationQueue(user);

  return (
    <div className="space-y-6">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
          Moderation Queue
        </div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Review flags and take action safely
        </h1>
      </section>
      {flags.map((flag) => (
        <article
          key={flag.id}
          className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
        >
          <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            {flag.reasonCode}
          </div>
          <h2 className="text-lg font-semibold text-slate-950">
            Reported by {flag.reporter.displayName || flag.reporter.username}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{flag.details || "No extra details provided."}</p>
          {flag.post ? (
            <div className="mt-4 rounded-[1.25rem] bg-slate-50 p-4 text-sm text-slate-700">
              {flag.post.contentMarkdown}
            </div>
          ) : null}
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <form action={performModerationActionAction} className="space-y-3 rounded-[1.5rem] bg-slate-50 p-4">
              <input type="hidden" name="flagId" value={flag.id} />
              <input type="hidden" name="targetType" value="post" />
              <input type="hidden" name="targetId" value={flag.postId || ""} />
              <input type="hidden" name="actionType" value="HIDE_POST" />
              <input type="hidden" name="reason" value="Hidden from moderation queue." />
              <SubmitButton className="w-full rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                Hide Post
              </SubmitButton>
            </form>
            <form action={performModerationActionAction} className="space-y-3 rounded-[1.5rem] bg-slate-50 p-4">
              <input type="hidden" name="flagId" value={flag.id} />
              <input type="hidden" name="targetType" value="post" />
              <input type="hidden" name="targetId" value={flag.postId || ""} />
              <input type="hidden" name="actionType" value="DELETE_POST" />
              <input type="hidden" name="reason" value="Deleted from moderation queue." />
              <SubmitButton className="w-full rounded-full bg-rose-700 px-4 py-2 text-sm font-semibold text-white">
                Delete Post
              </SubmitButton>
            </form>
            {flag.post ? (
              <form action={performModerationActionAction} className="space-y-3 rounded-[1.5rem] bg-slate-50 p-4">
                <input type="hidden" name="flagId" value={flag.id} />
                <input type="hidden" name="targetType" value="user" />
                <input type="hidden" name="targetId" value={flag.post.authorId} />
                <input type="hidden" name="actionType" value="SILENCE_USER" />
                <input type="hidden" name="reason" value="Temporarily silenced from moderation queue." />
                <SubmitButton className="w-full rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white">
                  Silence Author
                </SubmitButton>
              </form>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
