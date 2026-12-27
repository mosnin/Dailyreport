import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { ArrowUpRight, ArrowDown, ArrowRight, Layers3 } from "lucide-react";
import Image from "next/image";
import Walkthrough from "./Walkthrough";
import "./welcome.css";

const steps = [
  {
    title: "Write a daily report",
    text: "What did you work on? What will you do tomorrow? Start with those two questions and add your own as you go.",
    link: "Try the report editor",
    href: "/explore/report#example-report",
  },
  {
    title: "Track your progress",
    text: "Choose a goal, a unit and a target. Log minutes of practice or chapters read, then look back at the week.",
    link: "Build a sample tracker",
    href: "/explore/report#builder",
  },
  {
    title: "Map what you know",
    text: "Build a curriculum in Applied IQ. Follow the links between ideas and test yourself on a problem you haven’t seen before.",
    link: "Explore a sample graph",
    href: "/explore",
  },
];

const questions = [
  ["Can I try it before signing up?",
    "Yes. The sample report and curriculum use fictional records. You can try the editor, change a tracker’s target or explore the graph. Sample answers reset when you reload."],
  ["Where are my previous reports?",
    "Sign in with the email you used for Reports. Open Calendar to revisit an entry by date, or Weekly report to review a week. You can edit a saved report at any time."],
  ["How does the life score work?",
    "Scored trackers with recent entries contribute to an average. That percentage maps to a score from 300 to 850. Notes, study time and assessment results stay separate."],
  ["How do I study with Applied IQ?",
    "Choose a field, start from a template or import a curriculum. Your agent can teach and assess a specific objective. You can review the evidence yourself. A journal entry alone never awards mastery."],
  ["What can an agent see?",
    "You choose access for each connection. Start with just the records your agent needs. You can review and revoke a connection at any time. Existing Applied IQ keys can only access your learning workspace."],
];

function Brand() {
  return <Link prefetch={false} href="/" className="brand"><Layers3 size={27} strokeWidth={2.5} /> Reports</Link>;
}

export function Welcome() {
  return (
    <div className={"welcome " + GeistSans.className}>
      <a href="#intro" className="skip">Skip to main content</a>
      <header>
        <Brand />
        <nav aria-label="Main">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#integrations">Agents</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div>
          <Link prefetch={false} href="/sign-in">Sign in</Link>
          <Link prefetch={false} className="primary" href="/sign-up">Get started <ArrowUpRight /></Link>
        </div>
      </header>
      <main>
        <section id="intro" aria-labelledby="intro-title">
          <div>
            <h1 id="intro-title">
              See the whole.<br />
              Prove what<br />
              you know.
            </h1>
            <p>
              Write a daily report, track your progress and map what you’ve learned with Applied IQ.
            </p>
            <div className="actions">
              <Link prefetch={false} className="primary" href="/sign-up?redirect_url=%2Freports%2Fdaily">
                Start a daily report <ArrowRight />
              </Link>
              <a href="#how-it-works">Try an example <ArrowDown /></a>
            </div>
          </div>
          <figure>
            <Image src="/feedback-loop.svg" alt="" width={620} height={600} unoptimized preload className="sculpt" />
            <figcaption>01　 /　 Systems thinking　 ·　 Feedback loops</figcaption>
          </figure>
        </section>
        <section id="how-it-works">
          <h2>What changed this week?</h2>
          <p>
            A journal tells you what you did. A tracker shows how often you did it.
            An assessment tells you whether you can use what you learned.
          </p>
          <div className="steps">
            {steps.map(({ title, text, link, href }, i) => (
              <div key={title}>
                <small>0{i + 1}</small>
                <h3>{title}</h3>
                <p>{text}</p>
                <a href={href}>{link} <ArrowUpRight /></a>
              </div>
            ))}
          </div>
        </section>
        <section id="product">
          <div>
            <h2>What counts as evidence?</h2>
            <p>Try a sample objective in Applied IQ. Choose an example to see how the evidence changes your assessment.</p>
            <a href="/explore">Explore the sample graph <ArrowUpRight /></a>
          </div>
          <Walkthrough />
        </section>
        <section id="integrations">
          <h2>Your agent.<br />One continuous record.</h2>
          <p>
            Connect an AI assistant through MCP. Ask it to help write today’s report,
            compare your last seven days of practice or quiz you on a gap in your curriculum.
          </p>
          <a href="/agents" className="primary">Connect an agent <ArrowUpRight /></a>
        </section>
        <section id="faq">
          <h2>Questions</h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <a href="/today">Open workspace <ArrowUpRight /></a>
      </footer>
    </div>
  );
}
