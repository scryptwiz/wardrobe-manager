import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="font-display text-3xl">Nothing hanging here</h1>
      <p className="text-muted">This page or piece doesn&apos;t exist.</p>
      <ButtonLink href="/wardrobe">Back to wardrobe</ButtonLink>
    </main>
  );
}
