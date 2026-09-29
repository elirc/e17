import { notFound } from "next/navigation";

import { sendMessageAction } from "@/app/actions";
import { Markdown } from "@/lib/markdown";
import { requireUser } from "@/lib/auth";
import { getThread } from "@/lib/messages";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function MessageThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  const user = await requireUser();
  const thread = await getThread(user, threadId);

  if (!thread) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
          Message Thread
        </div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          {thread.subject || "Direct conversation"}
        </h1>
      </section>

      <section className="space-y-4">
        {thread.messages.map((message) => (
          <article
            key={message.id}
            className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
          >
            <div className="mb-3 text-sm font-semibold text-slate-700">
              {message.sender.displayName || message.sender.username}
            </div>
            <Markdown content={message.body} />
          </article>
        ))}
      </section>

      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <form action={sendMessageAction} className="space-y-4">
          <input type="hidden" name="threadId" value={thread.id} />
          <textarea
            name="body"
            rows={6}
            placeholder="Write a reply"
            className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
          />
          <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
            Send Message
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
