"use client";

import { Input, Picker, Textarea } from "@/components/ui/fields";
import { Switch } from "@cloudflare/kumo/components/switch";
import { Pressable } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ChangePassword } from "@/components/account/ChangePassword";
import { signOut } from "@/lib/auth-client";
import { BentoCard } from "@/components/bento/BentoCard";
import { setStillBackground, useStillBackground } from "@/hooks/useBackdropMotion";
import { cn } from "@/lib/utils";
import { Check } from "@/components/icons";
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

// ── Page ──────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { convexUserId, convexUser, account, isLoading } = useConvexUser();
  const { subscribe, subscribed } = usePushSubscription(convexUserId);
  const updateTimezone = useMutation(api.users.updateTimezone);
  const updateAnalysis = useMutation(api.users.updateAnalysis);
  const [savingAI, setSavingAI] = useState(false);
  const [savingDigest, setSavingDigest] = useState(false);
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
          <Row label="Today">
            <a className="q-link" href="/today#customize">Edit layout</a>
          </Row>
          <Row label="Daily report">
            <a className="q-link" href="/reports/daily#questions">Edit questions</a>
          </Row>
          <Row label="Agent connections">
            <a className="q-link" href="/agents">Connect an agent</a>
          </Row>
          <Row label="Applied IQ">
            <a className="q-link" href="/learn">Open</a>
          </Row>
          <div className="py-4">
            <div className="flex items-center flex-wrap justify-between gap-3">
              <span className="text-sm font-medium">Interface motion</span>
              <div className="q-switch" role="group" aria-label="Interface motion">
                {[false, true].map((value) => (
                  <Pressable
                    key={String(value)}
                    aria-pressed={still === value}
                    onClick={() => {
                      if (!setStillBackground(value)) toast("This setting will reset when you refresh.");
                    }}
                  >
                    {value ? "Still" : "System"}
                  </Pressable>
                ))}
              </div>
            </div>
          </div>
        </BentoCard>
      </motion.div>

      <motion.div {...fadeUp(0.16)}>
        <SectionLabel>Privacy</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Automatic AI analysis"
            sub={deliveryPaused
              ? "Send new and edited reports, that week’s entries and prior scores to OpenAI for search and weekly insights. Leave this off to use keyword search and request reviews yourself."
              : "Share reports, scores, goals and calendar context with OpenAI for search, briefs, drafts and visualizations. You can still request individual reviews when off."}>
            <Switch variant="neutral" aria-label="Automatic AI analysis" checked={convexUser?.automaticAI === true}
              disabled={savingAI} onCheckedChange={async enabled => {
                if (savingAI) return;
                setSavingAI(true);
                try {
                  await updateAnalysis({userId:convexUserId,enabled});
                  toast.success(enabled ? "Automatic analysis on." : "Automatic analysis off.");
                } catch { toast.error("Couldn’t update automatic analysis. Try again."); }
                finally { setSavingAI(false); }
              }} />
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Notifications section ── */}
      <motion.div {...fadeUp(0.19)}>
        <SectionLabel>Notifications</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Push notifications" sub={deliveryPaused ? undefined : "Daily at 8 pm"}>
            {deliveryPaused ? (
              <span className="text-xs text-muted-foreground">Paused</span>
            ) : subscribed ? (
              <span className="flex items-center gap-1.5 text-xs text-primary dark:text-primary font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                On
              </span>
            ) : (
              <Pressable
                onClick={subscribe}
                disabled={typeof window !== "undefined" && !("Notification" in window)}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-40"
              >
                Enable
              </Pressable>
            )}
          </Row>
          <Row label="Email digest" sub={deliveryPaused ? "Delivery paused" : "Monday summary and Sunday reminder"}>
            <Switch variant="neutral" aria-label="Email digest"
              checked={!emailOptOut} disabled={savingDigest}
              onCheckedChange={async enabled => {
                if (savingDigest) return;
                setSavingDigest(true);
                try {
                  await updateEmailOptOut({ userId: convexUserId, optOut: !enabled });
                  toast.success(deliveryPaused ? "Email preference saved." : enabled ? "Emails enabled." : "Emails turned off.");
                } catch { toast.error("Couldn’t save the email preference. Try again."); }
                finally { setSavingDigest(false); }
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
            <Input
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
            <Textarea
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
            <Pressable
              onClick={handleSaveProfile}
              disabled={savingProfile || !profileName.trim()}
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
            >
              {profileSaved ? <><Check className="w-3.5 h-3.5 text-primary" /> Saved</> : savingProfile ? "Saving…" : "Save"}
            </Pressable>
          </div>
          {process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private" && (
            <ChangePassword email={account?.email ?? ""} />
          )}
        </BentoCard>
      </motion.div>

      {/* ── Timezone section ── */}
      <motion.div {...fadeUp(0.30)}>
        <SectionLabel>Timezone</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Your timezone" sub={deliveryPaused ? undefined : "Reminders at 8 pm local time"}>
            <div className="flex items-center gap-2">
              <Picker
                aria-label="Your time zone"
                value={tz}
                onChange={(e) => setTz(e.target.value)}
                className="min-w-0 max-w-full text-sm bg-transparent border-b border-border/40 focus:border-primary/50 focus:outline-none pb-0.5 text-foreground transition-colors"
              >
                {!COMMON_TIMEZONES.includes(tz) && <option value={tz}>{tz.replace(/_/g, " ")}</option>}
                {COMMON_TIMEZONES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </Picker>
              <Pressable
                onClick={handleSaveTz}
                disabled={savingTz || !tz}
                className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
              >
                {savingTz ? "…" : "Save"}
              </Pressable>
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
            sub={gcalConnected ? "Connected" : undefined}
          >
            <div className="flex items-center gap-2">
              {gcalConnected ? (
                <Pressable
                  onClick={() => void handleDisconnect("googlecalendar")}
                  className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                >
                  Disconnect
                </Pressable>
              ) : (
                <Pressable
                  onClick={() => void handleConnect("googlecalendar")}
                  className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  Connect
                </Pressable>
              )}
            </div>
          </Row>
          <Row
            label="Gmail"
            sub={gmailConnected ? "Connected" : undefined}
          >
            <div className="flex items-center gap-2">
              {gmailConnected ? (
                <Pressable onClick={() => void handleDisconnect("gmail")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</Pressable>
              ) : (
                <Pressable onClick={() => void handleConnect("gmail")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</Pressable>
              )}
            </div>
          </Row>
          <Row
            label="ClickUp"
            sub={clickupConnected ? "Connected" : undefined}
          >
            <div className="flex items-center gap-2">
              {clickupConnected ? (
                <Pressable onClick={() => void handleDisconnect("clickup")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</Pressable>
              ) : (
                <Pressable onClick={() => void handleConnect("clickup")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</Pressable>
              )}
            </div>
          </Row>
          <Row
            label="Trello"
            sub={trelloConnected ? "Connected" : undefined}
          >
            <div className="flex items-center gap-2">
              {trelloConnected ? (
                <Pressable onClick={() => void handleDisconnect("trello")} className="text-xs text-muted-foreground hover:text-destructive transition-colors">Disconnect</Pressable>
              ) : (
                <Pressable onClick={() => void handleConnect("trello")} className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">Connect</Pressable>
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
              plan === "unlimited" ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-200 dark:text-neutral-200"
              : plan === "pro" ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-200 dark:text-neutral-200"
              : role === "admin" ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-300 dark:text-neutral-300"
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
              <Pressable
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
              </Pressable>
            </div>
          )}
          {plan === "pro" && (
            <Row label="Billing" sub="">
              <Pressable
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
              </Pressable>
            </Row>
          )}
        </BentoCard>
      </motion.div>

      {/* ── Sign out ── */}
      <motion.div {...fadeUp(0.42)} className="pt-4">
        <Pressable
          onClick={() => signOut()}
          className="w-full py-3 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
        >
          Sign out
        </Pressable>
      </motion.div>

    </div>
  );
}
