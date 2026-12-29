"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { useAction, useQuery } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Picker } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { ArrowUpRight, ChevronDown } from "@/components/icons";
import { useToday } from "@/hooks/useReportCalendar";

const dateLabel = (v: string) => format(parseISO(v), "MMM d, yyyy");
function Stories({ items }: { items: Doc<"inspirations">["stories"] }) {
  return (
    <div className="rq-stories grid gap-3">
      {items.map(({ principle, title, story }, i) => (
        <details key={i} open={i === 0}>
          <summary>
            <span>
              <span className="rq-label">{principle}</span>
              <span>{title}</span>
            </span>
            <ChevronDown size={18} />
          </summary>
          <p>{story}</p>
        </details>
      ))}
    </div>
  );
}

function Reading({ userId, today }: { userId: Id<"users">; today: string }) {
  const [day, select] = useState(today);
  const history = useQuery(api.aiInternal.inspirationContext, { userId, today });
  const source = useQuery(api.aiInternal.getInspirationForDatePublic, { userId, date: day });
  const create = useAction(api.ai.generateInspirations);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const current = day === today;
  const posted = source?.stories ?? [];
  const previous = history?.past;
  async function request() {
    if (busy || !current || source === undefined) return;
    wait(true);
    fail("");
    try {
      const result = await create({ userId, force: !!posted.length, date: today });
      if (!Array.isArray(result) || !result.length) throw Error();
      toast.success("Stories saved.");
    } catch {
      fail("Couldn’t create new stories. Try again later.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="rq-reflect max-w-2xl mx-auto space-y-5">
      <PageHeader
        title="Inspiration"
        eyebrow={dateLabel(day)}
        action={
          <Link href="/reports/daily" className="rq-text-link min-h-11">
            Daily report
            <ArrowUpRight />
          </Link>
        }
      />
      {!!history?.dates.length && (
        <div className="rq-entry">
          <label>
            Saved stories
            <Picker
              value={day}
              onChange={(e) => {
                select(e.target.value);
                fail("");
              }}
              disabled={busy}
            >
              <option value={today}>Today</option>
              {history.dates.map((date) => (
                <option key={date} value={date}>
                  {dateLabel(date)}
                </option>
              ))}
            </Picker>
          </label>
        </div>
      )}
      {source === undefined || !history ? (
        <Skeleton className="h-52 w-full" />
      ) : posted.length ? (
        <Stories key={day + "-" + source?.generatedAt} items={posted} />
      ) : current ? (
        <BentoCard className="rq-memory">
          {previous ? (
            <>
              <h2>From your report on {dateLabel(previous.date)}</h2>
              <blockquote>{previous.text}</blockquote>
              <p>What helped you then that you could try again today?</p>
              <Link
                href={"/calendar?date=" + previous.date + "&view=daily"}
                className="rq-text-link min-h-11"
              >
                Read report
                <ArrowUpRight />
              </Link>
            </>
          ) : (
            <>
              <h2>What made a hard task easier last time?</h2>
              <p>Recall a small change you made. Write down where you could use it again.</p>
              <Link href="/reports/daily" className="rq-text-link min-h-11">
                Write in today’s report
                <ArrowUpRight />
              </Link>
            </>
          )}
        </BentoCard>
      ) : (
        <p role="status">No saved stories for this date.</p>
      )}
      {current && source !== undefined && (
        <div className="rq-review-choice">
          <p>
            OpenAI uses activity and energy notes from up to 10 recent reports, plus your visions, goals and open problems, to write today’s stories.
          </p>
          {posted.length ? (
            <Confirm
              title="Replace today’s stories?"
              detail="This permanently replaces today’s stories. Stories from earlier days stay saved."
              action="Replace stories"
              disabled={busy}
              onConfirm={request}
              className="rq-text-link min-h-11"
            >
              {busy ? "Creating…" : "Replace stories"}
            </Confirm>
          ) : (
            <Button disabled={busy} onClick={request}>
              {busy ? "Creating…" : "Create stories"}
            </Button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}

export default function InspirationPage() {
  const { convexUserId: userId } = useConvexUser();
  const today = useToday();
  return userId ? (
    <Reading key={userId + today} userId={userId} today={today} />
  ) : (
    <Skeleton className="h-52 w-full" />
  );
}
