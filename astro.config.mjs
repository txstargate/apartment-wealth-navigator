// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';
import { collectLastmodSources, lastmodFor } from './src/lib/sitemap-lastmod.ts';

// Sitemap lastmod (2026-09-20): articles carry their publishDate, static
// pages the last git commit of their source, anything else no lastmod.
const root = fileURLToPath(new URL('.', import.meta.url));
const lastmodSources = collectLastmodSources(root);

// https://astro.build/config
export default defineConfig({
	site: 'https://apartmentwealthnavigator.com',
	// PageSpeed pass (2026-12-04): the fonts are fetched at build time and
	// served from this domain, and the small stylesheets are written into each
	// page, so nothing outside the page delays the first paint.
	build: { inlineStylesheets: 'always' },
	fonts: [
		{
			provider: fontProviders.google(),
			name: 'Inter',
			cssVariable: '--font-inter',
			weights: [400, 500, 600],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext'],
			fallbacks: ['-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
		},
		{
			provider: fontProviders.google(),
			name: 'Playfair Display',
			cssVariable: '--font-playfair',
			weights: [600, 700],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext'],
			fallbacks: ['Georgia', 'serif'],
		},
	],
	integrations: [
		mdx(),
		sitemap({
			// Door A letter page (2026-12-07): /m/ is noindex, so it stays out.
			filter: (page) => !new URL(page).pathname.startsWith('/m/'),
			serialize(item) {
				const lastmod = lastmodFor(item.url, lastmodSources);
				return lastmod ? { ...item, lastmod } : item;
			},
		}),
	],
});
