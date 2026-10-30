import { Lock } from "lucide-react";
import { pinEnabled } from "@/lib/pin-session";
import { PinForm } from "./pin-form";

// Rendered per request so it reflects LOCKER_PIN as the server sees it now,
// not as it was at build time.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const usePin = pinEnabled();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-sidebar px-6">
      <div className="w-full max-w-sm rounded-3xl border bg-card p-8 text-center shadow-sm">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Lock className="size-6" />
        </span>
        <h1 className="mt-5 font-serif text-3xl font-medium tracking-tight">Locker</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {usePin ? "Enter your PIN to unlock." : "Your private index of documents, accounts and details."}
        </p>
        {usePin ? (
          <div className="mt-6">
            <PinForm />
          </div>
        ) : (
          <p className="mt-5 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
            No login PIN is set on this server. Set <code>LOCKER_PIN</code> and <code>PIN_SESSION_SECRET</code>{" "}
            in the environment, then restart.
          </p>
        )}
      </div>
    </div>
  );
}
