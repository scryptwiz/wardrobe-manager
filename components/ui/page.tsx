import { Suspense, ViewTransition, type ReactNode } from "react";

const nav = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <ViewTransition enter={nav} exit={nav} default="none">
      <main className={`mx-auto w-full flex-1 px-4 pt-6 pb-28 sm:px-6 md:pt-10 md:pb-16 ${wide ? "max-w-6xl" : "max-w-2xl"}`}>
        <Suspense fallback={<PageSkeleton />}>
          <ViewTransition enter="reveal" default="none">
            {children}
          </ViewTransition>
        </Suspense>
      </main>
    </ViewTransition>
  );
}

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="mb-2 text-xs font-medium tracking-[0.2em] text-accent uppercase">{eyebrow}</p> : null}
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-6">
      <div className="h-10 w-2/3 rounded-lg bg-raised" />
      <div className="h-72 rounded-xl bg-panel" />
      <div className="h-12 rounded-lg bg-panel" />
    </div>
  );
}
