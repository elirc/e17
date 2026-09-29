import { NextRequest } from "next/server";

import { deletePost, editPost } from "@/lib/forum-core";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const user = await requireApiUser();
    await editPost(user, { postId: id, ...(await request.json()) });
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const user = await requireApiUser();
    await deletePost(user, id);
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
