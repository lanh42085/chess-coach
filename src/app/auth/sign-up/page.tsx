import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: strings.auth.signUpTitle };

export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-16">
      <AuthForm mode="sign-up" />
    </main>
  );
}
