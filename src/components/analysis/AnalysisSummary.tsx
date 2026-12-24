import type { ClassCounts } from "@/lib/analysis/classify";
import type { MoveClass } from "@/lib/analysis/types";
import { strings } from "@/lib/strings";

const s = strings.analysis;
const ROWS: { key: MoveClass; className: string }[] = [
  { key: "best", className: "text-accent" },
  { key: "good", className: "" },
  { key: "inaccuracy", className: "text-inaccuracy" },
  { key: "mistake", className: "text-mistake" },
  { key: "blunder", className: "text-danger" },
];

/** How many moves of each quality both sides played. */
export function AnalysisSummary({ counts }: { counts: { white: ClassCounts; black: ClassCounts } }) {
  return (
    <table className="w-full text-sm">
      <caption className="pb-1 text-left font-semibold">{s.summary.heading}</caption>
      <thead>
        <tr className="text-muted">
          <th className="text-left font-normal" />
          <th className="w-16 text-right font-normal">{s.summary.white}</th>
          <th className="w-16 text-right font-normal">{s.summary.black}</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr key={row.key}>
            <th scope="row" className={`text-left font-medium ${row.className}`}>
              {s.classes[row.key]}
            </th>
            <td className="text-right tabular-nums">{counts.white[row.key]}</td>
            <td className="text-right tabular-nums">{counts.black[row.key]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
