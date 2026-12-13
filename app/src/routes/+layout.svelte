<script lang="ts">
	import '../app.css'
	import { onMount } from 'svelte'
	import { dev } from '$app/env'

	let { children } = $props()

	// @vite-pwa/sveltekit builds sw.js but can't inject its register script
	// into SvelteKit-rendered HTML, so register it here for offline use.
	onMount(() => {
		if (dev || !('serviceWorker' in navigator)) return
		navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
	})
</script>

{@render children()}
