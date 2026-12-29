"use client";

import { type ReactNode } from "react";
import { Toast } from "@cloudflare/kumo/primitives/toast";
import { CircleCheck, InfoIcon, TriangleAlertIcon, XCircle, X } from "@/components/icons";

const icons = { success: CircleCheck, info: InfoIcon, warning: TriangleAlertIcon, error: XCircle };
type Kind = keyof typeof icons;
type Options = { duration?: number; icon?: ReactNode };
const manager = Toast.createToastManager<{ icon?: ReactNode }>();
function notify(type: Kind) {
  return (title: string, { duration, icon }: Options = {}) => {
    manager.add({
      title,
      type,
      priority: type === "error" ? "high" : "low",
      timeout: duration ?? (type === "error" ? 8500 : type === "success" ? 3200 : 5000),
      data: { icon },
    });
  };
}
export const toast = Object.assign(notify("info"), {
  success: notify("success"),
  info: notify("info"),
  warning: notify("warning"),
  error: notify("error"),
});

function Notices() {
  const { toasts } = Toast.useToastManager<{ icon?: ReactNode }>();
  return (
    <Toast.Portal>
      <Toast.Viewport className="rq-notices">
        {toasts.map((item) => {
          const Icon = icons[item.type as Kind] ?? InfoIcon;
          return (
            <Toast.Root
              key={item.id}
              toast={item}
              data-kind={item.type}
              className="rq-notice"
              swipeDirection={["left", "right"]}
            >
              {/* Keep dynamic SVG outside the subtree measured by Kumo's mutation observer. */}
              <div>
                {item.data?.icon ?? <Icon />}
                <Toast.Content>
                  <Toast.Title />
                </Toast.Content>
              </div>
              <Toast.Close aria-label="Dismiss">
                <X size={16} />
              </Toast.Close>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} limit={2}>
      <Notices />
    </Toast.Provider>
  );
}
