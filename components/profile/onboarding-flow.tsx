"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { PhotoCapture } from "@/components/capture/photo-capture";
import { usePhoto } from "@/components/capture/use-photo";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Steps } from "@/components/ui/steps";
import { ProfileFields, toDraft } from "./profile-fields";
import { submitProfile } from "./save-profile";

const STEPS = ["Face photo", "Full body", "About you"];

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [face, setFace] = usePhoto();
  const [body, setBody] = usePhoto();
  const [draft, setDraft] = useState(toDraft());
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const result = await submitProfile(draft, { photo: face }, { photo: body });
    if (result.ok) {
      router.replace("/wardrobe");
      return;
    }
    setError(result);
    setSaving(false);
  }

  return (
    <div>
      <Steps steps={STEPS} current={step} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25 }}
        >
          {step === 0 ? (
            <PhotoCapture
              label="Face photo"
              hint="Look straight at the camera in good light."
              guide="face"
              defaultFacing="user"
              value={face}
              cutout="face"
              onProcessing={setProcessing}
              onChange={setFace}
            />
          ) : step === 1 ? (
            <PhotoCapture
              label="Full-body photo"
              hint="Stand back so your whole body is in frame. A timer helps."
              guide="body"
              defaultFacing="user"
              defaultTimer={10}
              value={body}
              cutout="body"
              onProcessing={setProcessing}
              onChange={setBody}
            />
          ) : (
            <form id="onboarding-details" onSubmit={finish} noValidate className="space-y-6">
              <ProfileFields draft={draft} onChange={setDraft} error={error} />
              <FormError message={error && !error.field ? error.error : null} />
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
          <Button onClick={() => setStep(step + 1)} disabled={processing || (step === 0 ? !face : !body)}>
            Continue
          </Button>
        ) : (
          <Button type="submit" form="onboarding-details" disabled={saving}>
            {saving ? "Saving…" : "Finish setup"}
          </Button>
        )}
      </div>
    </div>
  );
}
