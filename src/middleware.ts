import { NextResponse, type NextRequest } from "next/server";
import { matchAppRoute } from "@/lib/app-routes";
import { PIN_COOKIE, isDevBypass, pinEnabled, verifySessionToken } from "@/lib/pin-session";

// URLs that exist outside the app shell's own pages.
const OTHER_ROUTES = ["/login", "/api/drive/", "/files/", "/_next/", "/__nextjs"];

function isKnownPath(pathname: string) {
  if (OTHER_ROUTES.some((r) => pathname === r || pathname.startsWith(r))) return true;
  try {
    return matchAppRoute(pathname.split("/").filter(Boolean).map(decodeURIComponent)) !== null;
  } catch {
    return false; // malformed %-escape
  }
}

// Everything except /login needs the signed PIN cookie. With no LOCKER_PIN set
// no cookie can verify, so the whole app stays locked on /login.
async function pinGate(request: NextRequest) {
  const unlocked = await verifySessionToken(request.cookies.get(PIN_COOKIE)?.value);
  const onLogin = request.nextUrl.pathname === "/login";
  if (unlocked === onLogin) {
    // unlocked on /login -> into the app; locked anywhere else -> to /login
    const url = request.nextUrl.clone();
    url.pathname = onLogin ? "/" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export async function middleware(request: NextRequest) {
  // The PIN takes priority over SKIP_AUTH: with a PIN set, the dev bypass
  // can't be used to get around it.
  const response = !pinEnabled() && isDevBypass() ? NextResponse.next() : await pinGate(request);

  // Sign-in redirects (and anything else that isn't a plain pass-through)
  // win. Otherwise, an unknown URL must answer 404. The app's catch-all page
  // can't do this itself: it streams a loading screen first, so by the time
  // it knows the URL is bad the 200 status has already been sent.
  const passthrough = !response.headers.has("location");
  if (passthrough && !isKnownPath(request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
  }
  return response;
}

export const config = {
  matcher: [
    // Skip static assets and the PWA manifest/service worker; run on
    // everything else, including API/Server Action routes.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
