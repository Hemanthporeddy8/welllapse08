"use client";

import Link from "next/link";
import { useState } from "react";
import { localStore } from "@/lib/local-store";

export default function DeleteAccountPage() {
  const [status, setStatus] = useState<"idle" | "clearing" | "done" | "error">("idle");

  async function handleErase() {
    setStatus("clearing");
    try {
      await localStore.clearAll();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  return (
    <main className="mx-auto max-w-[900px] px-5 pt-10 pb-28 md:px-10">
      <div className="border-b border-ink pb-6">
        <p className="label text-vermilion">Data Control · On-Device Storage</p>
        <h1 className="mt-2 text-[clamp(2rem,5vw,3.4rem)] font-black uppercase leading-none tracking-[-0.04em]">
          Delete Data &amp; Account
        </h1>
        <p className="mt-3 font-serif text-xl italic text-graphite">
          Welllapse stores all records locally on your device with no cloud account required.
        </p>
      </div>

      <section className="mt-8 space-y-6 text-[15px] leading-relaxed text-ink/90">
        <div className="border border-ink/20 bg-stock/60 p-6">
          <p className="label">Erase Everything On This Device</p>
          <p className="mt-2">
            Clicking below permanently deletes every check-in photo, body measurement, meal entry, workout log, and
            meditation session stored in this browser or Android app instance. This action cannot be undone.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleErase}
              disabled={status === "clearing"}
              className="cursor-pointer bg-vermilion px-5 py-3 text-[12px] font-bold uppercase tracking-[0.14em] text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {status === "clearing" ? "Erasing Local Storage..." : "Erase All Local Data"}
            </button>

            <Link
              href="/privacy"
              className="border border-ink/30 px-4 py-3 text-[12px] font-bold uppercase tracking-[0.12em] text-ink transition-colors hover:border-ink"
            >
              Read Privacy Policy
            </Link>
          </div>

          {status === "done" && (
            <p className="mt-4 font-mono text-[12px] uppercase tracking-[0.1em] text-teal">
              All local Welllapse photos and logs have been permanently erased from this device.
            </p>
          )}
          {status === "error" && (
            <p className="mt-4 font-mono text-[12px] uppercase tracking-[0.1em] text-vermilion">
              Could not clear IndexedDB automatically. Clear app storage in your Android or browser settings.
            </p>
          )}
        </div>

        <div className="border-t border-ink/15 pt-5">
          <p className="label mb-2">Android Device Removal</p>
          <p>
            Because Welllapse currently keeps data exclusively on your device without user accounts, uninstalling the
            app or clearing App Storage in Android Settings also removes all stored records immediately.
          </p>
        </div>
      </section>
    </main>
  );
}
