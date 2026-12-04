import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const slugs = new Set();

// 1. RAW_TOOL_REGISTRY in src/data/toolRegistry.ts
const registryContent = fs.readFileSync(path.join(root, 'src/data/toolRegistry.ts'), 'utf8');
const rawStart = registryContent.indexOf('export const RAW_TOOL_REGISTRY');
const rawSlice = rawStart >= 0 ? registryContent.slice(rawStart) : registryContent;
const slugRegex = /slug:\s*'([a-z0-9-]+)'/g;
let match;
while ((match = slugRegex.exec(rawSlice)) !== null) {
  slugs.add(match[1]);
}

// 2. makeTool('...') in src/data/expandedTools50.ts
const expandedContent = fs.readFileSync(path.join(root, 'src/data/expandedTools50.ts'), 'utf8');
const makeToolRegex = /makeTool\(\s*'([a-z0-9-]+)'/g;
while ((match = makeToolRegex.exec(expandedContent)) !== null) {
  slugs.add(match[1]);
}

// 3. src/data/quickUtilityTools.ts
const quickContent = fs.readFileSync(path.join(root, 'src/data/quickUtilityTools.ts'), 'utf8');
slugRegex.lastIndex = 0;
while ((match = slugRegex.exec(quickContent)) !== null) {
  slugs.add(match[1]);
}

const today = new Date().toISOString().slice(0, 10);
const urls = [
  { loc: 'https://makebun.site/', priority: '1.0' },
  ...Array.from(slugs)
    .sort()
    .map((slug) => ({
      loc: `https://makebun.site/tools/${slug}`,
      priority: '0.8',
    })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

fs.writeFileSync(path.join(root, 'public/sitemap.xml'), xml, 'utf8');
console.log(`Generated public/sitemap.xml with ${urls.length} URLs (${slugs.size} tools).`);
