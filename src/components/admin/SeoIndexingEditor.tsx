import { useRef } from "react";
import { FileCheck2, FileUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createPersonJsonLd, isGoogleVerificationFilename, isJsonLdOverrideValid, type SiteData } from "@/lib/content";
import { EditorCard, FieldLabel } from "./fields";

interface Props {
  draft: SiteData;
  set: (fn: (data: SiteData) => SiteData) => void;
  save?: () => void;
  saving?: boolean;
}

const listFields = [
  ["alternateNames", "Alternate names"],
  ["keywords", "Keywords / knows about"],
  ["sameAsLinks", "Same-as profile URLs"],
] as const;

export function SeoIndexingEditor({ draft, set, save, saving = false }: Props) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const seo = draft.seo;
  const update = <K extends keyof SiteData["seo"]>(key: K, value: SiteData["seo"][K]) => {
    set((data) => ({ ...data, seo: { ...data.seo, [key]: value } }));
  };
  const descriptionLength = seo.metaDescription.length;
  const overrideValid = isJsonLdOverrideValid(seo.customJsonLdOverride);
  const jsonLd = JSON.stringify(createPersonJsonLd(draft), null, 2);

  const readVerificationFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isGoogleVerificationFilename(file.name)) {
      toast.error("Filename must match google[a-zA-Z0-9_-]+.html");
      return;
    }
    try {
      update("googleVerificationFile", { fileName: file.name, content: await file.text() });
      toast.success(`${file.name} ready to save`);
    } catch {
      toast.error("Could not read that file");
    }
  };

  return (
    <EditorCard title="SEO & Indexing" desc="Search metadata, ownership checks, and structured data for the homepage.">
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2">
          <label className="md:col-span-2">
            <FieldLabel>Meta title</FieldLabel>
            <Input value={seo.metaTitle} onChange={(event) => update("metaTitle", event.target.value)} />
          </label>
          <label className="md:col-span-2">
            <FieldLabel>Meta description</FieldLabel>
            <Textarea value={seo.metaDescription} onChange={(event) => update("metaDescription", event.target.value)} rows={3} />
            <span className={`mt-1 block text-right font-mono text-xs ${descriptionLength >= 120 && descriptionLength <= 160 ? "text-online" : "text-muted-foreground"}`}>
              {descriptionLength} characters
            </span>
          </label>
          <label>
            <FieldLabel>Job title</FieldLabel>
            <Input value={seo.jobTitle} onChange={(event) => update("jobTitle", event.target.value)} />
          </label>
          <label>
            <FieldLabel>Affiliation</FieldLabel>
            <Input value={seo.affiliation} onChange={(event) => update("affiliation", event.target.value)} />
          </label>
          <label>
            <FieldLabel>Locality</FieldLabel>
            <Input value={seo.locality} onChange={(event) => update("locality", event.target.value)} />
          </label>
          <label>
            <FieldLabel>Country</FieldLabel>
            <Input value={seo.country} onChange={(event) => update("country", event.target.value)} />
          </label>
          {listFields.map(([key, label]) => (
            <label key={key} className="md:col-span-2">
              <FieldLabel>{label}</FieldLabel>
              <Input
                value={seo[key].join(", ")}
                placeholder="Separate values with commas"
                onChange={(event) => update(key, event.target.value.split(",").map((item) => item.trim()).filter(Boolean))}
              />
            </label>
          ))}
        </section>

        <section className="space-y-3 border-t pt-5">
          <div>
            <h3 className="text-sm font-semibold">Google Search Console Verification</h3>
            <p className="mt-1 text-xs text-muted-foreground">Upload Google's HTML verification file or use its meta-tag token.</p>
          </div>
          <input
            ref={uploadRef}
            type="file"
            accept=".html,text/html"
            className="hidden"
            aria-label="Google verification HTML file"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = "";
              void readVerificationFile(file);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="hudGhost" size="sm" onClick={() => uploadRef.current?.click()}>
              <FileUp /> Upload .html file
            </Button>
            {seo.googleVerificationFile ? (
              <span className="flex items-center gap-1.5 font-mono text-xs text-online">
                <FileCheck2 className="h-4 w-4" /> {seo.googleVerificationFile.fileName} · ready
              </span>
            ) : <span className="font-mono text-xs text-muted-foreground">No verification file</span>}
            {seo.googleVerificationFile && (
              <Button variant="ghost" size="icon" aria-label="Remove verification file" title="Remove verification file" onClick={() => update("googleVerificationFile", null)}>
                <Trash2 />
              </Button>
            )}
          </div>
          <label className="block">
            <FieldLabel>Google site verification token</FieldLabel>
            <Input value={seo.googleSiteVerification} onChange={(event) => update("googleSiteVerification", event.target.value)} placeholder="Optional meta-tag content value" />
          </label>
        </section>

        <section className="space-y-2 border-t pt-5">
          <label className="block">
            <FieldLabel>Custom JSON-LD extension (optional JSON object)</FieldLabel>
            <Textarea
              value={seo.customJsonLdOverride}
              onChange={(event) => update("customJsonLdOverride", event.target.value)}
              rows={5}
              className="font-mono text-xs"
              placeholder={'{ "identifier": "https://example.com/profile" }'}
              aria-invalid={!overrideValid}
            />
          </label>
          {!overrideValid && <p className="text-xs text-destructive">Enter a valid JSON object to include this extension.</p>}
          <div>
            <FieldLabel>Generated Person JSON-LD</FieldLabel>
            <pre className="max-h-80 overflow-auto border bg-background p-3 font-mono text-xs leading-relaxed text-muted-foreground">{jsonLd}</pre>
          </div>
        </section>

        <div className="flex justify-end border-t pt-4">
          <Button variant="hud" onClick={save} disabled={!save || saving || !overrideValid}>
            <FileCheck2 /> {saving ? "Saving…" : "Save SEO Settings"}
          </Button>
        </div>
      </div>
    </EditorCard>
  );
}