"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { PhotoCapture } from "@/components/capture/photo-capture";
import { usePhoto } from "@/components/capture/use-photo";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Photo } from "@/components/ui/photo";
import { Steps } from "@/components/ui/steps";
import { createItem } from "@/lib/actions/items";
import { discardPhotos, uploadPhoto } from "@/lib/photos/client";
import { firstIssue, itemDetailsSchema } from "@/lib/wardrobe";
import { EMPTY_DRAFT, ItemFields } from "./item-fields";

const STEPS = ["Front", "Back", "Details"];

export function AddItemFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [front, setFront] = usePhoto();
  const [back, setBack] = usePhoto();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!front || !back) return;
    const parsed = itemDetailsSchema.safeParse(draft);
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setSaving(true);
    setError(null);

    const uploads = await Promise.allSettled([uploadPhoto("items", front), uploadPhoto("items", back)]);
    const paths = uploads.flatMap((u) => (u.status === "fulfilled" ? [u.value] : []));
    if (paths.length < 2) {
      await discardPhotos(paths);
      setError({ error: "Could not upload the photos. Check your connection and try again." });
      setSaving(false);
      return;
    }

    try {
      const result = await createItem({ ...parsed.data, front_photo_path: paths[0], back_photo_path: paths[1] });
      if (!result.ok) {
        await discardPhotos(paths);
        setError(result);
        setSaving(false);
        return;
      }
    } catch {
      setError({ error: "Could not save this piece. Try again." });
      setSaving(false);
      return;
    }

    setStep(0);
    setFront(null);
    setBack(null);
    setDraft(EMPTY_DRAFT);
    setSaving(false);
    router.push("/wardrobe");
  }

  return (
    <div>
      <Steps steps={STEPS} current={step} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, rotateY: -12, x: 24 }}
          animate={{ opacity: 1, rotateY: 0, x: 0 }}
          exit={{ opacity: 0, rotateY: 12, x: -24 }}
          transition={{ duration: 0.25 }}
          style={{ transformPerspective: 1000 }}
        >
          {step === 0 ? (
            <PhotoCapture
              label="Front photo"
              hint="Lay the piece flat or hang it against a plain background."
              guide="garment"
              value={front}
              cutout="garment"
              onProcessing={setProcessing}
              onChange={setFront}
            />
          ) : step === 1 ? (
            <PhotoCapture
              label="Back photo"
              hint="Turn the piece over and capture the back."
              guide="garment"
              value={back}
              cutout="garment"
              onProcessing={setProcessing}
              onChange={setBack}
            />
          ) : (
            <form id="new-item" onSubmit={submit} noValidate className="space-y-7">
              <div className="flex gap-3">
                <Photo src={front?.previewUrl ?? null} alt="Front" className="aspect-[3/4] w-24 rounded-lg" />
                <Photo src={back?.previewUrl ?? null} alt="Back" className="aspect-[3/4] w-24 rounded-lg" />
              </div>
              <ItemFields
                draft={draft}
                onChange={(next) => {
                  setError(null);
                  setDraft(next);
                }}
                error={error}
              />
              <FormError message={error && !["name", "category"].includes(error.field ?? "") ? error.error : null} />
            </form>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 flex justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={saving || processing}>
            Back
          </Button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <Button onClick={() => setStep(step + 1)} disabled={processing || (step === 0 ? !front : !back)}>
            Continue
          </Button>
        ) : (
          <Button type="submit" form="new-item" disabled={saving}>
            {saving ? "Saving…" : "Add to wardrobe"}
          </Button>
        )}
      </div>
    </div>
  );
}
