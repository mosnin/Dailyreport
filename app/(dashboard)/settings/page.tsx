"use client";
import { useExpectedAccount } from "@/components/AccountBoundary";

import Link from "next/link";
import { PageHeader } from "@/components/bento/PageHeader";
import { Confirm } from "@/components/ui/confirm";
import { Button } from "@/components/ui/button";
import { Form, Input, Picker, Textarea } from "@/components/ui/fields";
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
import { ArrowUpRight } from "@/components/icons";
import type { Toolkit } from "@/lib/composio";
import { toolNames, openLink, useIntegrationNotice } from "@/lib/tool-links";
import { motion } from "motion/react";
import { fadeUp } from "@/lib/motion";

// Scheduled delivery runs on the Convex backend only. Continue to save
// the user’s preference while the private journal is active.
const deliveryPaused = process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private";

const toolkits = Object.keys(toolNames) as (keyof typeof toolNames)[];
function canConnect(platform: keyof typeof toolNames): platform is Toolkit {
  return Object.hasOwn(purposes, platform);
}
const purposes: Record<Toolkit, string> = {
  trello: "Import open boards as projects",
  clickup: "Import spaces as projects",
  googlecalendar: "View events for a day in Calendar",
};

const COMMON_TIMEZONES =
  typeof Intl.supportedValuesOf === "function"
    ? ["UTC", ...Intl.supportedValuesOf("timeZone")]
    : [
        "UTC",
        "America/New_York",
        "America/Chicago",
        "America/Denver",
        "America/Los_Angeles",
        "America/Anchorage",
        "Pacific/Honolulu",
        "America/Toronto",
        "America/Vancouver",
        "America/Mexico_City",
        "America/Sao_Paulo",
        "Europe/London",
        "Europe/Paris",
        "Europe/Berlin",
        "Europe/Moscow",
        "Asia/Dubai",
        "Asia/Kolkata",
        "Asia/Singapore",
        "Asia/Tokyo",
        "Asia/Seoul",
        "Australia/Sydney",
        "Pacific/Auckland",
      ];

