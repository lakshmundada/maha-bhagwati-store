"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Icon } from "../icons";
import { secondaryButton } from "./styles";

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageBytes = 5 * 1024 * 1024;
type SelectedImage = { name: string; url: string; file: File };

export function ProductImagePreview({ hasUrl, clearUrl, onChange, connected = false }: {
  hasUrl: boolean;
  clearUrl: () => void;
  onChange: (state: "none" | "pending" | "ready" | "error", file?: File) => void;
  connected?: boolean;
}) {
  const [selection, setSelection] = useState<SelectedImage | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const url = selection?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
      setSelection(null);
      setError("Choose a nonempty JPEG, PNG or WebP image no larger than 5 MiB.");
      onChange("error");
      return;
    }
    setError("");
    setSelection({ name: file.name, url: URL.createObjectURL(file), file });
    onChange("pending");
  }

  function removeFile() {
    setSelection(null);
    setError("");
    onChange("none");
    input.current?.focus();
  }

  return (
    <div className="grid gap-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 p-3 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-start">
      <div className="grid size-28 place-items-center overflow-hidden rounded-lg border border-stone-200 bg-white text-stone-500">
        {selection ? (
          // eslint-disable-next-line @next/next/no-img-element -- Local preview uses a browser object URL.
          <img key={selection.url} src={selection.url} alt="Selected product image" className="size-full object-contain"
            onLoad={() => onChange("ready", selection.file)}
            onError={() => { setSelection(null); setError("This file could not be displayed as an image."); onChange("error"); }} />
        ) : <Icon name="products" className="size-8" />}
      </div>
      <div className="min-w-0">
        <label htmlFor="product-image-file" className="block text-sm font-semibold">Local image preview</label>
        <input ref={input} id="product-image-file" type="file" accept={imageTypes.join(",")} onChange={chooseFile}
          aria-invalid={Boolean(error)} aria-describedby={error ? "product-image-help product-image-error" : "product-image-help"}
          className="mt-1.5 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 bg-white text-sm file:mr-2 file:min-h-[42px] file:bg-amber-50 file:px-2 file:font-semibold file:text-[#92400e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400e]" />
        <p id="product-image-help" className="mt-1.5 text-xs text-stone-600">JPEG, PNG or WebP up to 5 MiB. {connected ? "The image is uploaded when you save." : "Files stay in this browser tab."}</p>
        {selection && <p role="status" className="mt-2 break-all text-sm font-medium">{selection.name}</p>}
        {error && <p id="product-image-error" role="alert" className="mt-2 text-sm text-[#b91c1c]">{error}</p>}
        {(selection || error || hasUrl) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {(selection || error) && <button type="button" className={secondaryButton} onClick={removeFile}>{selection ? "Remove selected image" : "Clear file error"}</button>}
            {hasUrl && <button type="button" className={secondaryButton} onClick={clearUrl}>Clear image URL</button>}
          </div>
        )}
      </div>
    </div>
  );
}
