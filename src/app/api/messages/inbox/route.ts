import { getInbox } from "@/lib/messages";
import { requireApiUser, fail, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireApiUser();
    return ok({ inbox: await getInbox(user) });
  } catch (error) {
    return fail(error, 401);
  }
}
