import Link from "next/link";
import { strings } from "@/lib/strings";

// The two paths a visitor can take from the first screen.
const paths = [
  { href: "/learn", icon: "♙", ...strings.home.beginner },
  { href: "/import", icon: "♞", ...strings.home.experienced },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-16">
      <header className="text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">
          {strings.appName}
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          {strings.home.question}
        </h1>
      </header>

      <div className="grid w-full max-w-2xl grid-cols-2 gap-6">
        {paths.map((path) => (
          <Link
            key={path.href}
            href={path.href}
            className="rounded-xl border border-line bg-surface p-6 transition hover:border-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span aria-hidden className="text-4xl">
              {path.icon}
            </span>
            <h2 className="mt-4 text-xl font-semibold">{path.title}</h2>
            <p className="mt-2 text-muted">{path.description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
