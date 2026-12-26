import Link from "next/link";
import { ComputerGame } from "@/components/play/ComputerGame";
import { strings } from "@/lib/strings";

const s = strings.play.vsComputer;

export const metadata = { title: s.title };

export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{s.title}</h1>
      <ComputerGame />
      <Link href="/play" className="text-accent underline underline-offset-4">
        {s.back}
      </Link>
    </main>
  );
}
