import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { WorkspacePreview } from "@/components/landing/WorkspacePreview";
import { FAQ } from "@/components/landing/FAQ";
import { HyperspeedHero } from "@/components/HyperspeedHero";

const FAQS = [
  {
    question: "What goes in a daily report?",
    answer:
      "Seven prompts cover what you did, who you met, what you wanted to accomplish, what took energy, open problems, affirmations and a plan for tomorrow.",
  },
  {
    question: "What can I customize?",
    answer:
      "Choose graph or list, decide which sections appear, change the order and pick a starting item. Layout settings live in this browser. Build your own trackers with fields, units, targets and weights, or let AI suggest a draft for you to edit.",
  },
  {
    question: "How does the life score work?",
    answer:
      "Each scored tracker contributes its current percentage to an average. A 0% average maps to 300 and 100% maps to 850. Unscored notes and curriculum results stay separate.",
  },
  {
    question: "How does Learn work?",
    answer:
      "Learn is your curriculum workspace, powered by Applied IQ. You choose a subject and map it from systems to objectives. Work with an AI agent over MCP or the command line, then review its assessments and the evidence you’ve accepted.",
  },
  {
    question: "What gets shared with an agent?",
    answer:
      "Learn uses a separate, scoped access key for each agent. That key grants access to curriculum data within its scope. It does not give the agent access to your Reports journal or trackers. Revoke keys from Agents & CLI.",
  },
  {
    question: "Can I try it first?",
    answer:
      "Yes. The sample workspace lets you explore both areas without an account. Its fictional entries are separate from your own workspace.",
  },
];

export default async function LandingPage() {
  const { userId } = await auth();
  if (userId) redirect("/today");

  return (
    <div className="min-h-screen bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      {/* ── Pill Header ────────────────────────────────────────────── */}
      <header className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
        <nav className="pointer-events-auto flex items-center gap-1 rounded-full border border-neutral-200 dark:border-white/10 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md px-2 py-2 shadow-sm shadow-black/5">
          <Link href="/" className="flex items-center px-3 mr-0.5">
            <Image
              src="/logo-light.png"
              alt="DailyReport"
              width={1800}
              height={400}
              quality={100}
              className="h-5 w-auto dark:hidden"
              priority
            />
            <Image
              src="/logo-dark.png"
              alt="DailyReport"
              width={1800}
              height={400}
              quality={100}
              className="h-5 w-auto hidden dark:block"
              priority
            />
          </Link>

          <div className="h-4 w-px bg-neutral-200 dark:bg-white/10 mx-0.5" />

          <div className="hidden sm:flex items-center gap-0.5">
            <a
              href="#how-it-works"
              className="px-3 py-1.5 text-sm text-neutral-300 hover:text-white rounded-full transition-colors"
            >
              How it works
            </a>
            <a
              href="/explore/learn"
              className="px-3 py-1.5 text-sm text-neutral-400 hover:text-white rounded-full transition-colors"
            >
              Learn
            </a>
            <a
              href="#faq"
              className="px-3 py-1.5 text-sm text-neutral-300 hover:text-white rounded-full transition-colors"
            >
              FAQ
            </a>
          </div>

          <div className="hidden sm:block h-4 w-px bg-neutral-200 dark:bg-white/10 mx-0.5" />

          <div className="flex items-center gap-1">
            <Link
              href="/sign-in"
              className="px-3 py-1.5 text-sm text-neutral-300 hover:text-white rounded-full transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/sign-up"
              className="px-4 py-1.5 text-sm font-medium rounded-full bg-brand-blue hover:opacity-90 text-slate-950 transition-opacity"
            >
              Start free
            </Link>
          </div>
        </nav>
      </header>

      {/* ── Hero ───────────────────────────────────────────────────── */}
      <section className="relative min-h-[92vh] flex items-center justify-center pt-40 pb-32 px-6 text-center overflow-hidden bg-black">
        {/* Hyperspeed animated background */}
        <HyperspeedHero />

        <div className="max-w-5xl mx-auto relative z-10">
          <h1 className="font-heading text-[clamp(2.8rem,8vw,4.65rem)] font-semibold tracking-[-.055em] leading-[1.03] mb-6 text-white text-balance drop-shadow-lg">
            Measure your whole life.
            <br />
            <span className="text-brand-blue">Every day.</span>
          </h1>

          <p className="text-base sm:text-lg text-neutral-200 leading-relaxed max-w-md text-balance drop-shadow-lg mx-auto mb-10">
            Write your daily report, build your own trackers and map what you’ve mastered with Applied IQ.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-brand-blue hover:opacity-90 text-slate-950 font-medium text-sm transition-opacity shadow-lg shadow-brand-blue/25"
            >
              Start for free
            </Link>
            <Link
              href="/explore"
              className="inline-flex items-center px-5 py-3 rounded-full border border-white/20 bg-neutral-950/65 backdrop-blur-md hover:bg-neutral-900 text-neutral-100 font-medium text-sm transition-colors"
            >
              Try a sample
            </Link>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="px-5 py-16 md:py-28 max-w-6xl mx-auto">
        <WorkspacePreview />
      </section>

      {/* ── FAQ ────────────────────────────────────────────────────── */}
      <section id="faq" className="px-6 py-24 bg-neutral-50 dark:bg-[#0d0d12]">
        <div className="max-w-2xl mx-auto">
          <div className="mb-12 text-center">
            <h2 className="font-heading text-3xl font-semibold tracking-tight mb-3">Questions</h2>
          </div>
          <FAQ items={FAQS} />
        </div>
      </section>

      {/* ── Pill Footer ────────────────────────────────────────────── */}
      <footer className="py-10 px-4 flex justify-center">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-full border border-neutral-200 dark:border-white/8 bg-neutral-50 dark:bg-neutral-900 px-7 py-3.5">
          <Image
            src="/logo-light.png"
            alt="DailyReport"
            width={1800}
            height={400}
            quality={100}
            className="h-5 w-auto dark:hidden"
          />
          <Image
            src="/logo-dark.png"
            alt="DailyReport"
            width={1800}
            height={400}
            quality={100}
            className="h-5 w-auto hidden dark:block"
          />
          <div className="hidden sm:block h-3.5 w-px bg-neutral-300 dark:bg-white/10" />
          <div className="flex items-center gap-4 text-xs text-neutral-400 dark:text-neutral-500">
            <Link
              href="/sign-in"
              className="hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/sign-up"
              className="hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors"
            >
              Sign up
            </Link>
            <a
              href="#how-it-works"
              className="hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors"
            >
              How it works
            </a>
            <a href="#faq" className="hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors">
              FAQ
            </a>
            <span className="text-neutral-300 dark:text-neutral-700">
              © {new Date().getFullYear()} reports.quest
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
