# SEO and Search Console Settings

## Build
- Extend the existing `site_content` JSON settings with backwards-compatible SEO fields and defaults.
- Add an SEO & Indexing admin section with metadata inputs, list fields, Search Console file validation, JSON-LD preview, and a save action using the existing protected content flow.
- Render the configured metadata and Person JSON-LD on `/`, and serve the saved verification file only when its root filename matches the required pattern.

## Verify
- Add focused tests for defaults, schema generation, and verification filenames; run them and check the preview build diagnostics.

## Technical details
- Keep the existing single-row content document and token-protected save function; no new database table is needed.
- TanStack Start has no Next.js `revalidatePath`; saving persists the settings, invalidates the admin query, and future homepage requests read the current row.