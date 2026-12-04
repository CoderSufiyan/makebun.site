import fs from 'node:fs';
import path from 'node:path';

const registryText = fs.readFileSync(
  path.resolve(process.cwd(), 'src/data/toolRegistry.ts'),
  'utf8'
);
const expandedText = fs.readFileSync(
  path.resolve(process.cwd(), 'src/data/expandedTools50.ts'),
  'utf8'
);

const slugs = new Set();
for (const m of registryText.matchAll(/slug:\s*'([a-z0-9-]+)'/g)) {
  slugs.add(m[1]);
}
for (const m of expandedText.matchAll(/makeTool\(\s*'([a-z0-9-]+)'/g)) {
  slugs.add(m[1]);
}

const urls = [
  '  <url><loc>https://makebun.site/</loc><priority>1.0</priority></url>',
  ...[...slugs]
    .sort()
    .map(
      (slug) =>
        `  <url><loc>https://makebun.site/tools/${slug}</loc><priority>0.8</priority></url>`
    ),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;

fs.writeFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), xml, 'utf8');
console.log(`Generated public/sitemap.xml with ${urls.length} URLs.`);
