import Link from "next/link";
import { ArrowDown, ArrowRight, Camera, CloudRain, Lock, Rotate3d, ScanFace, Search, Shirt, Tag, WashingMachine } from "lucide-react";
import { CaptureDemo } from "@/components/landing/capture-demo";
import { HeroTitle } from "@/components/landing/hero-title";
import { LandingBackdrop } from "@/components/three/landing-backdrop";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { CATEGORIES } from "@/lib/wardrobe";

const steps = [
  { icon: ScanFace, title: "Set up yourself", body: "Add a face photo and a full-body photo once." },
  { icon: Camera, title: "Capture both sides", body: "Photograph the front and back of every piece." },
  { icon: Tag, title: "Name it if you like", body: "Use a nickname, the product name, or leave it blank." },
];

const features = [
  { icon: Rotate3d, title: "See every side", body: "Flip a piece from front to back or spin it on the turntable." },
  { icon: Search, title: "Find it fast", body: "Search by name or colour and filter your closet by category." },
  { icon: WashingMachine, title: "Track the laundry", body: "Mark what's being washed so you know what's ready to wear." },
  { icon: CloudRain, title: "Note the details", body: "Record colour, formality, warmth and whether a piece handles rain." },
];

const nav = [
  { href: "#how", label: "The rail" },
  { href: "#capture", label: "Capture" },
  { href: "#features", label: "Features" },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 flex items-center gap-3 text-xs font-medium tracking-[0.25em] text-accent uppercase">
      <span className="h-px w-8 bg-accent" />
      {children}
    </p>
  );
}

const panel = "rounded-xl border border-line/70 bg-ink/75 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.8)] backdrop-blur-md";

export default function LandingPage() {
  return (
    <div className="relative overflow-x-clip">
      <header className="fixed inset-x-0 top-0 z-20 border-b border-line/40 bg-ink/60 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-display text-base whitespace-nowrap text-cream sm:text-lg">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink">
              <Shirt className="size-4" />
            </span>
            Wardrobe Manager
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-8 text-sm text-muted md:flex">
            {nav.map(({ href, label }) => (
              <a key={href} href={href} className="transition-colors hover:text-cream">
                {label}
              </a>
            ))}
          </nav>
          <ButtonLink href="/wardrobe" variant="secondary" className="shrink-0 px-3 whitespace-nowrap sm:px-5">
            <span>
              Open<span className="hidden sm:inline"> wardrobe</span>
            </span>
          </ButtonLink>
        </div>
      </header>

      <main className="relative">
        <div className="relative">
          <LandingBackdrop />

          <div className="relative z-10">
            <section className="flex min-h-svh flex-col">
              <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-4 pt-24 pb-10 sm:px-6 md:justify-center md:pb-8">
                <div className="max-w-xl md:max-w-[min(36rem,44vw)]">
                  <Reveal>
                    <Eyebrow>Your personal wardrobe</Eyebrow>
                  </Reveal>
                  <HeroTitle />
                  <Reveal delay={0.5}>
                    <p className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">
                      Capture each piece from the front and back and keep your whole closet organised on any device.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3 md:mt-8">
                      <ButtonLink href="/wardrobe" className="group min-h-12 px-6 shadow-[0_10px_40px_-10px_rgba(224,164,88,0.7)]">
                        Enter your wardrobe <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                      </ButtonLink>
                      <a
                        href="#how"
                        aria-label="See how it works"
                        className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-line bg-ink/40 px-4 text-sm text-cream backdrop-blur transition-colors hover:border-accent sm:px-5"
                      >
                        <span className="hidden sm:inline">See how it works</span> <ArrowDown className="size-4" />
                      </a>
                    </div>
                    <ul className="mt-10 hidden gap-8 border-t border-line/60 pt-6 sm:flex">
                      {[
                        ["2", "sides per piece"],
                        [String(CATEGORIES.length), "categories"],
                        ["1", "private account"],
                      ].map(([value, label]) => (
                        <li key={label}>
                          <span className="block font-display text-3xl text-accent">{value}</span>
                          <span className="text-xs text-muted">{label}</span>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                </div>
              </div>
            </section>

            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <section id="how" className="relative flex min-h-svh flex-col justify-end pb-16 md:justify-center md:pb-0">
                <Reveal className={`max-w-md p-6 md:absolute md:top-24 md:right-6 md:max-w-[min(28rem,46vw)] ${panel}`}>
                  <Eyebrow>01 · The rail</Eyebrow>
                  <h2 className="font-display text-3xl sm:text-4xl">A closet you can browse from anywhere</h2>
                  <p className="mt-4 leading-relaxed text-muted">
                    Every piece sorted and searchable, with what&apos;s in the laundry marked so you always know
                    what&apos;s ready to wear.
                  </p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {CATEGORIES.map(({ value, plural }) => (
                      <li key={value} className="rounded-lg border border-line bg-raised/70 px-3 py-1.5 text-xs text-cream/80">
                        {plural}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </section>

              <section id="capture" className="flex min-h-svh flex-col justify-end pt-20 pb-16 md:justify-center md:pt-0 md:pb-0">
                <div className={`max-w-xl p-6 sm:p-8 md:max-w-[min(36rem,52vw)] md:p-6 lg:p-8 ${panel}`}>
                  <Reveal>
                    <Eyebrow>02 · Capture</Eyebrow>
                    <h2 className="font-display text-3xl sm:text-4xl">Front, back, done</h2>
                  </Reveal>
                  <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
                    <CaptureDemo />
                    <ol className="relative space-y-4 sm:space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-px before:bg-line">
                      {steps.map(({ icon: Icon, title, body }, i) => (
                        <li key={title}>
                          <Reveal delay={i * 0.1} className="relative flex gap-4">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-accent/40 bg-raised text-accent">
                              <Icon className="size-4" />
                            </span>
                            <div>
                              <h3 className="font-medium">{title}</h3>
                              <p className="text-sm text-muted">{body}</p>
                            </div>
                          </Reveal>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </section>

              <section className="flex min-h-svh flex-col items-center justify-end pb-16 text-center md:justify-start md:pt-28">
                <Reveal className="flex flex-col items-center">
                  <Eyebrow>03 · Begin</Eyebrow>
                  <h2 className="font-display text-4xl sm:text-6xl">
                    Start with <span className="text-accent italic">one piece</span>
                  </h2>
                  <p className="mt-4 flex items-center gap-2 text-muted">
                    <Lock className="size-4 text-accent" /> Your photos stay private to your account.
                  </p>
                  <ButtonLink href="/wardrobe" className="group mt-8 min-h-12 px-6 shadow-[0_10px_40px_-10px_rgba(224,164,88,0.7)]">
                    Open your wardrobe <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </ButtonLink>
                </Reveal>
              </section>
            </div>
          </div>
        </div>

        <section id="features" className="relative border-t border-line/60 bg-panel/40 px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <Reveal className="max-w-lg">
              <Eyebrow>Inside</Eyebrow>
              <h2 className="font-display text-4xl sm:text-5xl">Built around the clothes you have</h2>
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, body }, i) => (
                <li key={title}>
                  <Reveal delay={i * 0.08} className="h-full">
                    <div className="group h-full rounded-xl border border-line bg-panel p-6 transition duration-300 hover:-translate-y-1 hover:border-accent/60">
                      <span className="grid size-11 place-items-center rounded-lg bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-ink">
                        <Icon className="size-5" />
                      </span>
                      <h3 className="mt-6 font-display text-xl">{title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line/60 bg-ink px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
          <span className="font-display text-base text-cream">Wardrobe Manager</span>
          <Link href="/login" className="hover:text-cream">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
