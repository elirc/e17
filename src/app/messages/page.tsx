import Link from "next/link";

import { createThreadAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { getInbox } from "@/lib/messages";

export default async function MessagesPage() {
  const user = await requireUser();
  const inbox = await getInbox(user);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr]">
      <section className="space-y-4">
        <h1 className="text-3xl font-black tracking-tight text-slate-950">Inbox</h1>
        {inbox.map((thread) => (
          <Link
            key={thread.id}
            href={`/messages/${thread.id}`}
            className="block rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
          >
            <div className="text-lg font-semibold text-slate-950">
              {thread.subject || "Direct conversation"}
            </div>
            <div className="mt-2 text-sm text-slate-600">
              {thread.participants
                .filter((participant) => participant.userId !== user.id)
                .map((participant) => participant.user.displayName || participant.user.username)
                .join(", ")}
            </div>
            <div className="mt-3 text-sm text-slate-500">
              {thread.messages[0]?.body || "No messages yet."}
            </div>
          </Link>
        ))}
      </section>

      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Start a Message</h2>
        <p className="mt-2 text-sm text-slate-600">
          Enter participant user IDs separated by commas for this local MVP.
        </p>
        <form action={createThreadAction} className="mt-5 space-y-4">
          <input
            name="subject"
            placeholder="Subject"
            className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
          />
          <input
            name="participantIds"
            placeholder="userId-1, userId-2"
            className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
          />
          <textarea
            name="body"
            rows={7}
            placeholder="Write the opening private message."
            className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
          />
          <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
            Create Thread
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
