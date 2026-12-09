import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

test("blog SEO generator includes static article content, BlogPosting data and sitemap URLs", async () => {
  const source = await fs.readFile("scripts/sync-blog-stories.mjs", "utf8");
  assert.match(source, /body,category,image_url,status,published_at,author_name/);
  assert.match(source, /"@type": "BlogPosting"/);
  assert.match(source, /datePublished/);
  assert.match(source, /renderBody\(story\.body/);
  assert.match(source, /sitemap\.xml/);
  assert.match(source, /status=eq\.published/);
  assert.match(source, /refusing to replace the sitemap/);
  assert.match(source, /replace\(\/</g, "JSON-LD is escaped against script injection");
});
