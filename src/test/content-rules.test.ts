import { describe, expect, it } from "vitest";
import { createPersonJsonLd, getActiveSeoImages, getPublicAlbumImages, isGoogleVerificationFilename, isJsonLdOverrideValid, mergeData, PRIMARY_PORTRAIT_URL, PUBLIC_SITE_ORIGIN, TAB_IDS } from "@/lib/content";
import { signToken, verifyToken, passwordMatches } from "@/lib/admin-token";
import { pushHistory, undoHistory, redoHistory, HISTORY_LIMIT, type HistoryState } from "@/hooks/use-history-state";
import { buildImageSitemap } from "@/lib/sitemap";

describe("mergeData", () => {
  it("fills every one of the 16 tabs for an empty document", () => {
    const d = mergeData({});
    expect(d.tabs.map((t) => t.id)).toEqual([...TAB_IDS]);
    expect(d.tabs).toHaveLength(16);
  });

  it("keeps saved tab order, labels and visibility, and appends tabs missing from old data", () => {
    const d = mergeData({ tabs: [{ id: "faq", label: "Q&A", visible: false }, { id: "about", label: "Me", visible: true }] });
    expect(d.tabs[0]).toEqual({ id: "faq", label: "Q&A", visible: false });
    expect(d.tabs[1]?.label).toBe("Me");
    expect(d.tabs).toHaveLength(16);
  });

  it("keeps saved values and backfills new nested settings", () => {
    const d = mergeData({ profile: { name: "Someone Else" }, settings: { effects: { scanlines: true } } });
    expect(d.profile.name).toBe("Someone Else");
    expect(d.profile.handle).toBe("naphium");
    expect(d.settings.effects.scanlines).toBe(true);
    expect(d.settings.effects.fpsCounter).toBe(true);
  });

  it("defaults the owner to Md. Nafim Muttaki", () => {
    expect(mergeData(null).profile.name).toBe("Md. Nafim Muttaki");
  });

  it("backfills an empty favicon on links saved before favicon support", () => {
    const d = mergeData({ links: [{ id: "old", title: "Site", url: "https://example.com", category: "other", handle: "" }] });
    expect(d.links[0]?.favicon).toBe("");
  });

  it("backfills SEO defaults when new or legacy fields are empty", () => {
    const d = mergeData({ seo: { title: "Saved title", description: "Saved description", location: "Sylhet, Bangladesh", metaTitle: "", metaDescription: "", jobTitle: "", affiliation: "", locality: "", country: "", alternateNames: [], keywords: [] } });
    expect(d.seo.metaTitle).toBe("Saved title");
    expect(d.seo.metaDescription).toBe("Saved description");
    expect(d.seo.jobTitle).toBe("Student & Web Developer");
    expect(d.seo.affiliation).toBe("Rajshahi College");
    expect(d.seo.locality).toBe("Sylhet");
    expect(d.seo.country).toBe("Bangladesh");
    expect(d.seo.keywords).toContain("naphium");
  });

  it("builds the Person schema from saved SEO settings and valid JSON-LD extensions", () => {
    const d = mergeData({ seo: { fullName: "Nafim Muttaki", jobTitle: "Developer", affiliation: "Rajshahi College", locality: "Rajshahi", country: "Bangladesh", keywords: ["TypeScript"], sameAsLinks: ["https://github.com/naphium"], customJsonLdOverride: '{"identifier":"profile-1"}' } });
    const schema = createPersonJsonLd(d);
    expect(schema["@type"]).toBe("Person");
    expect(schema["name"]).toBe("Md. Nafim Muttaki");
    expect(schema["jobTitle"]).toBe("Developer");
    expect(schema["affiliation"]).toEqual({ "@type": "Organization", name: "Rajshahi College" });
    expect(schema["knowsAbout"]).toContain("TypeScript");
    expect(schema["sameAs"]).toContain("https://github.com/naphium");
    expect(schema["identifier"]).toBe("profile-1");
  });

  it("uses the requested Person identity and only visible active photos in JSON-LD and the image sitemap", () => {
    const primary = "https://images.example.test/md-nafim-muttaki-1.webp";
    const extra = "https://images.example.test/md-nafim-muttaki-2.webp";
    const hidden = "https://images.example.test/md-nafim-muttaki-hidden.webp";
    const d = mergeData({
      profile: { avatarUrl: "https://images.example.test/old-avatar.png" },
      seo: { fullName: "Different name", alternateNames: ["old-handle"], customJsonLdOverride: '{"image":["https://images.example.test/override.webp"]}' },
      seoImages: [
        { id: "extra", src: extra, title: "Second portrait", visible: true },
        { id: "primary", src: primary, title: "Primary portrait", isPrimary: true, visible: true },
        { id: "hidden", src: hidden, title: "Hidden portrait", visible: false },
      ],
    });
    const schema = createPersonJsonLd(d);
    const images = getActiveSeoImages(d);
    const sitemap = buildImageSitemap("https://nafim.vercel.app", images);

    expect(schema["name"]).toBe("Md. Nafim Muttaki");
    expect(schema["alternateName"]).toEqual(["naphium", "n a f i m"]);
    expect(schema["url"]).toBe(PUBLIC_SITE_ORIGIN);
    expect(schema["image"]).toEqual([
      {
        "@type": "ImageObject",
        "@id": `${PRIMARY_PORTRAIT_URL}#primaryimage`,
        url: PRIMARY_PORTRAIT_URL,
        contentUrl: PRIMARY_PORTRAIT_URL,
        width: 760,
        height: 760,
        caption: "Md. Nafim Muttaki",
      },
      {
        "@type": "ImageObject",
        "@id": `${extra}#image-2`,
        url: extra,
        contentUrl: extra,
        width: 1200,
        height: 1200,
        caption: "Second portrait",
      },
    ]);
    expect((sitemap.match(/<image:image>/g) ?? [])).toHaveLength(2);
    expect(sitemap).toContain(PRIMARY_PORTRAIT_URL);
    expect(sitemap).not.toContain(primary);
    expect(sitemap).toContain(extra);
    expect(sitemap).not.toContain(hidden);
  });

  it("uses the current profile avatar when no SEO photos have been saved yet", () => {
    const avatar = "https://images.example.test/current-profile.png";
    const images = getActiveSeoImages(mergeData({ profile: { avatarUrl: avatar }, seoImages: [] }));

    expect(images.map((image) => image.src)).toEqual([avatar]);
    expect(images[0]?.alt).toBe("Md. Nafim Muttaki — Developer & Designer");
  });

  it("includes admin-managed album photos in page-specific image sitemap entries", () => {
    const data = mergeData({
      album: [
        { id: "album-1", title: "Sylhet hills", image: "/media/sylhet.webp", kind: "photo", hue: 120, caption: "A view across the green hills" },
      ],
    });
    const photos = getPublicAlbumImages(data);
    const sitemap = buildImageSitemap(
      PUBLIC_SITE_ORIGIN,
      [],
      ["/", "/album"],
      { "/album": photos.map(({ src, title, caption }) => ({ src, title, caption })) },
    );

    expect(photos[0]?.src).toBe(`${PUBLIC_SITE_ORIGIN}/media/sylhet.webp`);
    expect(photos[0]?.alt).toBe("Sylhet hills — A view across the green hills");
    expect(sitemap).toContain(`<url><loc>${PUBLIC_SITE_ORIGIN}/album</loc><image:image>`);
    expect(sitemap).toContain("/media/sylhet.webp");
    expect(sitemap).not.toContain(`<loc>${PUBLIC_SITE_ORIGIN}/</loc><image:image>`);
  });

  it("accepts only Google verification filenames in the required format", () => {
    expect(isGoogleVerificationFilename("googleAbc-123_x.html")).toBe(true);
    expect(isGoogleVerificationFilename("google.html")).toBe(false);
    expect(isGoogleVerificationFilename("GoogleAbc.html")).toBe(false);
    expect(isGoogleVerificationFilename("googleAbc.html.txt")).toBe(false);
  });

  it("rejects invalid or non-object JSON-LD overrides", () => {
    expect(isJsonLdOverrideValid('{"identifier":"profile"}')).toBe(true);
    expect(isJsonLdOverrideValid("{bad json}")).toBe(false);
    expect(isJsonLdOverrideValid("[]")).toBe(false);
  });
});

