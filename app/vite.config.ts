import adapter from '@sveltejs/adapter-static'
import tailwindcss from '@tailwindcss/vite'
import { withPwa } from '@vite-pwa/sveltekit'
import { defineConfig } from 'vite'

export default defineConfig({
	worker: {
		format: 'es'
	},
	plugins: [
		tailwindcss(),
		// withPwa wraps the sveltekit() plugin (vite-pwa/sveltekit 2); its first
		// argument is the SvelteKit config, which no longer lives in svelte.config.js
		...withPwa(
			{
				adapter: adapter({
					fallback: 'index.html'
				}),
				csp: {
					mode: 'auto',
					directives: {
						'default-src': ['self'],
						// 'wasm-unsafe-eval' lets the AVIF encoder instantiate WebAssembly; the
						// schema validator is precompiled (scripts/build-validator.mjs), so no eval
						'script-src': ['self', 'wasm-unsafe-eval'],
						'connect-src': ['self', 'https://api.github.com', 'https://api.anthropic.com'],
						'img-src': ['self', 'data:', 'blob:'],
						'style-src': ['self', 'unsafe-inline'],
						'object-src': ['none'],
						'base-uri': ['self']
					}
				}
			},
			{
				registerType: 'autoUpdate',
				manifest: {
					name: 'Kellerverwaltung',
					short_name: 'Keller',
					description: 'Personal wine cellar tracker',
					theme_color: '#A62A17',
					background_color: '#ffffff',
					display: 'standalone',
					icons: [
						{
							src: 'icon-192.png',
							sizes: '192x192',
							type: 'image/png'
						},
						{
							src: 'icon-512.png',
							sizes: '512x512',
							type: 'image/png'
						}
					]
				},
				maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
			}
		)
	]
})
