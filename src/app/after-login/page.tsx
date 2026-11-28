import { redirect } from "next/navigation";
import { homePathForUser, requireUser } from "@/server/auth";

/** Sends a freshly signed-in user to the right place (agency app, client portal or onboarding). */
export default async function AfterLoginPage() {
  await requireUser();
  redirect(await homePathForUser());
}
