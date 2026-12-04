import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Entry route: send signed-in teachers to the dashboard and everyone else to
 * the login page.
 */
export default async function RootPage() {
  const session = await auth();
  redirect(session?.user?.email ? "/home" : "/login");
}
