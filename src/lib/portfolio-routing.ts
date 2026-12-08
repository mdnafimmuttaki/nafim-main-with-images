import { createPersonJsonLd, getActiveSeoImages, getPublicAlbumImages, mergeData, PUBLIC_SITE_ORIGIN, TAB_IDS, type SiteData, type TabId } from "@/lib/content";

export const PORTFOLIO_PATHS = {
  about: "/",
  links: "/links",
  social: "/social",
  projects: "/projects",
  gaming: "/gaming",
  now: "/now",
  resources: "/resources",
  achievements: "/achievements",
  skills: "/skills",
  timeline: "/timeline",
  goals: "/goals",
  setup: "/setup",
  album: "/album",
  audio: "/tracks",
  guestbook: "/guestbook",
  faq: "/faq",
} as const satisfies Record<TabId, string>;

const SECTION_SEO: Record<Exclude<TabId, "about">, { title: string; description: string }> = {
  links: {
    title: "Links & Profiles — Md. Nafim Muttaki",
    description: "Find Md. Nafim Muttaki’s social profiles, contact details, and favorite places across the web, collected in one simple directory.",
  },
  social: {
    title: "Social — Md. Nafim Muttaki",
    description: "Follow Md. Nafim Muttaki across social platforms for updates on web development, programming, creative work, and personal projects.",
  },
  projects: {
    title: "Projects — Md. Nafim Muttaki",
    description: "Explore web applications, programming experiments, and creative projects built by Md. Nafim Muttaki, with details and links to try them.",
  },
  gaming: {
    title: "Gaming — Md. Nafim Muttaki",
    description: "See the games Md. Nafim Muttaki plays, favorite titles, and gaming highlights alongside his work in web development and programming.",
  },
  now: {
    title: "Now — Md. Nafim Muttaki",
    description: "A current snapshot of what Md. Nafim Muttaki is building, learning, reading, and focusing on as a developer and creative maker.",
  },
  resources: {
    title: "Resources — Md. Nafim Muttaki",
    description: "Browse useful developer references, tools, and creative resources collected and recommended by Md. Nafim Muttaki.",
  },
  achievements: {
    title: "Achievements — Md. Nafim Muttaki",
    description: "Review programming, education, and creative milestones earned by Md. Nafim Muttaki, including selected competitions and accomplishments.",
  },
  skills: {
    title: "Skills — Md. Nafim Muttaki",
    description: "Explore Md. Nafim Muttaki’s skills across web development, programming, design, hardware, and the tools used to build his projects.",
  },
  timeline: {
    title: "Timeline — Md. Nafim Muttaki",
    description: "Follow Md. Nafim Muttaki’s timeline of learning, education, programming, and creative milestones from early experiments to current work.",
  },
  goals: {
    title: "Goals — Md. Nafim Muttaki",
    description: "See the personal and professional goals Md. Nafim Muttaki is working toward in programming, web development, learning, and life.",
  },
  setup: {
    title: "Setup — Md. Nafim Muttaki",
    description: "Take a look at the hardware, software, and workspace setup Md. Nafim Muttaki uses for programming, design, and creative projects.",
  },
  album: {
    title: "Album — Md. Nafim Muttaki",
    description: "View selected photos from Md. Nafim Muttaki’s album, featuring personal moments and images curated for his portfolio.",
  },
  audio: {
    title: "Tracks — Md. Nafim Muttaki",
    description: "Listen to tracks selected by Md. Nafim Muttaki and explore the music that accompanies his programming and creative work.",
  },
  guestbook: {
    title: "Guestbook — Md. Nafim Muttaki",
    description: "Leave a message for Md. Nafim Muttaki and read notes from visitors, collaborators, and friends of his portfolio.",
  },
  faq: {
    title: "FAQ — Md. Nafim Muttaki",
    description: "Answers to common questions about Md. Nafim Muttaki, his web development and programming work, projects, and collaboration.",
  },
};

export function tabForPath(pathname: string): TabId | undefined {
  return TAB_IDS.find((id) => PORTFOLIO_PATHS[id] === pathname);
}

export function tabFromLegacyHash(hash: string): TabId | undefined {
  const candidate = hash.replace(/^#/, "");
  return TAB_IDS.find((id) => id === candidate);
}

export function portfolioSectionHead(loaderData: { data?: unknown } | undefined, id: Exclude<TabId, "about">) {
  const data: SiteData = mergeData(loaderData?.data ?? {});
  const path = PORTFOLIO_PATHS[id];
  const baseUrl = PUBLIC_SITE_ORIGIN;
  const url = `${baseUrl}${path}`;
  const { title, description } = SECTION_SEO[id];
  const albumPhotos = id === "album" ? getPublicAlbumImages(data) : [];
  const primaryPhoto = albumPhotos[0] ?? getActiveSeoImages(data)[0];
  const image = primaryPhoto?.src;
  const personJsonLd = JSON.stringify(createPersonJsonLd(data)).replace(/</g, "\\u003c");
  const scripts = [{ type: "application/ld+json", children: personJsonLd }];
  if (id === "album") {
    scripts.push({
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ImageGallery",
        name: "Md. Nafim Muttaki — Album",
        url,
        creator: { "@type": "Person", name: "Md. Nafim Muttaki" },
        image: albumPhotos.map((photo, index) => ({
          "@type": "ImageObject",
          "@id": `${url}#image-${index + 1}`,
          name: photo.title,
          contentUrl: photo.src,
          width: photo.width,
          height: photo.height,
          caption: photo.caption,
        })),
      }).replace(/</g, "\\u003c"),
    });
  }

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "author", content: data.profile.name },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      ...(image?.startsWith("https://")
        ? [
            { property: "og:image", content: image },
            { property: "og:image:alt", content: primaryPhoto?.alt || "Md. Nafim Muttaki" },
            { name: "twitter:image", content: image },
          ]
        : []),
    ],
    links: [{ rel: "canonical", href: url }],
    scripts,
  };
}