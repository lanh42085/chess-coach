import { OptionCard } from "@/components/OptionCard";
import { strings } from "@/lib/strings";

const s = strings.home;

// First screen: play at the top, the two coaching paths underneath.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center gap-10 px-6 py-12">
      <div className="flex w-full max-w-2xl flex-col gap-10">
        <OptionCard icon="♔" href="/play" {...s.play} />

        <section className="flex flex-col gap-4">
          <header>
            <h1 className="text-2xl font-semibold tracking-tight">{s.coachHeading}</h1>
            <p className="mt-1 text-muted">{s.coachIntro}</p>
          </header>
          <div className="grid grid-cols-2 gap-6">
            <OptionCard icon="♙" href="/learn" {...s.beginner} />
            <OptionCard icon="♞" href="/coach" {...s.experienced} />
          </div>
        </section>
      </div>
    </main>
  );
}
