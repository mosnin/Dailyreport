"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { BentoCard } from "@/components/bento/BentoCard";
import { setStillBackground, useStillBackground } from "@/hooks/useBackdropMotion";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { fadeUp } from "@/lib/motion";

// Scheduled delivery runs on the Convex backend only. Continue to save
// the user’s preference while the private journal is active.
const deliveryPaused = process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private";

const PLATFORM_NAMES = {
  googlecalendar: "Google Calendar", gmail: "Gmail", clickup: "ClickUp",
  trello: "Trello", slack: "Slack", notion: "Notion", asana: "Asana",
};
type Platform = keyof typeof PLATFORM_NAMES;
function isPlatform(value: string | null): value is Platform {
  return value !== null && Object.hasOwn(PLATFORM_NAMES, value);
}

const COMMON_TIMEZONES = [
  "America/New_York", "America/Chicago", "America/Denver",
  "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu",
  "America/Toronto", "America/Vancouver", "America/Mexico_City",
  "America/Sao_Paulo", "Europe/London", "Europe/Paris",
  "Europe/Berlin", "Europe/Moscow", "Asia/Dubai",
  "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo",
  "Asia/Seoul", "Australia/Sydney", "Pacific/Auckland",
];

// ── Section label ─────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="q-label mb-2">
      {children}
    </p>
  );
}

// ── Row ───────────────────────────────────────────────────────────────────

function Row({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-b border-border/40 last:border-0">
      <div className="min-w-[112px] flex-1">
        <p className="text-sm font-medium">{label}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
      <div className="shrink-0 max-w-full">{children}</div>
    </div>
  );
}

