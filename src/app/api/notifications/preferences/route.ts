import { NextRequest } from "next/server";

import { updateNotificationPreferences } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const preferences = await updateNotificationPreferences(user, await request.json());
    return ok({ preferences });
  } catch (error) {
    return fail(error);
  }
}
