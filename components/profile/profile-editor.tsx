"use client";

import { useCallback, useState } from "react";
import { PhotoCapture } from "@/components/capture/photo-capture";
import { usePhoto } from "@/components/capture/use-photo";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import type { Profile } from "@/lib/wardrobe";
import { ProfileFields, toDraft } from "./profile-fields";
import { submitProfile } from "./save-profile";

export function ProfileEditor({ profile }: { profile: Profile }) {
  const [face, setFace] = usePhoto();
  const [body, setBody] = usePhoto();
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);

  const [processing, setProcessing] = useState({ face: false, body: false });
  const faceProcessing = useCallback((face: boolean) => setProcessing((p) => ({ ...p, face })), []);
  const bodyProcessing = useCallback((body: boolean) => setProcessing((p) => ({ ...p, body })), []);
  const busy = processing.face || processing.body;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaving(true);
    setSaved(false);
    setError(null);
    const result = await submitProfile(
      draft,
      { photo: face, existing: profile.face_photo_path, cutout: profile.face_cutout },
      { photo: body, existing: profile.body_photo_path, cutout: profile.body_cutout },
    );
    setSaving(false);
    if (!result.ok) {
      setError(result);
      return;
    }
    setFace(null);
    setBody(null);
    setSaved(true);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-10">
      <div className="grid gap-8 sm:grid-cols-2">
        <section aria-label="Face photo">
          <h2 className="mb-3 text-sm font-medium">Face photo</h2>
          <PhotoCapture
            label="Face photo"
            hint="Look straight at the camera in good light."
            guide="face"
            defaultFacing="user"
            value={face}
            existingUrl={profile.face_url}
            cutout="face"
            existingCutout={profile.face_cutout}
            onProcessing={faceProcessing}
            onReset={() => setFace(null)}
            onChange={(photo) => {
              setSaved(false);
              setFace(photo);
            }}
          />
        </section>
        <section aria-label="Full-body photo">
          <h2 className="mb-3 text-sm font-medium">Full-body photo</h2>
          <PhotoCapture
            label="Full-body photo"
            hint="Stand back so your whole body is in frame."
            guide="body"
            defaultFacing="user"
            defaultTimer={10}
            value={body}
            existingUrl={profile.body_url}
            cutout="body"
            existingCutout={profile.body_cutout}
            onProcessing={bodyProcessing}
            onReset={() => setBody(null)}
            onChange={(photo) => {
              setSaved(false);
              setBody(photo);
            }}
          />
        </section>
      </div>
      <ProfileFields
        draft={draft}
        onChange={(next) => {
          setSaved(false);
          setDraft(next);
        }}
        error={error}
      />
      <FormError message={error && !error.field ? error.error : null} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={saving || busy}>
          {saving ? "Saving…" : "Save profile"}
        </Button>
        {saved ? (
          <p role="status" className="text-sm text-ok">
            Profile saved.
          </p>
        ) : null}
      </div>
    </form>
  );
}
