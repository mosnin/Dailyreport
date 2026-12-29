"use client";

import { MotionButton } from "@/components/ui/motion";

import { Form, Textarea } from "@/components/ui/fields";
import { useState, useRef, useEffect } from "react";
import { useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { ChartBlock, type ChartSpec } from "@/components/insights/ChartBlock";
import Link from "next/link";
import { Button } from "@/components/ui/button";

import { Send, BarChart2 } from "@/components/icons";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { motion, AnimatePresence } from "motion/react";
import { listVariants, itemVariants } from "@/lib/motion";

type HistoryItem = { role: "user" | "assistant"; content: string };

type Message = { role: "user"; text: string } | { role: "assistant"; text: string; chart: ChartSpec | null };

const STARTER_PROMPTS = [
  "Which plans did I carry over last week?",
  "Chart my reporting days by week.",
  "Where did I change my approach?",
];

const HISTORY_PROMPTS = [
  "When did I last solve a similar problem?",
  "What helped me regain focus?",
  "What goals have I returned to most often?",
];

// Custom renderers so markdown looks great without @tailwindcss/typography
const mdComponents: Components = {
  h1: ({ children }) => (
    <h1 className="text-base font-bold mt-4 mb-2 text-foreground first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-sm font-bold mt-4 mb-1.5 text-foreground first:mt-0 border-b border-border/50 pb-1">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="text-sm font-semibold mt-3 mb-1 text-foreground/90">{children}</h3>,
  p: ({ children }) => (
    <p className="text-sm text-foreground/85 mb-2 last:mb-0 leading-relaxed">{children}</p>
  ),
  ul: ({ children }) => <ul className="space-y-1 mb-2 pl-1">{children}</ul>,
  ol: ({ children }) => <ol className="space-y-1 mb-2 pl-1 list-decimal list-inside">{children}</ol>,
  li: ({ children }) => (
    <li className="text-sm text-foreground/85 flex gap-2 leading-relaxed">
      <span className="text-muted-foreground shrink-0 mt-0.5">•</span>
      <span>{children}</span>
    </li>
  ),
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="italic text-foreground/80">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-primary/40 pl-3 my-2 text-sm text-muted-foreground italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border/50 my-3" />,
  code: ({ children }) => <code className="text-xs font-mono bg-muted px-1 py-0.5 rounded">{children}</code>,
};

export function ReportConversation({ recent = false }: { recent?: boolean }) {
  const { convexUserId } = useConvexUser();
  const chat = useAction(api.ai.chat);
  const insightsChat = useAction(api.ai.insightsChat);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const transcript = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const node = transcript.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, loading]);

  async function send(text: string) {
    if (!convexUserId || !text.trim() || loading) return;

    const userMsg: Message = { role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setError(false);

    const history: HistoryItem[] = messages.map((m) =>
      m.role === "user" ? { role: "user", content: m.text } : { role: "assistant", content: m.text },
    );

    try {
      const result = recent
        ? await insightsChat({
            userId: convexUserId,
            message: text,
            history,
          })
        : { message: await chat({ userId: convexUserId, message: text, history }), chart: null };
      if (!result.message?.trim()) throw Error();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: result.message ?? "No response.",
          chart: result.chart ?? null,
        },
      ]);
    } catch {
      setInput(text);
      setMessages((prev) => prev.slice(0, -1));
      setError(true);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <section className="flex flex-col gap-3 pb-6 min-w-0 [overflow-wrap:anywhere]">
      <h2 className="rq-h2">{recent ? "Ask about recent reports" : "Search past reports by meaning"}</h2>
      <p id="chat-scope" className="text-sm text-muted-foreground">
        Sending a question shares this conversation and{" "}
        {recent
          ? "up to 30 daily reports and 12 weekly reviews"
          : "up to 5 related daily reports and 3 weekly reviews"}{" "}
        with OpenAI.
        {!recent && " Matches come from reports indexed while automatic analysis was on."}
      </p>
      {!messages.length && (
        <Link href={recent ? "/chat" : "/search"} className="rq-text-link min-h-10 self-start">
          {recent ? "Ask about older reports" : "Search by keyword without AI"}
        </Link>
      )}

      {/* Messages */}
      <div
        ref={transcript}
        role="log"
        aria-label="Report conversation"
        tabIndex={messages.length ? 0 : -1}
        className="max-h-[60dvh] overflow-y-auto space-y-5 pr-1 empty:hidden"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className={msg.role === "user" ? "flex justify-end" : "flex justify-start"}
            >
              {msg.role === "user" ? (
                <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-2.5 max-w-[80%] text-sm">
                  {msg.text}
                </div>
              ) : (
                <div className="max-w-[92%] space-y-2">
                  <div className="rounded-2xl rounded-tl-sm bg-muted/60 border border-border/40 px-5 py-4">
                    <ReactMarkdown
                      skipHtml
                      disallowedElements={["img", "a"]}
                      unwrapDisallowed
                      components={mdComponents}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                  {msg.chart && <ChartBlock chart={msg.chart} />}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && messages.length > 0 && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-tl-sm bg-muted/60 border border-border/40 px-4 py-3">
              <div className="flex gap-1 items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Starter prompts */}
      {messages.filter((m) => m.role === "user").length === 0 && !loading && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={listVariants}
          className="grid justify-items-start gap-2 pb-3"
        >
          {(recent ? STARTER_PROMPTS : HISTORY_PROMPTS).map((p) => (
            <MotionButton
              key={p}
              variants={itemVariants}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                setInput(p);
                setError(false);
                inputRef.current?.focus();
              }}
              className="text-left min-h-10 text-sm border border-border rounded-xl px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors flex items-center gap-1.5"
            >
              <BarChart2 className="w-3 h-3" />
              {p}
            </MotionButton>
          ))}
        </motion.div>
      )}

      {error && (
        <p role="alert" className="text-sm">
          Couldn’t get an answer. Your question is still here. Try again.
        </p>
      )}
      <Form onSubmit={handleSubmit} className="shrink-0 pt-3 border-t border-border flex gap-2 items-end">
        <Textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              !window.matchMedia("(pointer: coarse)").matches
            ) {
              e.preventDefault();
              send(input);
            }
          }}
          aria-label="Question about your reports"
          aria-describedby="chat-scope"
          placeholder="Ask about your reports"
          maxLength={2000}
          rows={2}
          className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          disabled={loading}
        />
        <motion.div whileTap={{ scale: 0.93 }}>
          <Button
            aria-label="Send question to OpenAI"
            type="submit"
            size="sm"
            disabled={!input.trim() || loading || !convexUserId}
            className="min-h-11 min-w-11 px-3"
          >
            <Send className="w-4 h-4" />
          </Button>
        </motion.div>
      </Form>
    </section>
  );
}
