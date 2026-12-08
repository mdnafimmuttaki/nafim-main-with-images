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

export function buildImageSitemap(
  baseUrl: string,
  images: SitemapImage[],
  pagePaths: string[] = ["/"],
  pageImages: Record<string, SitemapImage[]> = {},
) {
  const origin = new URL(baseUrl);
  if ((origin.protocol !== "https:" && origin.protocol !== "http:") || origin.username || origin.password) {
    throw new Error("Invalid public site URL");
  }
  const imageEntries = (entries: SitemapImage[]) => entries.map(({ src, title, caption }) => {
    try {
      const imageUrl = new URL(src, origin.origin);
      if ((imageUrl.protocol !== "https:" && imageUrl.protocol !== "http:") || imageUrl.username || imageUrl.password) return "";
      return `<image:image><image:loc>${escapeXml(imageUrl.href)}</image:loc><image:title>${escapeXml(title)}</image:title><image:caption>${escapeXml(caption)}</image:caption></image:image>`;
    } catch {
      return "";
    }
  }).filter(Boolean).join("");
  const urls = [...new Set(pagePaths)].map((path) => {
    if (!path.startsWith("/") || path.startsWith("//")) return "";
    const pageUrl = new URL(path, origin.origin);
    if (pageUrl.origin !== origin.origin) return "";
    const entries = imageEntries(path === "/" ? images : pageImages[path] ?? []);
    return `<url><loc>${escapeXml(pageUrl.href)}</loc>${entries}</url>`;
  }).filter(Boolean).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}</urlset>`;
}