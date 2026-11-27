export interface SitemapImage {
  src: string;
  title: string;
  caption: string;
}

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    };
    return entities[character] ?? character;
  });
}

export function buildImageSitemap(baseUrl: string, images: SitemapImage[]) {
  const origin = new URL(baseUrl);
  if ((origin.protocol !== "https:" && origin.protocol !== "http:") || origin.username || origin.password) {
    throw new Error("Invalid public site URL");
  }
  const pageUrl = `${origin.origin}/`;
  const imageEntries = images.map(({ src, title, caption }) => {
    const imageUrl = new URL(src);
    if ((imageUrl.protocol !== "https:" && imageUrl.protocol !== "http:") || imageUrl.username || imageUrl.password) return "";
    return `<image:image><image:loc>${escapeXml(imageUrl.href)}</image:loc><image:title>${escapeXml(title)}</image:title><image:caption>${escapeXml(caption)}</image:caption></image:image>`;
  }).filter(Boolean).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"><url><loc>${escapeXml(pageUrl)}</loc>${imageEntries}</url></urlset>`;
}