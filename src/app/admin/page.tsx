import { createCategoryAction, createTagAction } from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireStaffUser } from "@/lib/auth";
import { getAdminDashboard } from "@/lib/admin";

export default async function AdminPage() {
  const user = await requireStaffUser();
  const data = await getAdminDashboard(user);

  return (
    <div className="space-y-8">
      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Users", data.counts.userCount],
          ["Topics", data.counts.topicCount],
          ["Posts", data.counts.postCount],
          ["Open Flags", data.counts.flagCount],
        ].map(([label, value]) => (
          <article
            key={String(label)}
            className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
          >
            <div className="text-sm text-slate-500">{label}</div>
            <div className="mt-2 text-4xl font-black text-slate-950">{value}</div>
          </article>
        ))}
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <article className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Create Category</h2>
          <form action={createCategoryAction} className="mt-5 space-y-4">
            <input name="name" placeholder="Category name" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <input name="slug" placeholder="category-slug" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <textarea name="description" rows={4} placeholder="Description" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <select name="visibility" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3">
              <option value="PUBLIC">Public</option>
              <option value="MEMBERS">Members</option>
              <option value="PRIVATE">Private</option>
            </select>
            <div className="grid gap-4 sm:grid-cols-3">
              <input name="color" defaultValue="#14532d" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
              <input name="minTrustLevelToPost" defaultValue="0" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
              <input name="requireTagCount" defaultValue="0" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            </div>
            <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
              Save Category
            </SubmitButton>
          </form>
        </article>

        <article className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Create Tag</h2>
          <form action={createTagAction} className="mt-5 space-y-4">
            <input name="name" placeholder="Tag name" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <input name="slug" placeholder="tag-slug" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <textarea name="description" rows={4} placeholder="Description" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <input name="color" defaultValue="#0f766e" className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3" />
            <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
              Save Tag
            </SubmitButton>
          </form>
        </article>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <article className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Recent Users</h2>
          <div className="mt-5 space-y-3">
            {data.recentUsers.map((recentUser) => (
              <div key={recentUser.id} className="rounded-[1.5rem] bg-slate-50 px-4 py-3">
                <div className="font-semibold text-slate-900">
                  {recentUser.displayName || recentUser.username}
                </div>
                <div className="text-sm text-slate-500">
                  Trust {recentUser.trustLevelLevel} •{" "}
                  {recentUser.roles.map(({ role }) => role.name).join(", ")}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Audit History</h2>
          <div className="mt-5 space-y-3">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="rounded-[1.5rem] bg-slate-50 px-4 py-3">
                <div className="font-semibold text-slate-900">{log.action}</div>
                <div className="text-sm text-slate-500">
                  {log.entityType} • {log.actor?.displayName || log.actor?.username || "system"}
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
