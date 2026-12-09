import fs from "node:fs/promises";

const supabaseUrl = "https://owvvimydkjsjlrmnzvdi.supabase.co";
const publishableKey = "sb_publishable_fLCaYsS1Pbp1Kd9blLXHSA_s-_9NNtF";
const baseUrl = "https://blog.timauunionfc.co.ke";
const template = await fs.readFile("story.html", "utf8");
const response = await fetch(
  `${supabaseUrl}/rest/v1/blog_articles?select=slug,title,excerpt,body,category,image_url,status,published_at,author_name&status=eq.published&order=published_at.desc`,
  { headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}` } }
);
if (!response.ok) throw new Error(`Supabase story query failed: ${response.status} ${await response.text()}`);
const stories = await response.json();
if (!Array.isArray(stories) || stories.length === 0) throw new Error("Published story query returned no articles; refusing to replace the sitemap.");

const esc = (value = "") => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const absolute = (value) => { try { const u = new URL(value); return u.protocol === "https:" ? u.href : ""; } catch { return ""; } };
const inline = (value) => esc(value).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
function renderBody(source = "") {
  return String(source).replace(/\r/g, "").split(/\n\s*\n/).map(block => {
    const lines = block.trim().split("\n").map(line => line.trim()).filter(Boolean);
    if (!lines.length) return "";
    if (lines.length === 1 && /^##\s+/.test(lines[0])) return `<h2>${inline(lines[0].replace(/^##\s+/, ""))}</h2>`;
    if (lines.length === 1 && /^###\s+/.test(lines[0])) return `<h3>${inline(lines[0].replace(/^###\s+/, ""))}</h3>`;
    return `<p>${lines.map(inline).join("<br>")}</p>`;
  }).filter(Boolean).join("\n");
}
const meta = (attr, name, content) => `<meta ${attr}="${name}" content="${esc(content)}">`;
const replaceMeta = (html, selector, tag) => {
  const re = new RegExp(`<meta\\s+[^>]*?(?:property|name)=["']${selector}["'][^>]*>`, "i");
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `${tag}</head>`);
};
const valid = stories.filter(story => story.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story.slug) && story.title);
if (!valid.length) throw new Error("No valid published story slugs were returned.");
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  `  <url><loc>${baseUrl}/</loc></url>`,
  ...valid.map(story => {
    const date = story.published_at ? new Date(story.published_at) : null;
    const lastmod = date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : "";
    return `  <url><loc>${baseUrl}/stories/${encodeURIComponent(story.slug)}/</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
  }),
  "</urlset>",
  ""
].join("\n");
let changed = [];
for (const story of valid) {
  const title = story.title;
  const description = (story.excerpt || title).replace(/\s+/g, " ").slice(0, 200);
  const url = `${baseUrl}/stories/${encodeURIComponent(story.slug)}/`;
  const image = absolute(story.image_url) || "https://timauunionfc.co.ke/assets/club-crest.jpg";
  const published = story.published_at && !Number.isNaN(new Date(story.published_at).getTime()) ? new Date(story.published_at).toISOString() : undefined;
  const article = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    image: [image],
    author: { "@type": "Person", name: story.author_name || "Timau Union FC" },
    publisher: { "@type": "Organization", name: "Timau Union FC", url: "https://timauunionfc.co.ke/", logo: { "@type": "ImageObject", url: "https://timauunionfc.co.ke/assets/club-crest.jpg" } },
    ...(published ? { datePublished: published, dateModified: published } : {})
  };
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)} | Timau Union FC Blog</title>`);
  html = replaceMeta(html, "description", meta("name", "description", description));
  for (const [name, content] of [["og:type","article"],["og:site_name","Timau Union FC Blog"],["og:title",title],["og:description",description],["og:url",url],["og:image",image],["og:image:secure_url",image],["og:image:type",image.toLowerCase().endsWith(".png")?"image/png":image.toLowerCase().endsWith(".webp")?"image/webp":"image/jpeg"],["og:image:alt",title]]) html = replaceMeta(html, name, meta("property", name, content));
  for (const [name, content] of [["twitter:card",story.image_url?"summary_large_image":"summary"],["twitter:title",title],["twitter:description",description],["twitter:image",image]]) html = replaceMeta(html, name, meta("name", name, content));
  const canonical = `<link rel="canonical" href="${esc(url)}">`;
  html = /<link\s+rel=["']canonical["'][^>]*>/i.test(html) ? html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonical) : html.replace("</head>", `${canonical}</head>`);
  html = html.replace("</head>", `<script type="application/ld+json">${JSON.stringify(article).replace(/</g, "\\u003c")}</script></head>`);
  html = html.replace('<h1 id="story-title">Loading story…</h1>', `<h1 id="story-title">${esc(title)}</h1>`);
  html = html.replace('<p id="story-excerpt" class="article-deck"></p>', `<p id="story-excerpt" class="article-deck">${esc(description)}</p>`);
  html = html.replace('<div id="story-byline" class="article-byline"></div>', `<div id="story-byline" class="article-byline">${esc(story.author_name || "Timau Union FC")}${published ? ` · <time datetime="${published}">${new Date(published).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>` : ""}</div>`);
  if (story.image_url && absolute(story.image_url)) {
    html = html.replace('<div id="story-image-wrap" hidden><img id="story-image" class="dynamic-story-image" alt=""></div>', `<div id="story-image-wrap"><img id="story-image" class="dynamic-story-image" src="${esc(image)}" alt="${esc(title)}" fetchpriority="high" decoding="async"></div>`);
  }
  html = html.replace('<div id="story-body" class="article-content"><p>Loading the article…</p></div>', `<div id="story-body" class="article-content">${renderBody(story.body || "") || "<p>Full story content will be available soon.</p>"}</div>`);
  const path = `stories/${story.slug}/index.html`;
  await fs.mkdir(`stories/${story.slug}`, { recursive: true });
  let old = "";
  try { old = await fs.readFile(path, "utf8"); } catch {}
  if (old !== html) { await fs.writeFile(path, html); changed.push(path); }
}
const oldSitemap = await fs.readFile("sitemap.xml", "utf8").catch(() => "");
if (oldSitemap !== sitemap) { await fs.writeFile("sitemap.xml", sitemap); changed.push("sitemap.xml"); }
console.log(changed.length ? `Updated: ${changed.join(", ")}` : "Published article pages and sitemap are already up to date.");
