import type { User } from "@supabase/supabase-js";

const DEFAULT_ADMIN_EMAILS = ["bulentayar@gmail.com"];

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;

  const metaRole =
    (user.app_metadata?.role as string | undefined) ||
    (user.user_metadata?.role as string | undefined);
  if (metaRole === "admin") return true;

  const envList = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const allowed = envList.length > 0 ? envList : DEFAULT_ADMIN_EMAILS;
  const email = (user.email || "").trim().toLowerCase();
  return email.length > 0 && allowed.includes(email);
}