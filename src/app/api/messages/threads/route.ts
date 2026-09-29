import { NextRequest } from "next/server";

import { createPrivateThread } from "@/lib/messages";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function POST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const thread = await createPrivateThread(user, await request.json());
    return ok({ thread }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
