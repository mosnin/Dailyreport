"use client";

import { useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCallback, useState } from "react";
import { toast } from "@/components/ui/notifications";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const arr = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) arr[i] = rawData.charCodeAt(i);
  return arr.buffer;
}

export function usePushSubscription(userId: Id<"users"> | null) {
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const saveSubscription = useMutation(api.pushSubscriptions.saveSubscription);

  const subscribe = useCallback(async () => {
    if (!userId || subscribing) return;
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Push notifications are unavailable on this device.");
      return;
    }
    setSubscribing(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        if (permission === "denied") toast("Allow notifications for Reports in your browser settings.");
        return;
      }
      const worker = await navigator.serviceWorker.getRegistration();
      if (!worker?.active) {
        toast.error("Push notifications aren’t ready. Reload Reports and try again.");
        return;
      }
      const sub = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const json = sub.toJSON();
      await saveSubscription({
        userId,
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
      });
      setSubscribed(true);
    } catch {
      toast.error("We couldn’t turn on notifications. Check your browser settings and try again.");
    } finally {
      setSubscribing(false);
    }
  }, [userId, saveSubscription, subscribing]);

  return { subscribe, subscribed, subscribing };
}
