import type { User } from "@supabase/supabase-js";

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;

  const appRole = user.app_metadata?.role as string | undefined;
  if (appRole === "admin") return true;

  const envList = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (envList.length === 0) return false;
  const email = (user.email || "").trim().toLowerCase();
  return email.length > 0 && envList.includes(email);
}