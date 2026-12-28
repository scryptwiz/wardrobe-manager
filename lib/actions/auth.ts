"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth } from "@/lib/auth/server";
import { queryOne } from "@/lib/db";
import { isBackendConfigured, isOwner } from "@/lib/env";

const credentials = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export type SignInState = { error: string | null; email: string };

const MISMATCH = "That email and password don't match.";

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!isBackendConfigured()) return { error: "The backend is not configured yet.", email };

  const parsed = credentials.safeParse({ email, password: String(formData.get("password") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  if (!isOwner(email)) return { error: MISMATCH, email };

  const { data, error } = await getAuth().signIn.email(parsed.data);
  if (error || !data?.user) return { error: MISMATCH, email };

  const profile = await queryOne("select id from profiles where id = $1", [data.user.id]);
  redirect(profile ? "/wardrobe" : "/onboarding");
}

export async function signOut() {
  if (!isBackendConfigured()) return;
  await getAuth().signOut();
}
