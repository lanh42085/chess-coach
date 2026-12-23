import Link from "next/link";
import { ImportForm } from "@/components/import/ImportForm";
import { strings } from "@/lib/strings";

export const metadata = { title: strings.importGames.title };

export default function ImportPage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          {strings.importGames.title}
        </h1>
        <p className="mt-2 text-muted">{strings.importGames.intro}</p>
      </header>
      <ImportForm />
      <Link href="/" className="text-accent underline underline-offset-4">
        {strings.backHome}
      </Link>
    </main>
  );
}
