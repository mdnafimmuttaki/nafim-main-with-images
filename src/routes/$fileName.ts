import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import type { Database } from "@/integrations/supabase/types";
import { isGoogleVerificationFilename, mergeData } from "@/lib/content";

const notFound = () => new Response("Not Found", { status: 404 });

export const Route = createFileRoute("/$fileName")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!isGoogleVerificationFilename(params.fileName)) return notFound();
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return new Response("Verification service unavailable", { status: 503 });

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
          const { data, error } = await client.from("site_content").select("data").eq("id", "main").maybeSingle();
          if (error) throw error;
          const verificationFile = mergeData(data?.data ?? {}).seo.googleVerificationFile;
          if (!verificationFile || verificationFile.fileName !== params.fileName) return notFound();
          return new Response(verificationFile.content, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          });
        } catch (error) {
          console.error("Google verification file lookup failed", error);
          return new Response("Verification service unavailable", { status: 503 });
        }
      },
    },
  },
});