import { auth } from "@/auth";
import { ensureTeacher } from "@/lib/store";
import type { Teacher } from "@/lib/types";

/**
 * Resolve the signed-in teacher and ensure their store record exists.
 *
 * Returns `null` when there is no authenticated session. The display name falls
 * back to the email local part when Auth.js did not provide a name.
 */
export async function getCurrentTeacher(): Promise<Teacher | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  return ensureTeacher({
    email,
    name: session.user?.name || email.split("@")[0],
  });
}
