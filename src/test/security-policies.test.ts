import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "drizzle/migrations/0000_restrict_public_reads_and_media_storage.sql",
  "utf8",
);

describe("selected public access policies", () => {
  it("limits guestbook reads to the newest 100 entries", () => {
    expect(migration).toMatch(/ORDER BY entry\.created_at DESC, entry\.id DESC\s+LIMIT 100/);
    expect(migration).toMatch(
      /CREATE POLICY "Public can read newest guestbook entries"[\s\S]*?USING \(public\.guestbook_entry_is_recent\(id\)\);/,
    );
  });

  it("keeps only the main site-content row public", () => {
    expect(migration).toMatch(
      /CREATE POLICY "Public can read main site content"[\s\S]*?USING \(id = 'main'\);/,
    );
  });

  it("removes direct public reads from media storage", () => {
    expect(migration).toContain('DROP POLICY IF EXISTS "Public media read" ON storage.objects;');
  });
});