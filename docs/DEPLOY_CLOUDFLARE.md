# Deploying Makebun to Cloudflare Pages (`makebun.site`)

Makebun is 100% static and browser-local — no backend servers, databases, or paid APIs are required.

## 1. Cloudflare Pages Build Settings
Connect the private GitHub repository (`CoderSufiyan/makebun.site`) in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:

- **Production branch:** `main`
- **Build command:** `npm run build` (or `bun run build`)
- **Build output directory:** `dist`
- **Node version (Environment variable):** `NODE_VERSION = 22`

## 2. SPA Routing & SEO
- `public/_redirects` routes all `/tools/:slug` paths to `/index.html` with HTTP `200`.
- `public/robots.txt` and `public/sitemap.xml` are served directly from the CDN root.

## 3. Custom Domain (`makebun.site`)
1. Add `makebun.site` to Cloudflare (Free plan) and update Namecheap Custom DNS nameservers.
2. In Cloudflare Pages → **Custom domains**, add `makebun.site` and `www.makebun.site`.
3. Enable **Always Use HTTPS** and **Auto Minify / Brotli** (default on Cloudflare Free).
