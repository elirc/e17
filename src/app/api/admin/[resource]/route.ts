import { getAdminDashboard } from "@/lib/admin";
import { requireApiUser, fail, ok, serializeUser } from "@/lib/api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ resource: string }> },
) {
  const { resource } = await context.params;

  try {
    const user = await requireApiUser();
    const dashboard = await getAdminDashboard(user);

    if (resource === "users") {
      return ok({ users: dashboard.recentUsers.map(serializeUser) });
    }
    if (resource === "settings") {
      return ok({ settings: dashboard.settings });
    }
    if (resource === "reports") {
      return ok({ reports: dashboard.counts });
    }
    if (resource === "audit-history") {
      return ok({ auditLogs: dashboard.auditLogs });
    }

    return fail("Not found.", 404);
  } catch (error) {
    return fail(error);
  }
}
