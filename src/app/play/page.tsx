import Link from "next/link";
import { OptionCard } from "@/components/OptionCard";
import { strings } from "@/lib/strings";

const s = strings.play;

export const metadata = { title: s.title };

export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">{s.title}</h1>
        <p className="mt-2 text-muted">{s.intro}</p>
      </header>
      <div className="grid w-full max-w-3xl grid-cols-3 gap-6">
        {/* No href yet: online play is phase 2, the computer opponent is M6. */}
        <OptionCard icon="♟" {...s.person} />
        <OptionCard icon="♜" {...s.computer} />
        <OptionCard icon="♗" href="/board" {...s.freeBoard} />
      </div>
      <Link href="/" className="text-accent underline underline-offset-4">
        {strings.backHome}
      </Link>
    </main>
  );
}
