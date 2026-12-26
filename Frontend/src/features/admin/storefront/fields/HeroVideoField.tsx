"use client";

import { Clapperboard, LoaderCircle, Trash2, Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { CmsImage } from "@/components/media/cms-image";
import { Button } from "@/features/admin/ui/Button";
import { notifyUploadFailure } from "@/features/admin/ui/notifyFailure";
import { cn } from "@/lib/cn";
import { uploadAdminHeroVideo } from "@/lib/upload-client";

export type HeroVideoValue = { src: string; mobileSrc: string; posterSrc: string };

const ACCEPT = "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov";

/** Counts seconds while the API cuts out and renders the hero clip (it can take a few minutes). */
function useElapsedSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) {
      return undefined;
    }
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => {
      window.clearInterval(timer);
      setSeconds(0);
    };
  }, [running]);
  return seconds;
}

/**
 * Homepage hero clip: upload → background removal + seamless loop → desktop, mobile and poster
 * renders, stored together. Removing it falls back to the built-in hero.
 */
export function HeroVideoField({
  value,
  stageColor,
  onChange,
}: {
  value: HeroVideoValue;
  stageColor: string;
  onChange: (value: HeroVideoValue) => void;
}) {
  const inputId = useId();
  const [processing, setProcessing] = useState(false);
  const elapsed = useElapsedSeconds(processing);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setProcessing(true);
    const result = await uploadAdminHeroVideo(file);
    setProcessing(false);
    if ("error" in result) {
      notifyUploadFailure(result);
      return;
    }
    onChange(result);
    toast.success("Hero video ready");
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13.5px] font-medium">Hero video</p>
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-[10px] border border-(--a-border)"
        style={{ background: stageColor }}
      >
        {value.posterSrc ? (
          <CmsImage src={value.posterSrc} alt="" fill sizes="320px" className="object-contain" />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[12.5px] text-(--a-fg-2)">
            <Clapperboard aria-hidden="true" className="size-5" />
            {value.src ? "Video set (no poster)" : "Using the built-in hero"}
          </span>
        )}
        {processing ? (
          <span
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/80 px-4 text-center text-[12.5px]"
          >
            <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-(--a-primary)" />
            Cutting out and rendering your clip… {elapsed}s
            <span className="text-(--a-fg-3)">This usually takes 1–3 minutes. Keep this tab open.</span>
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className={cn(
            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-(--a-border-strong) bg-(--a-surface) px-3 text-[13px] font-medium hover:bg-(--a-hover) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--a-primary)",
            processing && "pointer-events-none opacity-60",
          )}
        >
          <Upload aria-hidden="true" className="size-3.5" />
          {value.src ? "Replace video" : "Upload video"}
          <input
            id={inputId}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={processing}
            aria-label="Upload hero video"
            onChange={(event) => void onFile(event)}
          />
        </label>
        {value.src ? (
          <Button
            variant="dangerGhost"
            size="sm"
            disabled={processing}
            onClick={() => onChange({ src: "", mobileSrc: "", posterSrc: "" })}
          >
            <Trash2 aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>
      <p className="text-[12.5px] leading-snug text-(--a-fg-3)">
        MP4, MOV or WEBM up to 25 MB. The person or product is cut out automatically and looped over the stage
        colour.
      </p>
    </div>
  );
}
