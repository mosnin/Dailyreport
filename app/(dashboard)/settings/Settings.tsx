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
import { DevicePreferences } from "@/components/DevicePreferences";
import { ChangePassword } from "@/components/account/ChangePassword";
import { signOut } from "@/lib/auth-client";
import { BentoCard } from "@/components/bento/BentoCard";
import { Segments } from "@/components/ui/segments";
import { setStillMotion, useStillSetting } from "@/hooks/useInterfaceMotion";
import { ArrowUpRight } from "@/components/icons";
import type { Toolkit } from "@/lib/composio";
import { toolNames, openLink, useIntegrationNotice } from "@/lib/tool-links";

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
  googlecalendar: "Show events for the selected day in Calendar",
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

export default function Settings({ portal, checkout }: { portal: boolean; checkout: boolean }) {
  const accountId = useExpectedAccount();
  const { convexUserId, convexUser, account, isLoading } = useConvexUser();
  const { subscribe, subscribed, subscribing } = usePushSubscription(convexUserId);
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
  const stale =
    !!original && (original.name !== convexUser?.name || original.bio !== (convexUser?.bio ?? ""));
  function startEdit() {
    if (!original) remember({ name: convexUser?.name ?? "", bio: convexUser?.bio ?? "" });
  }
  function cancelProfile() {
    setProfileName(undefined);
    setProfileBio(undefined);
    remember(null);
  }

  const still = useStillSetting();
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

  const [opening, setOpening] = useState<"billing" | "checkout" | null>(null);
  async function openPayment(target: "billing" | "checkout") {
    if (opening) return;
    setOpening(target);
    try {
      const response = await fetch("/api/" + target, {
        method: "POST",
        headers: { "X-Reports-Account": accountId },
      });
      const result = (await response.json()) as { portalUrl?: string; checkoutUrl?: string; error?: string };
      const url = target === "billing" ? result.portalUrl : result.checkoutUrl;
      if (!response.ok && result.error) return void toast.error(result.error);
      if (!response.ok || !url || new URL(url).protocol !== "https:") throw Error();
      window.location.assign(url);
    } catch {
      toast.error("We couldn’t open " + target + ". Try again later.");
    } finally {
      setOpening(null);
    }
  }

  const successToastShown = useRef(false);
  useEffect(() => {
    if (successToastShown.current || !convexUserId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("subscription") === "success") {
      successToastShown.current = true;
      if (checkout) {
        if (plan === "pro") toast.success("Your plan is now Pro.");
        else toast("We haven’t confirmed the plan change yet. Refresh Settings in a moment.");
      }
      window.history.replaceState(window.history.state, "", "/settings#plan");
    }
  }, [checkout, plan, convexUserId]);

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
      toast.error("We couldn’t save your profile. Your edits are still here. Try again.");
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
      toast.error("We couldn’t save your time zone. Try again.");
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
      <div id="account">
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
                <p>Your profile changed elsewhere. Cancel to load the latest version. Saving your draft will replace those changes.</p>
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
      </div>

      <div id="workspace">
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
          <Row label="Report style">
            <Link className="q-link" href="/customize">
              Choose a style
            </Link>
          </Row>
          <Row label="Applied IQ">
            <Link className="q-link" href="/learn">
              Open library
              <ArrowUpRight size={16} />
            </Link>
          </Row>
          <div className="py-4">
            <div className="flex items-center flex-wrap justify-between gap-3">
              <span className="text-sm font-medium">Interface motion</span>
              <Segments
                label="Interface motion"
                value={still ? "still" : "system"}
                options={[
                  { value: "system", label: "System" },
                  { value: "still", label: "Still" },
                ]}
                onChange={(value) => {
                  if (!setStillMotion(value === "still")) toast("Your browser couldn’t save this setting. It will reset when you reload.");
                }}
              />
            </div>
          </div>
          <DevicePreferences />
        </BentoCard>
      </div>

      <div id="privacy">
        <SectionLabel>Privacy</SectionLabel>
        <BentoCard className="!py-1">
          <Row
            label="Automatic AI analysis"
            sub={
              deliveryPaused
                ? "When you save a report, Reports sends it to OpenAI for search, along with that week’s entries and past scores for weekly insights. With this off, you can still search by keyword and request a review."
                : "Share reports, scores, goals and calendar details with OpenAI for search, summaries, drafts and visualizations. With this off, you can still request a review."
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
                  toast.success(enabled ? "Automatic AI analysis is on." : "Automatic AI analysis is off.");
                } catch {
                  toast.error("Couldn’t update automatic analysis. Try again.");
                } finally {
                  setSavingAI(false);
                }
              }}
            />
          </Row>
        </BentoCard>
      </div>

      {/* ── Notifications section ── */}
      <div id="alerts">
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
                disabled={subscribing}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-40"
              >
                {subscribing ? "Enabling…" : "Enable notifications"}
              </Pressable>
            )}
          </Row>
          <Row
            label="Email digest"
            sub={deliveryPaused ? "Delivery paused. You can still save your preference." : "Weekly summary on Monday and reminder on Sunday."}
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
                        ? "Email digest on."
                        : "Email digest off.",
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
      </div>

      {/* ── Timezone section ── */}
      <div>
        <SectionLabel>Time zone</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Local time" sub={deliveryPaused ? "Sets the date for reports, study sessions and streaks." : "Sets the date for reports, study sessions, streaks and reminders."}>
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
      </div>

      <div id="tools">
        <SectionLabel>Connections</SectionLabel>
        <BentoCard className="!py-1">
          {toolkits.map((platform) => {
            const name = toolNames[platform];
            const connected = integrations?.some((entry) => entry.platform === platform);
            if (!connected && !canConnect(platform)) return null;
            const purpose = canConnect(platform) ? purposes[platform] : "Existing connection";
            return (
              <Row key={platform} label={name} sub={connected ? "Connected · " + purpose : purpose}>
                {connected ? (
                  <Confirm
                    action="Disconnect"
                    label={"Disconnect " + name}
                    title={"Disconnect " + name + "?"}
                    detail="Reports will stop using this connection. Imported entries stay in your account. You can also revoke access in the provider’s settings."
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
      </div>

      {/* ── Plan section ── */}
      <div id="plan">
        <SectionLabel>Plan</SectionLabel>
        <BentoCard className="!py-1">
          <Row label="Current plan">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-neutral-900 text-neutral-200">
              {plan.charAt(0).toUpperCase() + plan.slice(1)}
            </span>
          </Row>
          {role === "admin" && <Row label="Account role"><span className="text-sm">Admin</span></Row>}
          {checkout && !hasPaidAccess && !convexUser?.creemCustomerId && (
            <Row label="Pro" sub="$12.99 per month for higher daily AI limits. Review the price and terms at checkout.">
              <Button variant="secondary" disabled={!!opening} onClick={() => void openPayment("checkout")}>
                {opening === "checkout" ? "Opening…" : "Review Pro plan"} <ArrowUpRight size={15} />
              </Button>
            </Row>
          )}
          {portal && convexUser?.creemCustomerId && (
            <Row label="Billing">
              <Button variant="secondary" disabled={!!opening} onClick={() => void openPayment("billing")}>
                {opening === "billing" ? "Opening…" : "Manage billing"} <ArrowUpRight size={15} />
              </Button>
            </Row>
          )}
        </BentoCard>
      </div>
    </div>
  );
}
