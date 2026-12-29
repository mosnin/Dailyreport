"use client";

import { useState, useSyncExternalStore } from "react";
import { Switch } from "@cloudflare/kumo/components/switch";
import { openingSound, observeOpeningSound, setOpeningSound } from "@/lib/app-launch";
import { installMethod, watchInstall, requestInstall } from "@/lib/install";
import { Download, Share } from "@/components/icons";
import { toast } from "@/components/ui/notifications";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const unavailable = () => null;
const enabled = () => true;

export function DevicePreferences() {
  const method = useSyncExternalStore(watchInstall, installMethod, unavailable);
  const sound = useSyncExternalStore(observeOpeningSound, openingSound, enabled);
  const [show, setShow] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between gap-4 py-4 border-t border-border/40">
        <div>
          <p className="text-sm font-medium">Opening sound</p>
          <p id="opening-sound-help" className="text-xs text-muted-foreground mt-1">
            On this device, play a chime when you open the mobile app or sign in on the web.
          </p>
        </div>
        <Switch variant="neutral" aria-label="Opening sound" aria-describedby="opening-sound-help"
          checked={sound} onCheckedChange={on => {
            if (!setOpeningSound(on)) toast("Your browser couldn’t save this setting. It will reset when you reload.");
          }} />
      </div>
      {method && (
        <div className="py-3 border-t border-border/40">
          <Button variant="secondary" className="min-h-11"
            aria-haspopup={method === "share" ? "dialog" : undefined}
            onClick={() => {
              if (method === "share") setShow(true);
              else void requestInstall().catch(() => toast.error("Couldn’t open the installer. Try your browser’s menu."));
            }}>
            <Download size={16} /> {method === "share" ? "Add to Home Screen" : "Install Reports"}
          </Button>
          <Dialog open={show} onOpenChange={setShow}>
            <DialogContent showCloseButton={false}>
              <DialogTitle className="text-lg font-medium">Add Reports to your Home Screen</DialogTitle>
              <DialogDescription>Open Reports in Safari on your iPhone or iPad.</DialogDescription>
              <ol className="list-decimal pl-5 space-y-2">
                <li>Tap <Share className="inline align-text-bottom" size={16} /> Share in Safari’s toolbar or menu.</li>
                <li>Choose Add to Home Screen.</li>
                <li>Leave Open as Web App on, then tap Add.</li>
              </ol>
              <Button onClick={() => setShow(false)}>Done</Button>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </>
  );
}
