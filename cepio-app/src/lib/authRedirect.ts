export function buildAuthCallbackUrl(nextPath = "/"): string {
  if (typeof window === "undefined") return nextPath;
  const url = new URL("/auth/callback", window.location.origin);
  url.searchParams.set("next", nextPath);
  return url.toString();
}

export function getPostAuthRedirect(fallback = "/"): string {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next");
  if (!next || !next.startsWith("/")) return fallback;
  return next;
}
