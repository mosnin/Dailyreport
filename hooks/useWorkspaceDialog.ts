"use client";

import { useEffect, useState } from "react";

// Kumo toasts have a dialog role too. A non-modal save notification
// must not block workspace shortcuts or Escape in the graph.
export function hasOpenModal() {
  return !!document.querySelector('dialog[open], :is([role=dialog], [role=alertdialog]):not([aria-modal=false])');
}

// Settings uses full document links. Consume the shortcut once, so a refresh
// after saving a layout or a question won't reopen the same dialog.
export function useWorkspaceDialog(fragment: string, enabled = true) {
  const [open, setOpen] = useState(
    () => enabled && typeof window !== "undefined" && window.location.hash === fragment,
  );
  useEffect(() => {
    if (open && enabled && window.location.hash === fragment)
      window.history.replaceState(window.history.state, "", location.pathname + location.search);
  }, [enabled, open, fragment]);
  return [open, setOpen] as const;
}
