// Use a disposable identity and a local Convex transport, with ordinary anchors
// so returning to an entry always exercises a full mount.
import { useState, useEffect, useCallback } from "react";
import { getFunctionName } from "convex/server";
const user = {
  id: TEST_SUBJECT,
  name: "Test Learner",
  email: "learner@example.test",
};
export const authClient = { useSession: () => ({ isPending: false, data: { user } }) };
export const signOut = () => {};
export const useConvexAuth = () => ({ isAuthenticated: true, isLoading: false });
export const useLinkStatus = () => ({ pending: false });
export const usePathname = () => location.pathname;
export const useSearchParams = () => new URLSearchParams(location.search);
export const useRouter = () => ({ push: (s) => location.assign(s) });
export default function Link({ prefetch, ...props }) {
  void prefetch;
  return <a {...props} />;
}

async function invoke(method, name, args, signal) {
  const result = await fetch("/fixture", {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method, name, args }),
  });
  if (!result.ok) throw Error("Fixture request failed " + name);
  return result.json();
}
export function useQuery(api, args) {
  const name = getFunctionName(api);
  const key = JSON.stringify([name, args]);
  const [data, setData] = useState({});
  useEffect(() => {
    const [query, parameters] = JSON.parse(key);
    if (parameters === "skip") return;
    let serial = 0;
    let controller;
    function cancel() {
      serial++;
      controller?.abort();
    }
    function refresh() {
      cancel();
      const id = serial;
      controller = new AbortController();
      invoke("query", query, parameters, controller.signal).then(
        (value) => {
          if (id === serial) setData({ key, value });
        },
        (err) => {
          if (err.name !== "AbortError" && id === serial) throw err;
        },
      );
    }
    refresh();
    window.addEventListener("saved", refresh);
    // A document navigation cancels the local HTTP transport. Have the
    // canceled subscription release its pending reads before it leaves.
    const restore = (event) => {
      if (event.persisted) refresh();
    };
    window.addEventListener("beforeunload", cancel);
    window.addEventListener("pagehide", cancel);
    window.addEventListener("pageshow", restore);
    return () => {
      cancel();
      window.removeEventListener("beforeunload", cancel);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("saved", refresh);
    };
  }, [key]);
  return data.key === key ? data.value : undefined;
}
export function useMutation(api) {
  const name = getFunctionName(api);
  return useCallback(
    async (args) => {
      const result = await invoke("mutation", name, args);
      window.dispatchEvent(new Event("saved"));
      return result;
    },
    [name],
  );
}
export function useAction(api) {
  const name = getFunctionName(api);
  return useCallback(async () => {
    window.dispatchEvent(new Event("review-request"));
    await new Promise((r) => setTimeout(r, 500));
    if (name === "ai:generateSubmitCallback") return "Review the observed delay.";
    throw Error("Offline AI");
  }, [name]);
}
