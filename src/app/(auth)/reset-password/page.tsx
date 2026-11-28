import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { ResetPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  await requireUser("/reset-password");
  return <ResetPasswordForm />;
}
