import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import type { Database } from "@/integrations/supabase/types";
import { getActiveSeoImages, getPublicAlbumImages, mergeData } from "@/lib/content";
import { PORTFOLIO_PATHS } from "@/lib/portfolio-routing";
import { buildImageSitemap } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) {
          return new Response("Sitemap service unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
        }
        try {
          const client = createClient<Database>(String(url), String(key), {
            auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
            global: {
              fetch: (input, init) => {
                const headers = new Headers(init?.headers);
                if (String(key).startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
                headers.set("apikey", String(key));
                return fetch(input, { ...init, headers });
              },
            },
          });
          const { data: row, error } = await client.from("site_content").select("data").eq("id", "main").maybeSingle();
          if (error) throw error;
          const site = mergeData(row?.data ?? {});
          const albumImages = getPublicAlbumImages(site).map(({ src, title, caption }) => ({ src, title, caption }));
          const xml = buildImageSitemap(
            site.seo.siteUrl || "https://nafim.vercel.app",
            getActiveSeoImages(site),
            Object.values(PORTFOLIO_PATHS),
            { [PORTFOLIO_PATHS.album]: albumImages },
          );
          return new Response(xml, {
            headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" },
          });
        } catch (error) {
          console.error("Image sitemap lookup failed", error);
          return new Response("Sitemap service unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});