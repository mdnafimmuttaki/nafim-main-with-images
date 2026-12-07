import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getPublicContent } from "@/lib/content.functions";
import { createPersonJsonLd, getActiveSeoImages, mergeData, PRIMARY_PORTRAIT_URL, PUBLIC_SITE_ORIGIN, type SiteData } from "@/lib/content";
import { useSiteContent } from "@/lib/use-site-content";
import { Portfolio } from "@/components/portfolio/Portfolio";

export const Route = createFileRoute("/")({
  loader: () => getPublicContent(),
  head: ({ loaderData }) => {
    const d = mergeData(loaderData?.data ?? {});
    const seo = d.seo;
    const url = PUBLIC_SITE_ORIGIN;
    const name = seo.fullName || d.profile.name;
    const title = seo.metaTitle || seo.title || `${name} — Portfolio`;
    const description = seo.metaDescription || seo.description || d.profile.bio;
    const [first, ...rest] = name.split(" ");
    const primaryPhoto = getActiveSeoImages(d)[0];
    const img = primaryPhoto?.src.startsWith("https://") ? primaryPhoto.src : PRIMARY_PORTRAIT_URL;
    const person = createPersonJsonLd(d);
    const site = { "@context": "https://schema.org", "@type": "WebSite", name, alternateName: seo.alternateNames, url };
    const personJsonLd = JSON.stringify(person).replace(/</g, "\\u003c");
    const siteJsonLd = JSON.stringify(site).replace(/</g, "\\u003c");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: seo.keywords.join(", ") },
        { name: "author", content: name },
        { name: "robots", content: "index, follow" },
        { name: "geo.placename", content: [seo.locality, seo.country].filter(Boolean).join(", ") },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: url + "/" },
        { property: "og:site_name", content: name },
        { property: "profile:first_name", content: first },
        { property: "profile:last_name", content: rest.join(" ") },
        { property: "profile:username", content: seo.alternateNames[0] ?? "" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(seo.googleSiteVerification ? [{ name: "google-site-verification", content: seo.googleSiteVerification }] : []),
        ...(img ? [
          { property: "og:image", content: img },
          { property: "og:image:alt", content: "Md. Nafim Muttaki" },
          { name: "twitter:image", content: img },
        ] : []),
      ],
      links: [{ rel: "canonical", href: `${url}/` }],
      scripts: [{ type: "application/ld+json", children: personJsonLd }, { type: "application/ld+json", children: siteJsonLd }],
    };
  },
  component: Index,
});

function Index() {
  const initial = Route.useLoaderData();
  const live = useSiteContent(initial);
  const [draft, setDraft] = useState<SiteData | null>(null);
  const [preview, setPreview] = useState(false);

  // Admin live preview: the CMS iframe posts unsaved drafts here.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preview") !== "1") return;
    setPreview(true);
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const msg = e.data as { type?: string; data?: unknown };
      if (msg?.type === "hud-preview") setDraft(mergeData(msg.data));
    };
    window.addEventListener("message", onMsg);
    window.parent?.postMessage({ type: "hud-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  return <Portfolio data={draft ?? live.data} preview={preview} />;
}
