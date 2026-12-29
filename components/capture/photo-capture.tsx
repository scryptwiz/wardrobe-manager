"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, ImageMinus, RotateCcw, SwitchCamera, Timer, Undo2, Upload, X } from "lucide-react";
import StatusMark from "@/components/react-bits/StatusMark/StatusMark";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Photo } from "@/components/ui/photo";
import { compressFile, compressSource, releasePhoto, removeBackground, type CapturedPhoto } from "@/lib/photos/client";

type Guide = "face" | "body" | "garment";
type Facing = "user" | "environment";

function FramingGuide({ guide }: { guide: Guide }) {
  return (
    <svg viewBox="0 0 300 400" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g fill="none" stroke="#ededed" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="8 6">
        {guide === "face" ? <ellipse cx="150" cy="190" rx="80" ry="105" /> : null}
        {guide === "body" ? (
          <>
            <ellipse cx="150" cy="70" rx="26" ry="32" />
            <path d="M100 120 Q150 100 200 120 L215 240 L185 240 L180 380 L120 380 L115 240 L85 240 Z" />
          </>
        ) : null}
        {guide === "garment" ? <rect x="40" y="50" width="220" height="300" rx="24" /> : null}
      </g>
    </svg>
  );
}

function cameraError(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "Camera access was blocked. Allow it in your browser settings or upload a photo.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found. Upload a photo instead.";
  return "The camera couldn't start. Upload a photo instead.";
}

