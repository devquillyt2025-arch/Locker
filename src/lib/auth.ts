import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PIN_COOKIE, isDevBypass, pinEnabled, verifySessionToken } from "@/lib/pin-session";

export type AllowedUser = {
  id: string;
  email: string;
};

// The single owner's fixed user id. Every row in the database belongs to it.
const DEV_USER_ID = "00000000-0000-0000-0000-000000000001";

const owner = (): AllowedUser => ({
  id: process.env.DEV_USER_ID ?? DEV_USER_ID,
  email: process.env.ALLOWED_EMAIL ?? "dev@localhost",
});

// Belt-and-suspenders: middleware already redirects locked requests to
// /login, but Server Actions can be invoked directly (they're just POST
// endpoints), so every one of them calls this first rather than trusting
// the page it was rendered from.
//
// Wrapped in React `cache` so the layout, page and any actions in one
// request share a single cookie check instead of one each.
export const requireUser = cache(async function requireUser(): Promise<AllowedUser> {
  // Login-PIN mode (LOCKER_PIN set): a valid signed PIN cookie is the whole
  // login. Checked before SKIP_AUTH so that flag can't be used to skip the PIN.
  if (pinEnabled()) {
    if (!(await verifySessionToken((await cookies()).get(PIN_COOKIE)?.value))) redirect("/login");
    return owner();
  }

  if (isDevBypass()) return owner();

  // No PIN and no dev bypass: there is no way to sign in, so stay locked.
  redirect("/login");
});
