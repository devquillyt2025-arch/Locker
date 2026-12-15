import Image from "next/image";
import { LockerMark } from "@/components/shell/locker-mark";
import { pinEnabled } from "@/lib/pin-session";
import { PinForm } from "./pin-form";

// Rendered per request so it reflects LOCKER_PIN as the server sees it now,
// not as it was at build time.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const usePin = pinEnabled();

  return (
    <main className="login-surface grid min-h-dvh place-items-center px-4 py-[max(1.5rem,env(safe-area-inset-top),env(safe-area-inset-bottom))]">
      <section className="login-panel w-full max-w-sm rounded-[1.75rem] border bg-card">
        <div className="login-banner px-6 py-7 sm:px-8">
          <div className="login-banner-art" aria-hidden="true">
            <Image src="/locker-vault.webp" alt="" fill sizes="208px" priority />
          </div>
          <LockerMark className="size-11 rounded-[14px]" />
          <h1 className="mt-4 text-4xl leading-none font-semibold tracking-[-0.06em]">Locker</h1>
          <p className="mt-2.5 max-w-[18ch] text-sm leading-snug text-[#c7ddd3]">
            {usePin ? "Enter your PIN to unlock your vault." : "Your private index of documents, accounts and details."}
          </p>
        </div>
        <div className="p-6 sm:p-8">
          {usePin ? <PinForm /> : (
            <p className="rounded-xl border bg-muted px-4 py-3 text-sm text-muted-foreground">
              No login PIN is set on this server. Set <code>LOCKER_PIN</code> and <code>PIN_SESSION_SECRET</code>{" "}
              in the environment, then restart.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
