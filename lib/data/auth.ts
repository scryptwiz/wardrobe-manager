import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { getAuth } from "@/lib/auth/server";
import { isBackendConfigured, isOwner } from "@/lib/env";

export const getSession = cache(async () => {
  await io();
  if (!isBackendConfigured()) return null;
  const { data, error } = await getAuth().getSession();
  const user = data?.user;
  if (error || !user?.id || !isOwner(user.email)) return null;
  return { user: { id: user.id, email: user.email } };
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
