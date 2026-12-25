"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { clearSavedComments } from "@/lib/llm/client";
import { clearStoredGames, readStoredGames } from "@/lib/storage/games";
import { pushGames } from "@/lib/storage/remote";
import { strings } from "@/lib/strings";

const s = strings.auth;
const SYNCED_KEY = "chess-coach:synced-user";

/** Top-right corner: "Sign in" for a guest, name and "Sign out" otherwise. */
export function UserMenu() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const userId = user?.id;

  // Right after signing in, copy the games this browser collected as a guest
  // into the account. sessionStorage remembers that it was done, so it runs
  // once per browser tab, not on every page.
  useEffect(() => {
    if (!userId) return;
    try {
      if (window.sessionStorage.getItem(SYNCED_KEY) === userId) return;
    } catch {
      return;
    }
    void pushGames(readStoredGames()).then((saved) => {
      if (saved) window.sessionStorage.setItem(SYNCED_KEY, userId);
    });
  }, [userId]);

  const signOut = async () => {
    await authClient.signOut();
    // On a shared computer the next person must not inherit these games.
    clearStoredGames();
    clearSavedComments();
    window.sessionStorage.removeItem(SYNCED_KEY);
    router.push("/");
    router.refresh();
  };

  if (isPending) return <span className="h-9" aria-hidden />;

  if (!user) {
    return (
      <Link
        href="/auth/sign-in"
        className="rounded-md border border-line px-3 py-1.5 text-sm font-medium transition hover:border-accent"
      >
        {s.signIn}
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted">{user.name || user.email}</span>
      <button
        type="button"
        onClick={signOut}
        className="rounded-md border border-line px-3 py-1.5 font-medium transition hover:border-accent"
      >
        {s.signOut}
      </button>
    </div>
  );
}
