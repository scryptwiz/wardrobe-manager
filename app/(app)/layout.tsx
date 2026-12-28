import { Suspense } from "react";
import { AppNav } from "@/components/ui/app-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-16 border-b border-line/60" />}>
        <AppNav />
      </Suspense>
      {children}
    </>
  );
}
