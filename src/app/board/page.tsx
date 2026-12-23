import { GameBoard } from "@/components/board/GameBoard";
import { strings } from "@/lib/strings";

export const metadata = { title: strings.board.title };

export default function BoardPage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        {strings.board.title}
      </h1>
      <GameBoard />
    </main>
  );
}
