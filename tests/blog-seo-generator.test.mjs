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

test("story template installs the shared Google Tag Manager container for generated articles", async () => {
  const template = await fs.readFile("story.html", "utf8");
  assert.equal((template.match(/GTM-WF8RKN5Q/g) || []).length, 2);
  assert.match(template, /googletagmanager\.com\/gtm\.js\?id=GTM-WF8RKN5Q/);
  assert.match(template, /googletagmanager\.com\/ns\.html\?id=GTM-WF8RKN5Q/);
});
