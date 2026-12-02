"use client";

import { useEffect, useState } from "react";

export default function SwRegister() {
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting) {
          setUpdateWaiting(reg.waiting);
        }
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          if (!next) return;
          next.addEventListener("statechange", () => {
            if (next.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateWaiting(next);
            }
          });
        });
        reg.update().catch(() => {});
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!updateWaiting) return null;

  return (
    <div className="fixed top-3 right-3 left-3 z-[120] mx-auto flex max-w-[440px] items-center justify-between gap-3 border border-paper/30 bg-ink px-4 py-2.5 text-paper shadow-lg">
      <span className="font-mono text-[11px] uppercase tracking-[0.1em]">
        New app update ready
      </span>
      <button
        type="button"
        onClick={() => updateWaiting.postMessage({ type: "SKIP_WAITING" })}
        className="bg-vermilion px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white"
      >
        Update now
      </button>
    </div>
  );
}
