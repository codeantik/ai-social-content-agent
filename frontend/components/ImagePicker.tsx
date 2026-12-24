"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, Upload } from "lucide-react";

type Props = {
  generateImage: boolean;
  onGenerateImageChange: (v: boolean) => void;
  uploadedImage: File | null;
  onUploadedImageChange: (f: File | null) => void;
  disabled: boolean;
};

export function ImagePicker({ generateImage, onGenerateImageChange, uploadedImage, onUploadedImageChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!uploadedImage) return;
    const url = URL.createObjectURL(uploadedImage);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs need create/revoke pairing
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadedImage]);

  function upload(file: File | undefined) {
    if (!file?.type.startsWith("image/")) return;
    onGenerateImageChange(false);
    onUploadedImageChange(file);
  }

  return (
    <section
      aria-labelledby="image-heading"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); if (!disabled) upload(e.dataTransfer.files[0]); }}
      className="rounded-xl border border-line bg-surface p-4"
    >
      <h2 id="image-heading" className="font-semibold">Post image</h2>
      <p className="mt-1 mb-3 text-sm text-muted">Optional. Instagram posts need one.</p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        <button
          type="button"
          aria-pressed={generateImage}
          disabled={disabled}
          onClick={() => { onUploadedImageChange(null); onGenerateImageChange(!generateImage); }}
          className={`btn ${generateImage ? "btn-primary" : ""}`}
        >
          <Sparkles size={16} aria-hidden="true" /> Create with AI
        </button>
        <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="btn">
          <Upload size={16} aria-hidden="true" /> {uploadedImage ? "Replace" : "Upload"}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        aria-label="Upload an image"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }}
      />
      {generateImage && <p className="mt-3 text-sm text-muted">We’ll create an image to match your post.</p>}
      {uploadedImage && previewUrl && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Your uploaded image" className="max-h-48 w-full rounded-lg border border-line object-cover" />
          <div className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-muted">{uploadedImage.name}</span>
            <button type="button" disabled={disabled} onClick={() => onUploadedImageChange(null)} className="cursor-pointer py-1 text-danger hover:underline">
              Remove
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