// ── Section label ─────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="q-label mb-2">{children}</h2>;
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
  const accountId = useExpectedAccount();
  const { convexUserId, convexUser, account, isLoading } = useConvexUser();
  const { subscribe, subscribed } = usePushSubscription(convexUserId);
  const updateTimezone = useMutation(api.users.updateTimezone);
  const updateAnalysis = useMutation(api.users.updateAnalysis);
  const [savingAI, setSavingAI] = useState(false);
  const [savingDigest, setSavingDigest] = useState(false);
  const updateEmailOptOut = useMutation(api.users.updateEmailOptOut);
  const updateProfile = useMutation(api.users.updateProfile);
  const [linking, link] = useState<Toolkit | null>(null);
  const removeIntegration = useMutation(api.integrations.removeIntegration);

  const integrations = useQuery(
    api.integrations.getUserIntegrations,
    convexUserId ? { userId: convexUserId } : "skip",
  );
  useIntegrationNotice(integrations);

  const [editedName, setProfileName] = useState<string>();
  const profileName = editedName ?? convexUser?.name ?? "";
  const [editedBio, setProfileBio] = useState<string>();
  const profileBio = editedBio ?? convexUser?.bio ?? "";
  const [savingProfile, setSavingProfile] = useState(false);
  const [original, remember] = useState<{ name: string; bio: string } | null>(null);
  const stale = !!original && (original.name !== convexUser?.name || original.bio !== (convexUser?.bio ?? ""));
  function startEdit() {
    if (!original) remember({ name: convexUser?.name ?? "", bio: convexUser?.bio ?? "" });
  }
  function cancelProfile() {
    setProfileName(undefined);
    setProfileBio(undefined);
    remember(null);
  }

  const still = useStillBackground();
  const [editedZone, setTz] = useState<string>();
  const tz =
    editedZone ??
    convexUser?.timezone ??
    (Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York");
  const [savingTz, setSavingTz] = useState(false);

  const emailOptOut = convexUser?.emailOptOut ?? false;
  const plan = convexUser?.plan ?? "free";
  const role = convexUser?.role ?? "user";
  const hasPaidAccess = plan === "pro" || plan === "unlimited" || role === "admin";

  const successToastShown = useRef(false);
  useEffect(() => {
    if (successToastShown.current || !convexUserId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("subscription") === "success") {
      successToastShown.current = true;
      if (hasPaidAccess) toast.success("Subscription active.");
      else toast("Checking your subscription. Refresh in a moment to see the latest plan.");
      window.history.replaceState({}, "", "/settings");
    }
  }, [hasPaidAccess, convexUserId]);

  async function connect(tool: Toolkit) {
    if (linking) return;
    link(tool);
    try {
      await openLink(tool, "settings", accountId);
    } catch {
      toast.error("Couldn’t open " + toolNames[tool] + ". Try again later.");
    } finally {
      link(null);
    }
  }

  async function handleSaveProfile() {
    if (!convexUserId || !profileName.trim() || !original || stale || savingProfile) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        userId: convexUserId,
        name: profileName.trim(),
        bio: profileBio.trim() || undefined,
        expected: original,
      });
      cancelProfile();
      toast.success("Profile saved.");
    } catch {
      toast.error("Couldn’t update your profile. Check your connection and try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveTz() {
    if (!convexUserId || !tz || savingTz) return;
    setSavingTz(true);
    try {
      await updateTimezone({ userId: convexUserId, timezone: tz });
      setTz(undefined);
      toast.success("Time zone saved.");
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
    <div className="q-settings max-w-2xl mx-auto space-y-6 pb-5">
      <PageHeader
        title="Settings"
        eyebrow="Reports & Applied IQ"
        action={
          <Button variant="secondary" onClick={() => signOut()}>
            Sign out
          </Button>
        }
      />
      <nav aria-label="Settings sections" className="rq-settings-index">
        {[
          ["account", "Account"],
          ["workspace", "Workspace"],
          ["privacy", "Privacy"],
          ["alerts", "Notifications"],
          ["tools", "Connections"],
          ["plan", "Plan"],
        ].map(([id, label]) => (
          <a key={id} href={"#" + id}>
            {label}
          </a>
        ))}
      </nav>
      <motion.div {...fadeUp(0.06)} id="account">
        <SectionLabel>Account</SectionLabel>
        <BentoCard>
          <div className="flex items-center gap-3 mb-5">
            <span className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-lg font-semibold shrink-0">
              {(convexUser?.name?.[0] || account?.email?.[0] || "?").toUpperCase()}
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold wrap-anywhere">
                {convexUser?.name || account?.name || "Your profile"}
              </h3>
              <p className="text-sm wrap-anywhere text-muted-foreground">
                {account?.email || convexUser?.email}
              </p>
            </div>
          </div>
          <Form
            className="rq-entry grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveProfile();
            }}
          >
            <label>
              Name
              <Input
                type="text"
                autoComplete="name"
                required
                value={profileName}
                disabled={savingProfile}
                onChange={(e) => {
                  startEdit();
                  setProfileName(e.target.value);
                }}
              />
            </label>
            <label>
              About you
              <Textarea
                rows={2}
                value={profileBio}
                disabled={savingProfile}
                onChange={(e) => {
                  startEdit();
                  setProfileBio(e.target.value);
                }}
                placeholder="What are you working toward?"
              />
            </label>
            {stale && (
              <div role="alert" className="rq-conflict">
                <p>Your profile changed elsewhere. Cancel to see the saved version or keep your draft.</p>
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => remember({ name: convexUser?.name ?? "", bio: convexUser?.bio ?? "" })}
                >
                  Keep my draft
                </Button>
              </div>
            )}
            {original && (
              <div className="flex gap-3 justify-end">
                <Button variant="secondary" type="button" disabled={savingProfile} onClick={cancelProfile}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingProfile || stale || !profileName.trim()}>
                  {savingProfile ? "Saving…" : "Save profile"}
                </Button>
              </div>
            )}
          </Form>
          {deliveryPaused && <ChangePassword email={account?.email ?? ""} />}
        </BentoCard>
      </motion.div>

      <motion.div id="workspace" {...fadeUp(0.12)}>
        <SectionLabel>Workspace</SectionLabel>
        <BentoCard className="!py-2">
          <Row label="Today">
            <a className="q-link" href="/today#customize">
              Edit layout
            </a>
          </Row>
          <Row label="Daily report">
            <a className="q-link" href="/reports/daily#questions">
              Edit questions
            </a>
          </Row>
          <Row label="Agent connections">
            <Link className="q-link" href="/agents">
              Connect an agent
            </Link>
          </Row>
          <Row label="Writing preferences">
            <Link className="q-link" href="/customize">
              Choose a style
            </Link>
          </Row>
          <Row label="Applied IQ">
            <Link className="q-link" href="/learn">
              Open
              <ArrowUpRight size={16} />
            </Link>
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

      <motion.div id="privacy" {...fadeUp(0.16)}>
        <SectionLabel>Privacy</SectionLabel>
        <BentoCard className="!py-1">
          <Row
            label="Automatic AI analysis"
            sub={
              deliveryPaused
                ? "Send new and edited reports, that week’s entries and prior scores to OpenAI for search and weekly insights. Leave this off to use keyword search and request reviews yourself."
                : "Share reports, scores, goals and calendar context with OpenAI for search, briefs, drafts and visualizations. You can still request individual reviews when off."
            }
          >
            <Switch
              variant="neutral"
              aria-label="Automatic AI analysis"
              checked={convexUser?.automaticAI === true}
              disabled={savingAI}
              onCheckedChange={async (enabled) => {
                if (savingAI) return;
                setSavingAI(true);
                try {
                  await updateAnalysis({ userId: convexUserId, enabled });
                  toast.success(enabled ? "Automatic analysis on." : "Automatic analysis off.");
                } catch {
                  toast.error("Couldn’t update automatic analysis. Try again.");
                } finally {
                  setSavingAI(false);
                }
              }}
            />
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Notifications section ── */}
      <motion.div id="alerts" {...fadeUp(0.19)}>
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
          <Row
            label="Email digest"
            sub={deliveryPaused ? "Delivery paused" : "Monday summary and Sunday reminder"}
          >
            <Switch
              variant="neutral"
              aria-label="Email digest"
              checked={!emailOptOut}
              disabled={savingDigest}
              onCheckedChange={async (enabled) => {
                if (savingDigest) return;
                setSavingDigest(true);
                try {
                  await updateEmailOptOut({ userId: convexUserId, optOut: !enabled });
                  toast.success(
                    deliveryPaused
                      ? "Email preference saved."
                      : enabled
                        ? "Emails enabled."
                        : "Emails turned off.",
                  );
                } catch {
                  toast.error("Couldn’t save the email preference. Try again.");
                } finally {
                  setSavingDigest(false);
                }
              }}
            />
          </Row>
        </BentoCard>
      </motion.div>

      {/* ── Timezone section ── */}
      <motion.div {...fadeUp(0.3)}>
        <SectionLabel>Time zone</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Local time" sub={deliveryPaused ? undefined : "Reminders at 8 pm local time"}>
            <div className="flex items-center gap-2 max-w-full">
              <Picker
                aria-label="Your time zone"
                value={tz}
                disabled={savingTz}
                onChange={(e) => setTz(e.target.value)}
                className="min-w-0 max-w-full text-sm bg-transparent border-b border-border/40 focus:border-primary/50 focus:outline-none pb-0.5 text-foreground transition-colors"
              >
                {!COMMON_TIMEZONES.includes(tz) && <option value={tz}>{tz.replace(/_/g, " ")}</option>}
                {COMMON_TIMEZONES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </Picker>
              <Pressable
                onClick={handleSaveTz}
                aria-label="Save time zone"
                disabled={savingTz || !tz || tz === convexUser?.timezone}
                className="rq-text-link min-h-11 min-w-11 disabled:opacity-50"
              >
                {savingTz ? "…" : "Save"}
              </Pressable>
            </div>
          </Row>
        </BentoCard>
      </motion.div>

      <motion.div id="tools" {...fadeUp(0.33)}>
        <SectionLabel>Connections</SectionLabel>
        <BentoCard className="!py-1">
          {toolkits.map((platform) => {
            const name = toolNames[platform];
            const connected = integrations?.some((entry) => entry.platform === platform);
            if (!connected && !canConnect(platform)) return null;
            const purpose = canConnect(platform) ? purposes[platform] : "Linked previously";
            return (
              <Row key={platform} label={name} sub={connected ? "Connected · " + purpose : purpose}>
                {connected ? (
                  <Confirm
                    action="Disconnect"
                    label={"Disconnect " + name}
                    title={"Disconnect " + name + "?"}
                    detail="Reports will stop using this connection. Imported entries will stay in your account. You can revoke provider permissions separately."
                    className="rq-text-link"
                    onConfirm={async () => {
                      await removeIntegration({ userId: convexUserId, platform });
                      toast.success(name + " disconnected.");
                    }}
                  >
                    Disconnect
                  </Confirm>
                ) : (
                  <Pressable
                    className="rq-text-link"
                    disabled={!integrations || !!linking}
                    onClick={() => {
                      if (canConnect(platform)) void connect(platform);
                    }}
                    aria-label={"Connect " + name}
                  >
                    {linking === platform ? "Opening…" : "Connect"}
                  </Pressable>
                )}
              </Row>
            );
          })}
        </BentoCard>
      </motion.div>

      {/* ── Plan section ── */}
      <motion.div id="plan" {...fadeUp(0.36)}>
        <SectionLabel>Plan</SectionLabel>
        <BentoCard className="!py-1">
          <Row
            label="Current plan"
            sub={hasPaidAccess ? "Full access to all features" : "Core features included"}
          >
            <span
              className={cn(
                "text-xs font-semibold px-2.5 py-1 rounded-full",
                plan === "unlimited"
                  ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-200 dark:text-neutral-200"
                  : plan === "pro"
                    ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-200 dark:text-neutral-200"
                    : role === "admin"
                      ? "bg-neutral-900 dark:bg-neutral-950/40 text-neutral-300 dark:text-neutral-300"
                      : "bg-muted text-muted-foreground",
              )}
            >
              {role === "admin" ? "Admin" : plan.charAt(0).toUpperCase() + plan.slice(1)}
            </span>
          </Row>
          {!hasPaidAccess && (
            <div className="py-3.5 border-t border-border/40">
              <p className="text-sm text-muted-foreground mb-3">
                Upgrade to Pro for <span className="font-medium text-foreground">$12.99/month</span> - AI
                insights, affirmations, and visualizations.
              </p>
              <Pressable
                onClick={async () => {
                  try {
                    const res = await fetch("/api/checkout", { method: "POST" });
                    const data = (await res.json()) as { checkoutUrl?: string; error?: string };
                    if (data.checkoutUrl) window.location.href = data.checkoutUrl;
                    else toast.error(data.error ?? "Failed to start checkout");
                  } catch {
                    toast.error("Failed to start checkout");
                  }
                }}
                className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                Upgrade to Pro <ArrowUpRight size={15} />
              </Pressable>
            </div>
          )}
          {plan === "pro" && (
            <Row label="Billing" sub="">
              <Pressable
                onClick={async () => {
                  try {
                    const res = await fetch("/api/billing", { method: "POST" });
                    const data = (await res.json()) as { portalUrl?: string; error?: string };
                    if (data.portalUrl) window.open(data.portalUrl, "_blank");
                    else toast.error(data.error ?? "Failed to open billing portal");
                  } catch {
                    toast.error("Failed to open billing portal");
                  }
                }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Manage billing <ArrowUpRight size={15} />
              </Pressable>
            </Row>
          )}
        </BentoCard>
      </motion.div>
    </div>
  );
}
