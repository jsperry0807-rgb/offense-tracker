/**
 * Edge/proxy entry point for the app.
 *
 * Responsibilities:
 * - attach security headers to every response;
 * - rate-limit general routes and the more sensitive Auth.js routes;
 * - skip static assets, platform healthchecks, and speculative prefetches.
 *
 * Rate limiting is in-memory (see `lib/rate-limit.ts`), so it is suitable for a
 * single-instance pilot rather than a horizontally scaled deployment.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { checkRateLimit, type RateLimitResult } from "@/lib/rate-limit";
import { SECURITY_HEADERS } from "@/lib/security-headers";

/** Read a positive integer environment override, falling back when invalid. */
function intFromEnv(name: string, fallback: number) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

// General pages, route handlers, and server actions.
const APP_LIMIT = intFromEnv("RATE_LIMIT_MAX", 300);
const APP_WINDOW_MS = intFromEnv("RATE_LIMIT_WINDOW_MS", 60_000);

// Auth.js routes are more sensitive, so they get a smaller budget.
const AUTH_LIMIT = intFromEnv("AUTH_RATE_LIMIT_MAX", 60);
const AUTH_WINDOW_MS = intFromEnv("AUTH_RATE_LIMIT_WINDOW_MS", 5 * 60_000);

/**
 * Best-effort client IP used as the rate-limit key.
 *
 * Railway and most reverse proxies set `X-Forwarded-For`. If the app is ever
 * exposed directly, untrusted clients can spoof this header; put it behind a
 * proxy that overwrites the header before relying on it.
 */
function clientAddress(request: NextRequest) {
  // Railway and most reverse proxies set X-Forwarded-For. If the app is ever
  // exposed directly, untrusted clients can spoof this header; put it behind a
  // proxy that overwrites X-Forwarded-For before relying on it.
  const forwarded = request.headers.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();
  if (firstForwarded) return firstForwarded;

  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

/**
 * Apply security headers to a response and, when available, standard
 * `RateLimit-*` headers for clients that want to back off proactively.
 */
function withResponseHeaders(response: NextResponse, result?: RateLimitResult) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }

  if (result) {
    response.headers.set("RateLimit-Limit", String(result.limit));
    response.headers.set("RateLimit-Remaining", String(result.remaining));
    response.headers.set(
      "RateLimit-Reset",
      String(Math.max(0, Math.ceil((result.resetAt - Date.now()) / 1000))),
    );
  }

  return response;
}

/**
 * Handle one request: pass healthchecks and prefetches through untouched, then
 * enforce the appropriate rate-limit bucket. Rejections return a plain-text 429
 * with `Retry-After` so both browsers and scripts can recover.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Platform healthchecks should never consume the budget.
  if (pathname === "/api/health") {
    return withResponseHeaders(NextResponse.next());
  }

  // Link prefetches are speculative; don't let them exhaust a real user's budget.
  if (
    request.headers.get("next-router-prefetch") ||
    request.headers.get("purpose") === "prefetch"
  ) {
    return withResponseHeaders(NextResponse.next());
  }

  const isAuthRoute = pathname.startsWith("/api/auth");
  const result = checkRateLimit(
    `${isAuthRoute ? "auth" : "app"}:${clientAddress(request)}`,
    isAuthRoute ? AUTH_LIMIT : APP_LIMIT,
    isAuthRoute ? AUTH_WINDOW_MS : APP_WINDOW_MS,
  );

  if (!result.allowed) {
    const response = new NextResponse(
      "Too many requests. Please wait and try again.\n",
      {
        status: 429,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": String(result.retryAfterSeconds),
        },
      },
    );
    return withResponseHeaders(response, result);
  }

  return withResponseHeaders(NextResponse.next(), result);
}

/**
 * Proxy matcher: every route except build assets and static files.
 *
 * Server actions POST to their page route, so they remain covered.
 */
export const config = {
  matcher: [
    // Apply to every route except build assets and static files. Server actions
    // POST to their page route, so they remain covered by this matcher.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff|woff2|ttf|otf)$).*)",
  ],
};
