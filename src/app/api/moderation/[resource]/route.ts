import { NextRequest } from "next/server";

import { getModerationQueue, performModerationAction } from "@/lib/moderation";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  const { resource } = await context.params;

  try {
    const user = await requireApiUser();
    if (resource !== "queue") {
      return fail("Not found.", 404);
    }
    return ok({ queue: await getModerationQueue(user) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  const { resource } = await context.params;

  try {
    const user = await requireApiUser();
    if (resource !== "actions") {
      return fail("Not found.", 404);
    }
    return ok({ action: await performModerationAction(user, await request.json()) });
  } catch (error) {
    return fail(error);
  }
}
