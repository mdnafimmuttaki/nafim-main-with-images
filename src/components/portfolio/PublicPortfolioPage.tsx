import type { SiteData } from "@/lib/content";
import { useSiteContent } from "@/lib/use-site-content";
import { Portfolio } from "./Portfolio";

export function PublicPortfolioPage({ initial }: { initial: { data: SiteData; updatedAt: string | null } }) {
  const live = useSiteContent(initial);
  return <Portfolio data={live.data} />;
}