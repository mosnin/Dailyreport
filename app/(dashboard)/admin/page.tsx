"use client";

import Link from "next/link";
import { useState } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Input } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Segments } from "@/components/ui/segments";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowLeft, Search, ShieldCheck, UserCheck } from "@/components/icons";

type Member = NonNullable<FunctionReturnType<typeof api.users.listAll>>[number];
type Change = { user: Member; field: "plan" | "role" };

const plans = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "unlimited", label: "Unlimited" },
] as const;

function planLabel(plan: Member["plan"]) {
  return plans.find(option => option.value === plan)?.label;
}

// Keep the person and previous value from the instant the dialog opened.
// A background refresh must never swap the action under someone's pointer.
function ReviewChange({ change, current, close }: {
  change: Change; current?: Member; close: () => void;
}) {
  const { field, user } = change;
  const [plan, setPlan] = useState(user.plan);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const updateRole = useMutation(api.users.adminUpdateRole);
  const updatePlan = useMutation(api.users.adminUpdatePlan);
  const grant = user.role !== "admin";
  const roleLabel = grant ? "Grant admin access" : "Remove admin access";
  const changed = current?.[field] !== user[field] || current?.email !== user.email;
  const blocked = pending || changed || (field === "plan" && plan === user.plan);

  async function apply() {
    if (blocked) return;
    const targetUserId = user._id;
    setFailed(false);
    setPending(true);
    try {
      if (field === "plan") {
        await updatePlan({ targetUserId, plan, expected: user.plan });
        toast.success(user.name + " now has the " + planLabel(plan) + " plan.");
      } else {
        await updateRole({ targetUserId, role: grant ? "admin" : "user", expected: user.role });
        toast.success(grant ? "Admin access granted." : "Admin access removed.");
      }
      close();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) close(); }}>
      <DialogContent showCloseButton={false}>
        <DialogTitle className="text-lg font-medium">
          {field === "plan" ? "Change plan" : roleLabel + "?"}
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
          <strong className="block text-foreground">{user.name}</strong>
          {user.email}
        </DialogDescription>
        {field === "plan" ? (
          <>
            <p>Changing from {planLabel(user.plan)} affects access only. Billing stays the same.</p>
            <fieldset disabled={pending || changed} className="min-w-0">
              <Segments label="New plan" value={plan} onChange={setPlan} options={plans}
                className="w-full [&_button]:min-h-11 [&_button]:min-w-0 [&_button]:px-1" />
            </fieldset>
          </>
        ) : (
          <p>{grant
            ? "Admins can see account names and email addresses, change plans and manage admin access. A verified email is required."
            : "They’ll lose access to account management. Their reports and learning history stay intact."}</p>
        )}
        {changed && !pending ? (
          <p role="alert">This account changed while you were reviewing it. Close this window and check the latest details.</p>
        ) : failed && (
          <p role="alert">{field === "role" && grant
            ? "Couldn’t grant access. Check the email verification and try again."
            : "Couldn’t confirm the change. Check your connection and try again."}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={pending} onClick={close}>{changed ? "Close" : "Cancel"}</Button>
          <Button disabled={blocked} onClick={apply}>{pending ? "Saving…" : field === "plan" ? "Change plan" : roleLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminPage() {
  const { convexUserId, isLoading } = useConvexUser();
  const users = useQuery(api.users.listAll);
  const [search, setSearch] = useState("");
  const [change, setChange] = useState<Change | null>(null);

  if (isLoading || users === undefined || (users && !convexUserId)) {
    return (
      <div className="space-y-5" role="status" aria-label="Loading accounts">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (!users) return (
    <section className="max-w-xl">
      <PageHeader title="Administration" subtitle="Only admins can manage accounts." />
      <Link className="inline-flex gap-2 items-center min-h-11" href="/today">
        <ArrowLeft size={17} /> Back to Today
      </Link>
    </section>
  );

  const term = search.trim().toLowerCase();
  const results = term ? users.filter(user =>
    user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term)) : users;
  const totals = [
    ["Accounts", users.length],
    ["Pro", users.filter(user => user.plan === "pro").length],
    ["Unlimited", users.filter(user => user.plan === "unlimited").length],
    ["Admins", users.filter(user => user.role === "admin").length],
  ] as const;

  return (
    <div className="max-w-4xl space-y-5 rq-accounts">
      <PageHeader eyebrow="Administration" title="Accounts" />
      <BentoCard>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {totals.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="text-2xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </BentoCard>
      <label className="flex items-center gap-3 border border-border rounded-lg px-3 focus-within:border-foreground">
        <Search size={17} />
        <Input type="search" aria-label="Search by name or email" placeholder="Search by name or email"
          className="w-full min-w-0 h-12 bg-transparent !outline-none" value={search}
          onChange={event => setSearch(event.target.value)} />
      </label>
      <p className="text-sm text-muted-foreground" role="status">
        {!results.length ? "No matching accounts. Try part of a name or email address." : results.length + (results.length === 1 ? " account" : " accounts")}
      </p>
      <ul className="divide-y divide-border border-y border-border">
        {results.map(user => {
          const admin = user.role === "admin";
          const self = convexUserId === user._id;
          const Icon = admin ? ShieldCheck : UserCheck;
          return (
            <li key={user._id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-[1_1_16rem] [overflow-wrap:anywhere]">
                <p className="font-medium">{user.name}{self && " (you)"}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm">
                  <Icon size={15} /> {admin ? "Admin" : "Member"} · {planLabel(user.plan)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="min-h-11" aria-haspopup="dialog"
                  aria-label={"Change plan for " + user.email}
                  onClick={() => setChange({ user, field: "plan" })}>Change plan</Button>
                {!self && (
                  <Button variant="secondary" className="min-h-11" aria-haspopup="dialog"
                    aria-label={(admin ? "Remove admin" : "Make admin") + " — " + user.email}
                    onClick={() => setChange({ user, field: "role" })}>{admin ? "Remove admin" : "Make admin"}</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {change && (
        <ReviewChange change={change} current={users.find(user => user._id === change.user._id)}
          close={() => setChange(null)} />
      )}
    </div>
  );
}
