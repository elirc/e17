import { NextRequest } from "next/server";

import { getThread, sendMessage } from "@/lib/messages";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const user = await requireApiUser();
    const thread = await getThread(user, id);
    if (!thread) {
      return fail("Thread not found.", 404);
    }
    return ok({ thread });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const user = await requireApiUser();
    const body = await request.json();
    const message = await sendMessage(user, {
      threadId: id,
      body: body.body,
    });
    return ok({ message }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
