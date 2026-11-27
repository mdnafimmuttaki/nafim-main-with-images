import { useContext, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { createMediaLink, createUpload, deleteMediaObject } from "@/lib/content.functions";
import { uid, type SeoImage, type SiteData } from "@/lib/content";
import { supabase } from "@/integrations/supabase/client";
import { AdminCtx, EditorCard, FieldLabel } from "./fields";

interface Props {
  draft: SiteData;
  set: (fn: (data: SiteData) => SiteData) => void;
  save?: () => void;
  saving?: boolean;
}

const DEFAULT_ALT = "Md. Nafim Muttaki — Developer & Designer";
const DEFAULT_TITLE = "Md. Nafim Muttaki portrait";
const DEFAULT_CAPTION = "Portrait of Md. Nafim Muttaki";
const MAX_UPLOAD_MB = 25;

function filenameFromTitle(title: string) {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "portrait";
  const stem = slug.startsWith("md-nafim-muttaki") ? slug : `md-nafim-muttaki-${slug}`;
  return `${stem.slice(0, 72).replace(/-+$/g, "")}.webp`;
}

function normalizedFilename(value: string) {
  const stem = value.toLowerCase().replace(/\.webp$/i, "").replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  const suffix = stem.startsWith("md-nafim-muttaki-") ? stem.slice("md-nafim-muttaki-".length) : stem.replace(/^md-nafim-muttaki-?/, "");
  return `md-nafim-muttaki-${(suffix || "portrait").slice(0, 48)}.webp`;
}

async function readDimensions(src: string) {
  return await new Promise<{ width: number; height: number }>((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || 1200, height: image.naturalHeight || 1200 });
    image.onerror = () => resolve({ width: 1200, height: 1200 });
    image.src = src;
  });
}

async function compressToWebp(file: File) {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Image could not be processed in this browser");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error("WebP conversion failed")), "image/webp", 0.84);
  });
  return { file: new File([blob], "profile-image.webp", { type: "image/webp" }), width, height };
}