export function PhotoCapture({
  label,
  hint,
  guide,
  value,
  existingUrl = null,
  onChange,
  defaultFacing = "environment",
  defaultTimer = 0,
  cutout,
  existingCutout = false,
  onProcessing,
  onReset,
}: {
  label: string;
  hint: string;
  guide: Guide;
  value: CapturedPhoto | null;
  existingUrl?: string | null;
  onChange: (photo: CapturedPhoto) => void;
  defaultFacing?: Facing;
  defaultTimer?: number;
  /** Removes the background from new photos and offers to do the same for the saved one. */
  cutout?: "face" | "body" | "garment";
  existingCutout?: boolean;
  onProcessing?: (processing: boolean) => void;
  onReset?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<Facing>(defaultFacing);
  const [timer, setTimer] = useState(defaultTimer);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      onProcessing?.(false);
    };
  }, [onProcessing]);

  const preview = removing ?? value?.previewUrl ?? existingUrl;

  const stripBackground = useCallback(
    async (source: CapturedPhoto | "face" | "body", shown: string) => {
      setNotice(null);
      setRemoving(shown);
      onProcessing?.(true);
      try {
        const result = await removeBackground(source, cutout === "garment" ? "garment" : "person");
        if (!alive.current) {
          releasePhoto(result);
          return;
        }
        if (typeof source !== "string") {
          result.original = source;
          source.cutout = result;
        } else {
          result.fromSaved = true;
        }
        onChange(result);
      } catch (err) {
        if (!alive.current) return;
        const message = err instanceof Error ? err.message : "Couldn't remove the background.";
        if (typeof source !== "string") {
          onChange(source);
          setNotice(`${message} The original photo will be used.`);
        } else {
          setNotice(message);
        }
      } finally {
        if (alive.current) {
          setRemoving(null);
          onProcessing?.(false);
        }
      }
    },
    [cutout, onChange, onProcessing],
  );

  const accept = useCallback(
    async (photo: CapturedPhoto) => {
      if (cutout) await stripBackground(photo, photo.previewUrl);
      else onChange(photo);
    },
    [cutout, onChange, stripBackground],
  );

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then(async (media) => {
        if (cancelled || !video) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        video.srcObject = media;
        await video.play();
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(cameraError(err));
        setLive(false);
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
      setReady(false);
    };
  }, [live, facing]);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setBusy(true);
    try {
      const photo = await compressSource(video, video.videoWidth, video.videoHeight, 3 / 4);
      setLive(false);
      await accept(photo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not take the photo.");
    } finally {
      setBusy(false);
    }
  }, [accept]);

  useEffect(() => {
    if (countdown === null) return;
    const id = setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(null);
        void capture();
      } else {
        setCountdown(countdown - 1);
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [countdown, capture]);

  function openCamera() {
    setError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("The live camera needs a secure (HTTPS) connection. Upload a photo instead.");
      return;
    }
    setLive(true);
  }

  function closeCamera() {
    setCountdown(null);
    setLive(false);
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const photo = await compressFile(file);
      closeCamera();
      await accept(photo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-[3/4] w-[min(100%,24rem,39svh)] overflow-hidden rounded-xl border border-line bg-panel">
        {live ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label={`${label} camera preview`}
              className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
            />
            <FramingGuide guide={guide} />
            {!ready ? <p className="absolute inset-0 grid place-items-center text-sm text-muted">Starting camera…</p> : null}
            <AnimatePresence mode="popLayout">
              {countdown !== null ? (
                <motion.span
                  key={countdown}
                  initial={{ scale: 1.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  className="absolute inset-0 grid place-items-center font-display text-8xl text-cream"
                  aria-live="assertive"
                >
                  {countdown}
                </motion.span>
              ) : null}
            </AnimatePresence>
            <button
              type="button"
              onClick={closeCamera}
              aria-label="Close camera"
              className="absolute top-3 right-3 grid size-10 place-items-center rounded-lg bg-ink/70"
            >
              <X className="size-5" />
            </button>
          </>
        ) : preview ? (
          <motion.div key={preview} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} className="h-full">
            <Photo src={preview} alt={label} className="h-full w-full" />
            {removing ? (
              <div className="absolute inset-0 grid place-items-center bg-ink/50">
                <span className="scan-line absolute inset-x-4 top-1/2 h-px bg-cream/40" />
                <span className="rounded-lg bg-ink/80 px-3 py-2">
                  <StatusMark
                    status="running"
                    label="Removing background"
                    color="#ededed"
                    doneColor="#4cc38a"
                    errorColor="#e5484d"
                    strike={false}
                    size={18}
                    fontSize={13}
                  />
                </span>
              </div>
            ) : null}
          </motion.div>
        ) : (
          <button
            type="button"
            onClick={openCamera}
            className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center"
          >
            <div className="absolute inset-0 opacity-30">
              <FramingGuide guide={guide} />
            </div>
            <span className="relative grid size-14 place-items-center rounded-lg bg-raised text-muted">
              <Camera className="size-6" strokeWidth={1.5} />
            </span>
            <span className="relative font-medium">{label}</span>
            <span className="relative max-w-48 text-sm text-muted">{hint}</span>
          </button>
        )}
      </div>

      <FormError message={error} />
      {notice ? (
        <p role="status" className="mx-auto max-w-sm text-center text-sm text-muted">
          {notice}
        </p>
      ) : null}

      <div className="mx-auto flex max-w-sm flex-wrap items-center justify-center gap-2">
        {live ? (
          <>
            <Button
              variant="secondary"
              aria-label={`Self-timer ${timer ? `${timer} seconds` : "off"}`}
              onClick={() => setTimer((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
              disabled={countdown !== null}
            >
              <Timer className="size-4" /> {timer ? `${timer}s` : "Off"}
            </Button>
            <Button
              disabled={!ready || busy || countdown !== null}
              onClick={() => (timer ? setCountdown(timer) : void capture())}
            >
              <Camera className="size-4" /> Take photo
            </Button>
            <Button
              variant="secondary"
              aria-label="Switch camera"
              disabled={countdown !== null}
              onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            >
              <SwitchCamera className="size-4" />
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={openCamera} disabled={busy}>
            {preview ? <RotateCcw className="size-4" /> : <Camera className="size-4" />}
            {preview ? "Retake" : "Open camera"}
          </Button>
        )}
        <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload className="size-4" /> {busy ? "Processing…" : "Upload"}
        </Button>
        {cutout && !live && !removing && value?.original ? (
          <Button variant="ghost" disabled={busy} onClick={() => onChange(value.original!)}>
            <Undo2 className="size-4" /> Keep original
          </Button>
        ) : null}
        {cutout && !live && value && !value.original && (value.cutout || notice) ? (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              if (value.cutout) return onChange(value.cutout);
              setBusy(true);
              await stripBackground(value, value.previewUrl);
              setBusy(false);
            }}
          >
            <ImageMinus className="size-4" /> Remove background
          </Button>
        ) : null}
        {cutout && !live && value?.fromSaved && onReset ? (
          <Button variant="ghost" disabled={busy} onClick={onReset}>
            <Undo2 className="size-4" /> Keep original
          </Button>
        ) : null}
        {cutout && cutout !== "garment" && !live && !value && existingUrl && !existingCutout && !removing ? (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await stripBackground(cutout, existingUrl);
              setBusy(false);
            }}
          >
            <ImageMinus className="size-4" /> Remove background
          </Button>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label={`Upload ${label.toLowerCase()}`}
          onChange={onFile}
        />
      </div>
    </div>
  );
}
