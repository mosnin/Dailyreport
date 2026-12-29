"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RadioGroup } from "@cloudflare/kumo/primitives/radio-group";
import { Radio } from "@cloudflare/kumo/primitives/radio";
import { useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Segments } from "@/components/ui/segments";
import { Button } from "@/components/ui/button";
import { Form, Textarea } from "@/components/ui/fields";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight, Check } from "@/components/icons";
import { PageHeader } from "@/components/bento/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";

const affirm = [
  ["grateful", "Gratitude", "I’m grateful I made time to listen before offering advice."],
  ["power", "Direct", "I speak clearly. I ask for what I need."],
  ["spiritual", "Spiritual", "I find patience in the quiet before I answer."],
  ["poetic", "Poetic", "I leave room in the conversation for another voice."],
  ["identity", "Identity", "I’m someone who asks a second question before drawing a conclusion."],
  ["custom", "Custom", ""],
] as const;
const scene = [
  [
    "cinematic",
    "Cinematic",
    "The lights dim. You set down your notes, step toward the microphone and meet a familiar face in the crowd.",
  ],
  [
    "meditative",
    "Meditative",
    "Feel your feet against the floor. Breathe out slowly. Let your shoulders drop as you begin.",
  ],
  [
    "athletic",
    "Performance",
    "Set your stance. Take one breath for the first sentence. Deliver it all the way to the back row.",
  ],
  [
    "spiritual",
    "Spiritual",
    "In the quiet before you speak, take a moment to honor the people who brought you here.",
  ],
  [
    "narrative",
    "Narrative",
    "You remember the first rehearsal when your hands shook. Today you turn the page without losing your place.",
  ],
  ["custom", "Custom", ""],
] as const;
const tabs = [
  { value: "affirmation", label: "Affirmations" },
  { value: "visualization", label: "Visualization" },
] as const;
type Tab = (typeof tabs)[number]["value"];

function read(profile: Doc<"users">) {
  return {
    affirmationStyle: profile.affirmationStyle ?? "grateful",
    affirmationCustomInstructions: profile.affirmationCustomInstructions ?? "",
    visualizationStyle: profile.visualizationStyle ?? "cinematic",
    visualizationCustomInstructions: profile.visualizationCustomInstructions ?? "",
  };
}
type Style = ReturnType<typeof read>;
type Edit = { before: Style; draft: Style };
const same = (a: Style, b: Style) => JSON.stringify(a) === JSON.stringify(b);

function Editor({ profile, start }: { profile: Doc<"users">; start: Tab }) {
  const [tab, select] = useState<Tab>(start);
  const [edit, change] = useState<Edit | null>(null);
  const [pending, wait] = useState(false);
  const [error, fail] = useState(false);
  const update = useMutation(api.users.updateStyles);
  const saved = read(profile);
  const { before, draft } = edit ?? { before: saved, draft: saved };
  const conflict = !!edit && !same(saved, before);
  const dirty = !same(draft, saved);
  const choices = tab === "affirmation" ? affirm : scene;
  const key = tab === "affirmation" ? "affirmationStyle" : "visualizationStyle";
  const prompt = tab === "affirmation" ? "affirmationCustomInstructions" : "visualizationCustomInstructions";
  const selected = choices.find((x) => x[0] === draft[key]);
  const invalid: Tab | null =
    draft.affirmationStyle === "custom" && !draft.affirmationCustomInstructions.trim()
      ? "affirmation"
      : draft.visualizationStyle === "custom" && !draft.visualizationCustomInstructions.trim()
        ? "visualization"
        : null;
  const link = tab === "affirmation" ? "/affirmations" : "/dreams";
  function revise(patch: Partial<Style>) {
    fail(false);
    const next = { ...draft, ...patch };
    change(same(next, saved) ? null : { before, draft: next });
  }
  function cancel() {
    fail(false);
    change(null);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit || !dirty || conflict || pending) return;
    if (invalid) {
      select(invalid);
      return;
    }
    wait(true);
    try {
      await update({ userId: profile._id, ...draft, expected: before });
      cancel();
      toast.success("Writing preferences saved.");
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="rq-reflect rq-preferences max-w-2xl mx-auto grid gap-4">
      <PageHeader title="Writing preferences" eyebrow="Practice" />
      <Segments label="Writing preferences" value={tab} options={tabs} onChange={select} />
      <Form className="rq-entry grid gap-4" onSubmit={save}>
        <BentoCard className="grid gap-5">
          <div>
            <h2>{tab === "affirmation" ? "Affirmation style" : "Guided scene style"}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Applies to your next AI suggestions.
            </p>
          </div>
          <RadioGroup
            value={draft[key]}
            className="rq-choices"
            disabled={pending}
            aria-label={tab === "affirmation" ? "Affirmation style" : "Scene style"}
            onValueChange={(value: string) => revise({ [key]: value })}
          >
            {choices.map(([id, label]) => (
              <label key={id} className="rq-choice">
                <Radio.Root value={id}>
                  <Radio.Indicator>
                    <Check size={13} />
                  </Radio.Indicator>
                </Radio.Root>
                {label}
              </label>
            ))}
          </RadioGroup>
          {draft[key] === "custom" ? (
            <label>
              Writing instructions
              <Textarea
                value={draft[prompt]}
                rows={5}
                required
                disabled={pending}
                placeholder={
                  tab === "affirmation"
                    ? "One sentence in the first person. Use plain words."
                    : "Include one sound, one physical sensation and a specific obstacle."
                }
                onChange={(e) => revise({ [prompt]: e.target.value })}
              />
              <span>OpenAI receives these instructions when you ask for suggestions.</span>
            </label>
          ) : selected ? (
            <div className="rq-example" aria-live="polite">
              <span>Example</span>
              <p>{selected[2]}</p>
            </div>
          ) : (
            <p>Choose a new style. Your previous style is unavailable.</p>
          )}
        </BentoCard>
        {conflict ? (
          <div className="rq-conflict" role="alert">
            <p>Your preferences changed elsewhere. Your draft is still here.</p>
            <div className="flex gap-2 flex-wrap">
              <Button type="button" variant="secondary" onClick={cancel}>
                Load saved preferences
              </Button>
              <Button type="button" onClick={() => change({ before: saved, draft })}>
                Keep my draft
              </Button>
            </div>
          </div>
        ) : error ? (
          <p role="alert">Couldn’t save your preferences. Check your connection and try again.</p>
        ) : null}
        <div className="flex items-center gap-3 flex-wrap justify-end">
          {dirty ? (
            <Button type="button" variant="secondary" onClick={cancel} disabled={pending}>
              Cancel
            </Button>
          ) : (
            <Link className="rq-text-link min-h-11 mr-auto" href={link}>
              {tab === "affirmation" ? "Affirmations" : "Visualization"}
              <ArrowUpRight />
            </Link>
          )}
          <Button type="submit" disabled={pending || !dirty || conflict}>
            {pending
              ? "Saving…"
              : invalid && invalid !== tab
                ? "Finish " + (invalid === "affirmation" ? "affirmations" : "visualization")
                : "Save preferences"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
function Preferences() {
  const params = useSearchParams();
  const { convexUser } = useConvexUser();
  const start = params.get("style") === "visualization" ? "visualization" : "affirmation";
  return convexUser ? (
    <Editor key={convexUser._id + start} start={start} profile={convexUser} />
  ) : (
    <Skeleton className="h-60 w-full" />
  );
}
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-60 w-full" />}>
      <Preferences />
    </Suspense>
  );
}