export function SeoImagesEditor({ draft, set, save, saving = false }: Props) {
  const { token } = useContext(AdminCtx);
  const uploadTicket = useServerFn(createUpload);
  const mediaLink = useServerFn(createMediaLink);
  const removeMedia = useServerFn(deleteMediaObject);
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [caption, setCaption] = useState(DEFAULT_CAPTION);
  const [alt, setAlt] = useState(DEFAULT_ALT);
  const [filename, setFilename] = useState(filenameFromTitle(DEFAULT_TITLE));
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const updateImages = (images: SeoImage[]) => set((data) => ({ ...data, seoImages: images }));
  const appendImage = (src: string, dimensions: { width: number; height: number }, storagePath = "") => {
    const hasPrimary = draft.seoImages.some((image) => image.visible && image.isPrimary);
    const next: SeoImage = {
      id: uid("photo"),
      src,
      alt,
      title,
      caption: caption.trim() || title,
      filename: normalizedFilename(filename),
      storagePath,
      width: dimensions.width,
      height: dimensions.height,
      isPrimary: !hasPrimary,
      visible: true,
    };
    set((data) => ({ ...data, seoImages: [...data.seoImages, next] }));
    setImageUrl("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
    toast.success("Image added to the draft");
  };

  const addUrl = async () => {
    const value = imageUrl.trim();
    try {
      const parsed = new URL(value);
      if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || parsed.username || parsed.password) throw new Error();
      const dimensions = await readDimensions(value);
      appendImage(parsed.href, dimensions);
    } catch {
      toast.error("Enter a working http or https image URL");
    }
  };

  const uploadImage = async () => {
    if (!file) {
      toast.error("Choose an image first");
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      toast.error(`The original image must be under ${MAX_UPLOAD_MB} MB`);
      return;
    }
    setBusy(true);
    try {
      const compressed = await compressToWebp(file);
      const name = normalizedFilename(filename);
      const { path } = await uploadTicket({ data: { token, name, type: "image/webp" } });
      const { error } = await supabase.storage.from("media").upload(path, compressed.file, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw new Error(error.message || "Upload failed");
      const signed = await mediaLink({ data: { token, path } });
      appendImage(signed.signedUrl, { width: compressed.width, height: compressed.height }, path);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed");
    } finally {
      setBusy(false);
    }
  };

  const move = (id: string, direction: -1 | 1) => {
    const index = draft.seoImages.findIndex((image) => image.id === id);
    const otherIndex = index + direction;
    const current = draft.seoImages[index];
    const other = draft.seoImages[otherIndex];
    if (!current || !other) return;
    const next = [...draft.seoImages];
    next[index] = other;
    next[otherIndex] = current;
    updateImages(next);
  };

  const removeImage = async (image: SeoImage) => {
    if (image.storagePath) {
      try {
        await removeMedia({ data: { token, path: image.storagePath } });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not delete uploaded image");
        return;
      }
    }
    updateImages(draft.seoImages.filter((item) => item.id !== image.id));
    toast.success("Image removed");
  };

  return (
    <EditorCard title="Identity & SEO Images" desc="Manage the profile portrait and the photos indexed with your portfolio.">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <FieldLabel>Image title</FieldLabel>
          <Input value={title} onChange={(event) => {
            setTitle(event.target.value);
            setFilename(filenameFromTitle(event.target.value));
            if (caption === DEFAULT_CAPTION) setCaption(event.target.value || DEFAULT_CAPTION);
          }} />
        </label>
        <label>
          <FieldLabel>SEO filename</FieldLabel>
          <Input value={filename} onChange={(event) => setFilename(event.target.value)} className="font-mono text-xs" />
        </label>
        <label className="sm:col-span-2">
          <FieldLabel>Alt text</FieldLabel>
          <Input value={alt} onChange={(event) => setAlt(event.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <FieldLabel>Image caption</FieldLabel>
          <Input value={caption} onChange={(event) => setCaption(event.target.value)} />
        </label>
      </div>

      <div className="space-y-2 border-t pt-4">
        <FieldLabel>Upload a photo</FieldLabel>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          <Button type="button" variant="hudGhost" onClick={() => fileRef.current?.click()} disabled={busy}>
            <ImagePlus /> Choose image
          </Button>
          <span className="flex min-h-9 min-w-0 flex-1 items-center font-mono text-xs text-muted-foreground">{file?.name ?? "WebP conversion happens before upload"}</span>
          <Button type="button" variant="hud" onClick={() => void uploadImage()} disabled={busy || !file}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? "Uploading…" : "Upload image"}
          </Button>
        </div>
      </div>

      <div className="space-y-2 border-t pt-4">
        <FieldLabel>Or paste an image URL</FieldLabel>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://example.com/photo.jpg" className="min-w-0 font-mono text-xs" />
          <Button type="button" variant="hudGhost" onClick={() => void addUrl()} disabled={!imageUrl.trim()}>
            <ImagePlus /> Add URL
          </Button>
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-semibold">Portfolio photos</h4>
          <span className="hud-label">{draft.seoImages.length} saved in draft</span>
        </div>
        {!draft.seoImages.length && <p className="text-sm text-muted-foreground">No photos added yet.</p>}
        {draft.seoImages.map((image, index) => (
          <article key={image.id} className={`space-y-3 border bg-surface/60 p-3 ${image.visible ? "" : "opacity-60"}`}>
            <div className="flex items-center gap-3">
              <img src={image.src} alt={image.alt} title={image.title} width={image.width} height={image.height} loading="lazy" className="h-14 w-14 shrink-0 border object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{image.title}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">{image.filename}</p>
              </div>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(image.id, -1)} disabled={index === 0} aria-label="Move image up" title="Move up"><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(image.id, 1)} disabled={index === draft.seoImages.length - 1} aria-label="Move image down" title="Move down"><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => void removeImage(image)} aria-label="Delete image" title="Delete"><Trash2 /></Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                <FieldLabel>Title</FieldLabel>
                <Input value={image.title} onChange={(event) => updateImages(draft.seoImages.map((item) => item.id === image.id ? { ...item, title: event.target.value } : item))} />
              </label>
              <label>
                <FieldLabel>Filename</FieldLabel>
                <Input value={image.filename} onChange={(event) => updateImages(draft.seoImages.map((item) => item.id === image.id ? { ...item, filename: normalizedFilename(event.target.value) } : item))} className="font-mono text-xs" />
              </label>
              <label className="sm:col-span-2">
                <FieldLabel>Alt text</FieldLabel>
                <Input value={image.alt} onChange={(event) => updateImages(draft.seoImages.map((item) => item.id === image.id ? { ...item, alt: event.target.value } : item))} />
              </label>
              <label className="sm:col-span-2">
                <FieldLabel>Caption</FieldLabel>
                <Input value={image.caption} onChange={(event) => updateImages(draft.seoImages.map((item) => item.id === image.id ? { ...item, caption: event.target.value } : item))} />
              </label>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-3">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={image.isPrimary} onCheckedChange={(checked) => updateImages(draft.seoImages.map((item) => ({ ...item, isPrimary: checked && item.id === image.id, visible: item.id === image.id && checked ? true : item.visible })))} aria-label="Primary profile photo" />
                Primary profile photo
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={image.visible} onCheckedChange={(checked) => updateImages(draft.seoImages.map((item) => item.id === image.id ? { ...item, visible: checked, isPrimary: checked && item.isPrimary } : item))} aria-label="Show photo on the public site" />
                Show on portfolio and sitemap
              </label>
            </div>
          </article>
        ))}
      </div>

      <div className="flex justify-end border-t pt-4">
        <Button type="button" variant="hud" onClick={save} disabled={!save || saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Upload />} Save SEO Images
        </Button>
      </div>
    </EditorCard>
  );
}