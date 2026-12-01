import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — Welllapse",
  description: "How Welllapse handles your photos, measurements, and wellness logs.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-[900px] px-5 pt-10 pb-28 md:px-10">
      <div className="border-b border-ink pb-6">
        <p className="label text-vermilion">Play Store &amp; Web · Compliance</p>
        <h1 className="mt-2 text-[clamp(2rem,5vw,3.4rem)] font-black uppercase leading-none tracking-[-0.04em]">
          Privacy Policy
        </h1>
        <p className="mt-3 font-serif text-xl italic text-graphite">
          Welllapse keeps your body check-in frames, meals, workouts, and meditation logs private on your own device.
        </p>
      </div>

      <section className="mt-8 space-y-6 text-[15px] leading-relaxed text-ink/90">
        <div className="border-b border-ink/15 pb-5">
          <p className="label mb-2">01 · Local-Only Storage</p>
          <p>
            Welllapse does not require an account or login. All daily check-in photos, body measurements, meal logs,
            activity entries, and meditation sessions are stored locally in your device&apos;s browser storage
            (IndexedDB and localStorage). They are not uploaded to external tracking servers or sold to third parties.
          </p>
        </div>

        <div className="border-b border-ink/15 pb-5">
          <p className="label mb-2">02 · Camera &amp; Photo Picker Access</p>
          <p>
            Camera access is requested solely when you choose to take a daily check-in frame or scan a meal photo.
            Photo uploads use your device&apos;s system Photo Picker without requesting broad gallery or external
            storage read permissions. Images are processed locally on your device.
          </p>
        </div>

        <div className="border-b border-ink/15 pb-5">
          <p className="label mb-2">03 · Third-Party Services &amp; Fonts</p>
          <p>
            The web application is served over HTTPS. Static typography assets may be requested from Google Fonts
            when online. Welllapse includes no third-party advertising SDKs or behavioral analytics trackers.
          </p>
        </div>

        <div className="border-b border-ink/15 pb-5">
          <p className="label mb-2">04 · Data Deletion &amp; Control</p>
          <p>
            You control 100% of your records. You can permanently erase all locally stored check-in frames and logs
            at any time from the{" "}
            <Link href="/delete-account" className="font-semibold text-vermilion underline">
              Data &amp; Account Deletion
            </Link>{" "}
            page, or by clearing app storage in your Android device settings / uninstalling the app.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link
            href="/delete-account"
            className="border border-ink bg-ink px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-paper transition-colors hover:bg-vermilion hover:border-vermilion"
          >
            Manage / Erase Data →
          </Link>
          <Link
            href="/"
            className="border border-ink/30 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-ink transition-colors hover:border-ink"
          >
            Back to Today
          </Link>
        </div>
      </section>
    </main>
  );
}
