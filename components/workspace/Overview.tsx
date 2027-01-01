"use client";

import Link from "next/link";
import { useState, type ReactElement } from "react";
import { format, parseISO, subDays } from "date-fns";
import type { Progress } from "@/lib/progress";
import { Meter } from "@/components/charts/Meter";
import { Picker } from "@/components/ui/fields";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { LineTrend } from "@/components/charts/Charts";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Check, CircleCheck, EditBook, Flag, Library,
  LineChart, Medal, NotebookPen, PenLine, Plug,
} from "@/components/icons";
import type { Item } from "@/lib/desk";

type Props = {
  day: string;
  progress?: Progress | null;
  items:Item[];
  areas:string[];
  focus?:string;
  demo:boolean;
  credit:number | null;
  streak:number;
  done:number;
  due:number;
  reportDone:boolean;
};

function Journal({ report, date, demo, saved }: { report:Item; date:Date; demo:boolean; saved:boolean }) {
  const days = Array.from({length:7}, (_,i) => {
    const value = subDays(date,6-i);
    const iso = format(value,"yyyy-MM-dd");
    const submitted = i === 6 ? saved : report.samples[i] != null;
    return { value, iso, submitted, today:i === 6 };
  });
  const count = days.filter(d => d.submitted).length;
  return <BentoCard className="rq-journal">
    <div className="rq-section-head">
      <h2><NotebookPen />Daily report</h2>
      {!demo && <Link className="rq-icon" href="/calendar" aria-label="Report calendar" title="Report calendar"><CalendarDays /></Link>}
    </div>
    <div className="rq-dates" role="group" aria-label="Reports from the past seven days">
      {days.map(day => {
        const description = format(day.value,"EEEE, MMMM d") + (day.submitted ? ", saved" : ", no report");
        const number = <>
          <span>{format(day.value,"EEE")}</span>{" "}
          <b>{format(day.value,"d")}</b>
          {day.submitted ? <Check size={14} /> : <i />}
        </>;
        return demo
          ? <span key={day.iso} role="img" aria-label={description} data-today={day.today} data-done={day.submitted}>{number}</span>
          : <Link key={day.iso} prefetch={false} href={day.today ? report.href : "/reports/daily?date=" + day.iso}
              aria-label={format(day.value,"EEE d") + ", " + description} aria-current={day.today ? "date" : undefined} title={description}
              data-today={day.today} data-done={day.submitted}>{number}</Link>;
      })}
    </div>
    <div className="rq-journal-foot">
      <span>{count === 7 ? "All 7 days saved" : count + " of 7 days saved"}</span>
      <Link className="rq-text-link" href={report.href}>
        {saved ? <Check /> : <PenLine />}{demo ? "Read report" : saved ? "Review today" : "Write report"}
      </Link>
    </div>
  </BentoCard>;
}

