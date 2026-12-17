import { writeFileSync } from "fs";
import { resolve } from "path";

const BASE_URL = "https://studyspark.mohamadosiullah.com.np";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const entries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/leaderboard", changefreq: "daily", priority: "0.9" },
  { path: "/important-questions", changefreq: "weekly", priority: "0.8" },
  { path: "/contact", changefreq: "monthly", priority: "0.5" },
  { path: "/reviews", changefreq: "weekly", priority: "0.6" },
  // Subject pages
  { path: "/subjects/Physics", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Computer%20Science", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/English", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Mathematics", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Chemistry", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Nepali", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Chemistry%20Lab", changefreq: "weekly", priority: "0.8" },
  { path: "/subjects/Physics%20Lab", changefreq: "weekly", priority: "0.8" },
  { path: "/subjects/Biology", changefreq: "weekly", priority: "0.9" },
  { path: "/subjects/Botany", changefreq: "weekly", priority: "0.8" },
  { path: "/subjects/Zoology", changefreq: "weekly", priority: "0.8" },
];

function generateSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}

writeFileSync(resolve("public/sitemap.xml"), generateSitemap(entries));
console.log(`sitemap.xml written (${entries.length} entries)`);
