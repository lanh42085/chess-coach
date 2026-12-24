import Link from "next/link";
import { strings } from "@/lib/strings";

interface OptionCardProps {
  icon: string;
  title: string;
  description: string;
  /** Where the card leads. Leave out for a feature that is not built yet. */
  href?: string;
  /** Short bullet points shown under the description. */
  points?: readonly string[];
}

const base = "relative flex flex-col rounded-xl border border-line bg-surface p-6";

/** A big clickable choice. Without `href` it is shown as "Coming soon". */
export function OptionCard({ icon, title, description, href, points }: OptionCardProps) {
  const body = (
    <>
      <span aria-hidden className="text-4xl">
        {icon}
      </span>
      <h2 className="mt-4 text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-muted">{description}</p>
      {points && (
        <ul className="mt-3 list-disc pl-5 text-sm text-muted">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
    </>
  );

  if (!href) {
    return (
      <div className={`${base} opacity-60`}>
        <span className="absolute right-4 top-4 rounded bg-line px-2 py-1 text-xs font-medium">
          {strings.comingSoon}
        </span>
        {body}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={`${base} transition hover:border-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
    >
      {body}
    </Link>
  );
}
