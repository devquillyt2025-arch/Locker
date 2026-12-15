"use client";

import { useActionState, useEffect, useRef } from "react";
import { LockKeyhole } from "lucide-react";
import { unlockAction, type UnlockState } from "@/app/pin-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PinForm() {
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlockAction, {});
  const input = useRef<HTMLInputElement>(null);

  // React clears the field after a submit; put the cursor back so a mistyped PIN can be retyped at once.
  useEffect(() => {
    if (state.error) input.current?.focus();
  }, [state]);

  return (
    <form action={action} className="space-y-3.5">
      <label htmlFor="locker-pin" className="block text-sm font-medium">PIN</label>
      <Input
        ref={input}
        id="locker-pin"
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? "pin-error" : undefined}
        required
        maxLength={64}
        className="h-12 bg-background text-center text-2xl tracking-[0.45em] md:h-12 md:text-2xl"
      />
      {state.error && (
        <p
          id="pin-error"
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="locker-primary h-12 w-full">
        <LockKeyhole /> {pending ? "Unlocking…" : "Unlock vault"}
      </Button>
    </form>
  );
}
