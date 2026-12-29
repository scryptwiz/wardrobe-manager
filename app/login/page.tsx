import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/auth";
import { missingEnv } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-10 inline-block text-base font-medium text-cream">
          Wardrobe Manager
        </Link>
        <h1 className="font-display text-4xl">Sign in</h1>
        <p className="mt-2 mb-8 text-muted">Open your wardrobe to add pieces and plan outfits</p>
        <Suspense fallback={<div className="h-64 rounded-xl border border-line bg-panel" />}>
          <LoginContent />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginContent() {
  if (await getSession()) redirect("/wardrobe");
  const missing = missingEnv();
  if (missing.length === 0) return <LoginForm />;
  return (
    <div className="rounded-xl border border-line bg-panel p-5 text-sm leading-relaxed text-muted">
      <p className="mb-2 font-medium text-cream">Neon isn&apos;t connected yet</p>
      Follow the setup steps in <code>README.md</code>. Missing from <code>.env.local</code>:
      <ul className="mt-2 list-inside list-disc font-mono text-xs break-all">
        {missing.map((key) => (
          <li key={key}>{key}</li>
        ))}
      </ul>
    </div>
  );
}
