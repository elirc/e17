import { markNotificationAction, updateNotificationPreferencesAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { getNotifications } from "@/lib/forum-core";

export default async function NotificationsPage() {
  const user = await requireUser();
  const notifications = await getNotifications(user);
  const prefs = user.preferences;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="space-y-4">
        <h1 className="text-3xl font-black tracking-tight text-slate-950">Notifications</h1>
        {notifications.map((notification) => (
          <article
            key={notification.id}
            className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <div className="text-sm font-semibold text-emerald-800">
                {notification.type.replaceAll("_", " ")}
              </div>
              {!notification.readAt ? (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                  New
                </span>
              ) : null}
            </div>
            <h2 className="text-lg font-semibold text-slate-950">{notification.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{notification.body}</p>
            <div className="mt-4 flex gap-3">
              <a href={notification.link} className="text-sm font-semibold text-emerald-800">
                Open
              </a>
              <form action={markNotificationAction}>
                <input type="hidden" name="notificationId" value={notification.id} />
                <input type="hidden" name="read" value={notification.readAt ? "" : "true"} />
                <button className="text-sm font-semibold text-slate-600">
                  {notification.readAt ? "Mark unread" : "Mark read"}
                </button>
              </form>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">
          Notification Preferences
        </h2>
        <form action={updateNotificationPreferencesAction} className="mt-5 space-y-4">
          {[
            ["notifyOnReply", "Replies", prefs?.notifyOnReply ?? true],
            ["notifyOnMention", "Mentions", prefs?.notifyOnMention ?? true],
            ["notifyOnLike", "Likes", prefs?.notifyOnLike ?? true],
            ["notifyOnPrivateMessage", "Private messages", prefs?.notifyOnPrivateMessage ?? true],
            [
              "notifyOnModeratorAction",
              "Moderator actions",
              prefs?.notifyOnModeratorAction ?? true,
            ],
            ["emailDigestEnabled", "Email digests", prefs?.emailDigestEnabled ?? false],
          ].map(([key, label, checked]) => (
            <label key={String(key)} className="flex items-center gap-3 rounded-[1.25rem] bg-slate-50 px-4 py-3">
              <input type="checkbox" name={String(key)} defaultChecked={Boolean(checked)} />
              <span className="text-sm font-medium text-slate-700">{label}</span>
            </label>
          ))}
          <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
            Save Preferences
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
