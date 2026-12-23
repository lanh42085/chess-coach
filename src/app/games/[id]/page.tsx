import { Suspense } from "react";
import { GameViewer } from "@/components/import/GameViewer";
import { strings } from "@/lib/strings";

export const metadata = { title: strings.gameView.title };

// The game itself lives in the visitor's browser, so this page is only a
// shell: the viewer fills it in once it can read the id and the storage.
export default function GamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-10">
      <Suspense fallback={null}>
        <GameViewer params={params} />
      </Suspense>
    </main>
  );
}
