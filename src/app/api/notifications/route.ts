import { NextRequest } from "next/server";

import { getNotifications, markNotification } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireApiUser();
    return ok({ notifications: await getNotifications(user) });
  } catch (error) {
    return fail(error, 401);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    await markNotification(user, String(body.notificationId ?? ""), Boolean(body.read));
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