// ── Toggle ────────────────────────────────────────────────────────────────

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      role="switch"
      aria-label="Email digest"
      aria-checked={on}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-primary",
        on ? "bg-primary" : "bg-muted"
      )}
    >
      <motion.span
        layout
        animate={{ x: on ? 24 : 4 }}
        transition={{ type: "spring", damping: 20, stiffness: 300 }}
        className="inline-block h-4 w-4 rounded-full bg-white shadow"
      />
    </button>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { convexUserId, convexUser, account, isLoading } = useConvexUser();
  const { subscribe, subscribed } = usePushSubscription(convexUserId);
  const updateTimezone = useMutation(api.users.updateTimezone);
  const updateEmailOptOut = useMutation(api.users.updateEmailOptOut);
  const updateProfile = useMutation(api.users.updateProfile);
  const saveIntegration = useMutation(api.integrations.saveIntegration);
  const removeIntegration = useMutation(api.integrations.removeIntegration);

  const integrations = useQuery(
    api.integrations.getUserIntegrations,
    convexUserId ? { userId: convexUserId } : "skip"
  ) ?? [];
  const gcalConnected = integrations.some((i) => i.platform === "googlecalendar");
  const gmailConnected = integrations.some((i) => i.platform === "gmail");
  const clickupConnected = integrations.some((i) => i.platform === "clickup");
  const trelloConnected = integrations.some((i) => i.platform === "trello");

  const [editedName, setProfileName] = useState<string>();
  const profileName = editedName ?? convexUser?.name ?? "";
  const [editedBio, setProfileBio] = useState<string>();
  const profileBio = editedBio ?? convexUser?.bio ?? "";
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const still = useStillBackground();
  const [editedZone, setTz] = useState<string>();
  const tz = editedZone ?? convexUser?.timezone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York");
  const [savingTz, setSavingTz] = useState(false);

  const emailOptOut = (convexUser as { emailOptOut?: boolean } | null | undefined)?.emailOptOut ?? false;
  const plan = (convexUser as { plan?: string } | null | undefined)?.plan ?? "free";
  const role = (convexUser as { role?: string } | null | undefined)?.role ?? "user";
  const hasPaidAccess = plan === "pro" || plan === "unlimited" || role === "admin";

  const successToastShown = useRef(false);
  useEffect(() => {
    if (successToastShown.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("subscription") === "success") {
      successToastShown.current = true;
      toast.success("Subscription activated! Welcome to Pro.");
      window.history.replaceState({}, "", "/settings");
    }
  }, []);

  // Handle OAuth callback from Composio - reads ?platform=X&connectionId=Y
  const connectionSaved = useRef(false);
  useEffect(() => {
    if (!convexUserId || connectionSaved.current) return;
    const params = new URLSearchParams(window.location.search);
    const platform = params.get("platform");
    const connectionId = params.get("connectionId");
    if (!isPlatform(platform)) return;
    // Prefer URL param, fall back to sessionStorage
    const storedId = connectionId || (typeof sessionStorage !== "undefined" ? sessionStorage.getItem(`connection_${platform}`) : null);
    if (!storedId) return;
    connectionSaved.current = true;
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(`connection_${platform}`);
    window.history.replaceState({}, "", "/settings");
    saveIntegration({ userId: convexUserId, platform, composioConnectionId: storedId })
      .then(() => toast.success(`${PLATFORM_NAMES[platform]} connected!`))
      .catch(() => toast.error("Failed to save connection."));
  }, [convexUserId, saveIntegration]);

  async function handleConnect(platform: Platform) {
    try {
      const res = await fetch(`/api/integrations/connect?platform=${platform}`);
      const data = await res.json() as { redirectUrl?: string; connectionId?: string; error?: string };
      if (!data.redirectUrl) { toast.error(data.error ?? "Failed to initiate connection"); return; }
      if (data.connectionId && typeof sessionStorage !== "undefined") {
        sessionStorage.setItem(`connection_${platform}`, data.connectionId);
      }
      window.location.href = data.redirectUrl;
    } catch {
      toast.error("Failed to initiate connection.");
    }
  }

  async function handleDisconnect(platform: Platform) {
    if (!convexUserId) return;
    await removeIntegration({ userId: convexUserId, platform });
    const names: Record<string, string> = {
      googlecalendar: "Google Calendar", gmail: "Gmail", clickup: "ClickUp", trello: "Trello",
    };
    toast.success(`${names[platform] ?? "Integration"} disconnected.`);
  }

  async function handleSaveProfile() {
    if (!convexUserId || !profileName.trim()) return;
    setSavingProfile(true);
    try {
      await updateProfile({ userId: convexUserId, name: profileName.trim(), bio: profileBio.trim() || undefined });
      setProfileName(undefined);
      setProfileBio(undefined);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      toast.error("Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveTz() {
    if (!convexUserId || !tz) return;
    setSavingTz(true);
    try {
      await updateTimezone({ userId: convexUserId, timezone: tz });
      setTz(undefined);
      toast.success("Timezone saved.");
    } catch {
      toast.error("Could not save your time zone.");
    } finally {
      setSavingTz(false);
    }
  }

  if (isLoading || !convexUserId) {
    return (
      <div className="max-w-xl space-y-4">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="q-settings max-w-2xl space-y-6 pb-5">

      {/* ── Page header ── */}
      <motion.div {...fadeUp(0)}>
        <h1 className="font-heading text-[1.9rem] font-semibold tracking-tight leading-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Your account and preferences.</p>
      </motion.div>

      {/* ── Identity card ── */}
      <motion.div {...fadeUp(0.06)}>
        <BentoCard className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-white/10 text-foreground flex items-center justify-center text-lg font-semibold shrink-0">
            {(convexUser?.name?.[0] || account?.email?.[0] || "?").toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-foreground leading-tight break-words">
              {convexUser?.name || account?.name || "Your account"}
            </p>
            <p className="text-sm text-muted-foreground truncate mt-0.5">{account?.email}</p>
          </div>
        </BentoCard>
      </motion.div>

      <motion.div {...fadeUp(0.12)}>
        <SectionLabel>Workspace</SectionLabel>
        <BentoCard className="!py-2">
          <Row label="Today" sub="Choose the view, section order and visible items.">
            <a className="q-link" href="/today#customize">Edit layout</a>
          </Row>
          <Row label="Daily report" sub="Choose prompts and add your own.">
            <a className="q-link" href="/reports/daily#questions">Edit questions</a>
          </Row>
          <Row label="Agent connections" sub="Choose what your MCP clients can read and change.">
            <a className="q-link" href="/agents">Connect an agent</a>
          </Row>
          <Row label="Applied IQ" sub="Manage your curriculum, evidence and agents.">
            <a className="q-link" href="/learn">Open Applied IQ</a>
          </Row>
          <div className="py-4">
            <div className="flex items-center flex-wrap justify-between gap-3">
              <span className="text-sm font-medium">Interface motion</span>
              <div className="q-switch" role="group" aria-label="Interface motion">
                {[false, true].map((value) => (
                  <button
                    key={String(value)}
                    aria-pressed={still === value}
                    onClick={() => {
                      if (!setStillBackground(value)) toast("This setting will reset when you refresh.");
                    }}
                  >
                    {value ? "Still" : "System"}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              System follows your device’s reduced motion setting. Still reduces transitions in this browser.
            </p>
          </div>
        </BentoCard>
      </motion.div>

      {/* ── Notifications section ── */}
      <motion.div {...fadeUp(0.19)}>
        <SectionLabel>Notifications</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Push notifications" sub={deliveryPaused ? "Daily reminders are paused." : subscribed ? "Daily reminder at 8 pm" : "Enable daily reminders"}>
            {deliveryPaused ? (
              <span className="text-xs text-muted-foreground">Paused</span>
            ) : subscribed ? (
              <span className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                On
              </span>
            ) : (
              <button
                onClick={subscribe}
                disabled={typeof window !== "undefined" && !("Notification" in window)}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-40"
              >
                Enable
              </button>
            )}
          </Row>
          <Row label="Email digest" sub={deliveryPaused
            ? "Weekly delivery is paused. Your preference will apply when it resumes."
            : "Monday summary and a Sunday reminder if you missed your weekly review"}>
            <Toggle
              on={!emailOptOut}
              onToggle={async () => {
                if (!convexUserId) return;
                await updateEmailOptOut({ userId: convexUserId, optOut: !emailOptOut });
                toast.success(deliveryPaused ? "Email preference saved." : emailOptOut ? "Emails re-enabled." : "Emails turned off.");
              }}
            />
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Account section ── */}
      <motion.div {...fadeUp(0.24)}>
        <SectionLabel>Account</SectionLabel>
        <BentoCard className="!py-1">
          <div className="py-3.5 border-b border-border/40">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">Name</p>
            <input
              type="text"
              aria-label="Name"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Your name"
              className="w-full bg-transparent text-sm focus:outline-none text-foreground placeholder:text-muted-foreground/30 border-b border-border/30 focus:border-primary/50 pb-1 transition-colors"
            />
          </div>
          <div className="py-3.5 border-b border-border/40">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">About you</p>
            <textarea
              aria-label="About you"
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="A short bio…"
              rows={2}
              className="w-full bg-transparent text-sm focus:outline-none text-foreground placeholder:text-muted-foreground/30 resize-none border-b border-border/30 focus:border-primary/50 pb-1 transition-colors"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-0.5">Email</p>
              <p className="text-sm wrap-anywhere">{convexUser?.email || account?.email || "-"}</p>
            </div>
            <button
              onClick={handleSaveProfile}
              disabled={savingProfile || !profileName.trim()}
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
            >
              {profileSaved ? <><Check className="w-3.5 h-3.5 text-emerald-500" /> Saved</> : savingProfile ? "Saving…" : "Save"}
            </button>
          </div>
        </BentoCard>
      </motion.div>

      {/* ── Timezone section ── */}
      <motion.div {...fadeUp(0.30)}>
        <SectionLabel>Timezone</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Your timezone" sub={deliveryPaused ? "Your local time zone for reports" : "Reminders arrive at 8 pm local time"}>
            <div className="flex items-center gap-2">
              <select
                aria-label="Your time zone"
                value={tz}
                onChange={(e) => setTz(e.target.value)}
                className="min-w-0 max-w-full text-sm bg-transparent border-b border-border/40 focus:border-primary/50 focus:outline-none pb-0.5 text-foreground transition-colors"
              >
                {!COMMON_TIMEZONES.includes(tz) && <option value={tz}>{tz.replace(/_/g, " ")}</option>}
                {COMMON_TIMEZONES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
              <button
                onClick={handleSaveTz}
                disabled={savingTz || !tz}
                className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
              >
                {savingTz ? "…" : "Save"}
              </button>
            </div>
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Connections section ── */}
      <motion.div {...fadeUp(0.33)}>
        <SectionLabel>Connections</SectionLabel>
        <BentoCard className="!py-1">
          <Row
            label="Google Calendar"
            sub={gcalConnected ? "Connected - today's events appear in your morning brief" : "Show today's schedule in your morning brief"}
          >
            <div className="flex items-center gap-2">
              {gcalConnected ? (
                <button
                  onClick={() => void handleDisconnect("googlecalendar")}
                  className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={() => void handleConnect("googlecalendar")}
                  className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  Connect
                </button>
              )}
            </div>
          </Row>
          <Row
            label="Gmail"
            sub={gmailConnected ? "Connected - email context included in morning brief" : "Include email context in your morning brief"}
          >
            <div className="flex items-center gap-2">
              {gmailConnected ? (
                <button onClick={() => void handleDisconnect("gmail")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</button>
              ) : (
                <button onClick={() => void handleConnect("gmail")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</button>
              )}
            </div>
          </Row>
          <Row
            label="ClickUp"
            sub={clickupConnected ? "Connected - sync projects on the Projects page" : "Sync your ClickUp projects into Daily Report"}
          >
            <div className="flex items-center gap-2">
              {clickupConnected ? (
                <button onClick={() => void handleDisconnect("clickup")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</button>
              ) : (
                <button onClick={() => void handleConnect("clickup")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</button>
              )}
            </div>
          </Row>
          <Row
            label="Trello"
            sub={trelloConnected ? "Connected - sync boards on the Projects page" : "Sync your Trello boards into Daily Report"}
          >
            <div className="flex items-center gap-2">
              {trelloConnected ? (
                <button onClick={() => void handleDisconnect("trello")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</button>
              ) : (
                <button onClick={() => void handleConnect("trello")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</button>
              )}
            </div>
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Plan section ── */}
      <motion.div {...fadeUp(0.36)}>
        <SectionLabel>Plan</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Current plan" sub={hasPaidAccess ? "Full access to all features" : "Core features included"}>
            <span className={cn(
              "text-xs font-semibold px-2.5 py-1 rounded-full",
              plan === "unlimited" ? "bg-violet-100 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300"
              : plan === "pro" ? "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
              : role === "admin" ? "bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
              : "bg-muted text-muted-foreground"
            )}>
              {role === "admin" ? "Admin" : plan.charAt(0).toUpperCase() + plan.slice(1)}
            </span>
          </Row>
          {!hasPaidAccess && (
            <div className="py-3.5 border-t border-border/40">
              <p className="text-sm text-muted-foreground mb-3">
                Upgrade to Pro for <span className="font-medium text-foreground">$12.99/month</span> - AI insights, affirmations, and visualizations.
              </p>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch("/api/checkout", { method: "POST" });
                    const data = await res.json() as { checkoutUrl?: string; error?: string };
                    if (data.checkoutUrl) window.location.href = data.checkoutUrl;
                    else toast.error(data.error ?? "Failed to start checkout");
                  } catch { toast.error("Failed to start checkout"); }
                }}
                className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                Upgrade to Pro →
              </button>
            </div>
          )}
          {plan === "pro" && (
            <Row label="Billing" sub="">
              <button
                onClick={async () => {
                  try {
                    const res = await fetch("/api/billing", { method: "POST" });
                    const data = await res.json() as { portalUrl?: string; error?: string };
                    if (data.portalUrl) window.open(data.portalUrl, "_blank");
                    else toast.error(data.error ?? "Failed to open billing portal");
                  } catch { toast.error("Failed to open billing portal"); }
                }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Manage →
              </button>
            </Row>
          )}
        </BentoCard>
      </motion.div>

      {/* ── Sign out ── */}
      <motion.div {...fadeUp(0.42)} className="pt-4">
        <button
          onClick={() => signOut()}
          className="w-full py-3 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
        >
          Sign out
        </button>
      </motion.div>

    </div>
  );
}
