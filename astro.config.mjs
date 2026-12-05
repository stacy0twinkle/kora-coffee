// @ts-check
import { defineConfig } from 'astro/config';

// Static output: build command `npm run build`, output directory `dist`.
// Works on Cloudflare Pages and Render. SITE_URL sets the canonical address.
export default defineConfig({
  site: process.env.SITE_URL || 'https://kora-coffee.onrender.com',
  output: 'static',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
});
