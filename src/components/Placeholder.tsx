import Link from "next/link";
import { strings } from "@/lib/strings";

// Temporary page body for routes whose real content arrives in a later milestone.
export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted">{text}</p>
      <Link href="/" className="mt-4 text-accent underline underline-offset-4">
        {strings.backHome}
      </Link>
    </main>
  );
}
