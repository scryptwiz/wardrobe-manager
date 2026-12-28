"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { Button } from "./button";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      disabled={pending}
      aria-label="Sign out"
      className={compact ? "px-3" : ""}
      onClick={() =>
        startTransition(async () => {
          await signOut();
          // A full reload clears any private state kept by hidden routes.
          window.location.replace("/");
        })
      }
    >
      <LogOut className="size-4" />
      {compact ? null : "Sign out"}
    </Button>
  );
}
