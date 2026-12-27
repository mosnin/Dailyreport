"use client";

import Link from "next/link";
import Image from "next/image";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useTodayStatus } from "@/hooks/useTodayStatus";
import { Flame, Search } from "lucide-react";

export function Navbar() {
  const { convexUserId } = useConvexUser();
  const { totalDone, streak } = useTodayStatus(convexUserId);

  return (
    <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-black/30 backdrop-blur-xl">
      <Link href="/today" className="flex items-center">
        <Image
          src="/logo-dark.png"
          alt="Daily Report"
          width={1800}
          height={400}
          quality={100}
          priority
          className="h-5 w-auto"
        />
      </Link>

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Search Reports and Learn"
          className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-white"
          onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
        >
          <Search size={17} />
        </button>
        <nav aria-label="Workspace" className="q-switch">
          <Link aria-current="page" href="/today">
            Reports
          </Link>
          <a href="/learn">Learn</a>
        </nav>
      </div>
      {convexUserId && (
        <div className="hidden sm:flex items-center gap-2 text-xs font-medium">
          <span className="px-2 py-1 rounded-full bg-white/10 text-muted-foreground numeral">
            {totalDone} done
          </span>
          {streak > 0 && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/15 text-primary">
              <Flame className="w-3 h-3" />
              <span className="numeral">{streak}</span>
            </span>
          )}
        </div>
      )}
    </header>
  );
}
