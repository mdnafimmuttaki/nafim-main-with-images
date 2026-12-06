import { createFileRoute } from "@tanstack/react-router";
import { PublicPortfolioPage } from "@/components/portfolio/PublicPortfolioPage";
import { getPublicContent } from "@/lib/content.functions";
import { portfolioSectionHead } from "@/lib/portfolio-routing";

export const Route = createFileRoute("/setup")({
  loader: () => getPublicContent(),
  head: ({ loaderData }) => portfolioSectionHead(loaderData, "setup"),
  component: () => <PublicPortfolioPage initial={Route.useLoaderData()} />,
});