describe("admin token", () => {
  const secret = "test-secret-value-that-is-long-enough";
  it("accepts a fresh token signed with the server secret", async () => {
    const t = await signToken(secret, 60);
    expect(await verifyToken(secret, t)).toBe(true);
  });
  it("rejects a token signed with another secret", async () => {
    const t = await signToken("other-secret", 60);
    expect(await verifyToken(secret, t)).toBe(false);
  });
  it("rejects an expired token", async () => {
    const t = await signToken(secret, 60, Date.now() - 120_000);
    expect(await verifyToken(secret, t)).toBe(false);
  });
  it("rejects a token with a tampered expiry", async () => {
    const t = await signToken(secret, 60);
    const [a, , sig] = t.split(".");
    expect(await verifyToken(secret, `${a}.9999999999.${sig}`)).toBe(false);
  });
  it("matches only the exact password", async () => {
    expect(await passwordMatches("hunter2", "hunter2")).toBe(true);
    expect(await passwordMatches("hunter3", "hunter2")).toBe(false);
  });
});

describe("undo history", () => {
  it("keeps at most 50 undo steps", () => {
    let s: HistoryState<number> = { past: [], present: 0, future: [] };
    for (let i = 1; i <= 80; i++) s = pushHistory(s, i, false);
    expect(HISTORY_LIMIT).toBe(50);
    expect(s.past).toHaveLength(50);
  });
  it("undo then redo restores the value", () => {
    let s: HistoryState<number> = { past: [], present: 0, future: [] };
    s = pushHistory(s, 1, false);
    s = pushHistory(s, 2, false);
    s = undoHistory(s);
    expect(s.present).toBe(1);
    s = redoHistory(s);
    expect(s.present).toBe(2);
  });
});