function Learning({ items, demo, progress, focus }: Pick<Props, "items"|"demo"|"progress"|"focus">) {
  const [choice, choose] = useState("");
  const fields = items.filter(x => x.group === "Curriculum" && x.id.startsWith("field-"));
  const plans = new Map(progress?.learning?.fields.map(f => ["field-" + f.id,f.study]));
  const priority = fields.toSorted((a,b) => {
    const x=plans.get(a.id), y=plans.get(b.id);
    if (x?.due && y?.due) return (x.reviewAt ?? 0)-(y.reviewAt ?? 0);
    if (x?.due || y?.due) return x?.due ? -1 : 1;
    if (Boolean(x?.objective) !== Boolean(y?.objective)) return x?.objective ? -1 : 1;
    return (y?.activeAt ?? 0)-(x?.activeAt ?? 0);
  });
  const current = fields.find(f => f.id === choice || (!choice && f.id === focus)) || priority[0];
  const study = plans.get(current?.id);
  const resume = study?.objective ? "/learn?topic=" + encodeURIComponent(study.objective) + "#pages" : current?.href;
  const state = items.find(x => x.id === "learn")?.status;
  const root = demo ? "/explore" : "/learn";
  return <BentoCard className="rq-learning">
    <div className="rq-section-head">
      <h2><BookOpen />Applied IQ</h2>
      <Link className="rq-icon" href={root + "#curricula"} aria-label="All curricula" title="All curricula"><Library /></Link>
    </div>
    {progress?.learning?.historyPending && (
      <p className="text-xs text-neutral-400">Earlier lessons are temporarily unavailable.</p>
    )}
    {current ? <>
      <div className="rq-continue">
        <ScoreRing value={current.score || 0} size={74} stroke={5} label="Mastery">
          <b>{current.score || 0}%</b>
        </ScoreRing>
        <div>
          {fields.length > 1 ? <Picker aria-label="Current curriculum" value={current.id} onChange={e => choose(e.target.value)}>
            {fields.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </Picker> : <strong>{current.label}</strong>}
          <p>{current.description}</p>
          {!!study?.due && <Link className="rq-text-link py-2" href={current.href+"#review"}>
            {study.due} {study.due===1 ? "review" : "reviews"} due
          </Link>}
        </div>
      </div>
      <div className="rq-learn-links">
        {!demo && <Link href="/reports/education">Study log</Link>}
        <Link href={resume} className="rq-text-link">
          {study?.due ? "Start review" : study && !study.objective ? "Open curriculum" : "Continue studying"}<ArrowRight />
        </Link>
      </div>
    </> : <>
      <div className="rq-continue">
        <span className="rq-volume-mark"><EditBook size={26} /></span>
        <div>
          <strong>{state === "Offline" ? "Curricula unavailable" : state === "Loading" ? "Opening your library…" : "Start a curriculum"}</strong>
          <p>{state === "Offline" ? "Try opening your library again." :
              state === "Loading" ? "" : "Choose a subject to start your first lesson."}</p>
        </div>
      </div>
      <div className="rq-learn-links"><Link href="/reports/education">Study log</Link>
        <Link className="rq-text-link" href={root}>Open library<ArrowRight /></Link></div>
    </>}
  </BentoCard>;
}

function TrackerTrend({ items, demo, date, done, due }: Pick<Props,"items"|"demo"|"done"|"due"> & {date:Date}) {
  const [selected,set] = useState("");
  const trackers = items.filter(t => t.group === "Tracker");
  const current = trackers.find(t => t.id === selected) ?? trackers.find(t => t.samples.some(n => n != null)) ?? trackers[0];
  const end = format(date,"yyyy-MM-dd");
  const points = Array.from({ length:7 }, (_,i) => {
    const d = subDays(parseISO(end),6-i);
    return { date:d, label:format(d,"MMM d"), score:current?.samples[i] ?? null, previous:current?.prior?.[i] ?? null };
  });
  const hasComparison = points.some(p => p.previous != null);
  const samples = points.filter(p => p.score !== null);
  const cta = demo ? "#builder" : trackers.length ? "/log" : "/trackers";
  return <BentoCard className="rq-trend">
    <div className="rq-section-head">
      <h2><LineChart />Trackers</h2>
      {current && <Link className="rq-text-link" href={demo || due > done ? cta : current.href}>
        {demo ? "Build a tracker" : due > done ? "Log today" : "View tracker"}<PenLine />
      </Link>}
    </div>
    {current ?
      <>
        <div className="rq-trend-controls">
          <Picker value={current.id} aria-label="Tracker trend" onChange={e => set(e.target.value)}>
            {trackers.map(t => <option value={t.id} key={t.id}>{t.label}</option>)}
          </Picker>
          <span>{due ? done + " of " + due + " logged" : "Past 7 days"}</span>
        </div>
        {samples.length > 1 || hasComparison ? <LineTrend data={points}
          series={hasComparison ? [{key:"score",name:"Last 7 days"},{key:"previous",name:"Previous 7 days"}] :
            [{key:"score",name:current.label}]}
          title={current.label + " tracker score"} height={195} domain={[0,100]} suffix="%" /> :
          <div className="rq-quiet-pane">
            {current.score !== null && <strong className="rq-figure">{current.score}%</strong>}
            <p>{current.score !== null ? "Log two days in the past week to see a trend." : current.description}</p>
            {!demo && <Link className="rq-text-link" href="/trackers">All trackers<ArrowUpRight /></Link>}
          </div>}
      </> :
      <div className="rq-empty-tracker">
        <span className="rq-volume-mark"><Flag size={24} /></span>
        <h3>What do you want to track?</h3>
        <p>Start with a template or track something of your own, like time spent reading.</p>
        <Link className="rq-primary-link" href={cta}>Choose a tracker<ArrowRight /></Link>
      </div>}
  </BentoCard>;
}

export function Overview({ day, progress, items, areas, focus, demo, credit, streak, done, due, reportDone }: Props) {
  const date = parseISO(day);
  const report = items.find(i => i.group === "Report");
  const practice = items.find(i => i.group === "Practice");
  const cards: ReactElement[] = [];
  const ordered = focus ? [...items].sort((a,b) => Number(b.id === focus) - Number(a.id === focus)) : items;
  for (const area of areas) {
    if (area === "Report" && report) cards.push(
      <Journal key="journal" report={report} date={date} saved={reportDone} demo={demo} />
    );
    if (area === "Curriculum") cards.push(<Learning key="learning" items={ordered} demo={demo} progress={progress} focus={focus} />);
    if (area === "Tracker") cards.push(
      <TrackerTrend key="tracker" items={ordered} demo={demo} date={date} done={done} due={due} />
    );
  }
  const metrics = <BentoCard key="recap" className="rq-recap">
    <div className="rq-section-head">
      {demo ? <h2><CircleCheck />At a glance</h2> : <>
        <h2><Medal />Progress</h2>
        <Link className="rq-text-link" href="/progress">View progress<ArrowRight /></Link>
      </>}
    </div>
    {!demo && progress?.learning && !progress.learning.historyPending && <Link href="/progress" className="rq-level">
      <div>
        <strong>Level {progress.level}</strong>
        <span>{progress.remaining} XP to level {progress.level + 1}</span>
      </div>
      <Meter label="Progress to the next level" value={progress.within} />
      <div>
        <span>{progress.active.current ? progress.active.current + (progress.active.current === 1 ? " active day" : " days in a row") : "Start a streak"}</span>
        <span>{progress.unlocked} of {progress.badges.length} badges</span>
      </div>
    </Link>}
    {report && <Link href={demo ? "#example-report" : "/calendar"}>
      <CalendarDays /><span>Report streak</span><strong>{streak} {streak === 1 ? "day" : "days"}</strong><ArrowUpRight />
    </Link>}
    <Link href={demo ? "#score" : "/dashboard"}>
      <LineChart /><span>Life score</span><strong>{credit == null ? "No score yet" : credit + " / 850"}</strong><ArrowUpRight />
    </Link>
    {practice && <Link href={practice.href}>
      <CircleCheck /><span>Daily rituals</span><strong>{practice.status}</strong><ArrowUpRight />
    </Link>}

    {!demo && <Link href="/agents"><Plug /><span>Agent connections</span><ArrowUpRight /></Link>}
  </BentoCard>;
  // Pair journal and learning by default. Match an explicit section order
  // and put the user's chosen area first when a focus is set.
  const active = ordered.find(t => t.id === focus)?.group;
  function weight(card: (typeof cards)[number]) {
    const category = ({ journal:"Report",learning:"Curriculum",tracker:"Tracker",recap:"Practice" } as Record<string,string>)[String(card.key)];
    return category === active ? -1 : areas.indexOf(category) < 0 ? 4 : areas.indexOf(category);
  }
  return <section className="rq-overview" aria-label="Today’s overview">
    {[...cards,metrics].sort((a,b) => weight(a) - weight(b))}
  </section>;
}
