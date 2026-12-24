import Link from "next/link";
import { OptionCard } from "@/components/OptionCard";
import { strings } from "@/lib/strings";

const s = strings.coach;

export const metadata = { title: s.title };

export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{s.title}</h1>
        <p className="mt-2 text-muted">{s.intro}</p>
      </header>
      <div className="grid w-full max-w-3xl grid-cols-2 gap-6">
        <OptionCard icon="♞" href="/import" {...s.review} />
        {/* No href yet: exercises come after game review works. */}
        <OptionCard icon="♛" {...s.exercises} />
      </div>
      <Link href="/" className="text-accent underline underline-offset-4">
        {strings.backHome}
      </Link>
    </main>
  );
}
