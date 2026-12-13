import type { WineType } from '#lib/data/types.ts'

export interface OcrResult {
	text: string
	country?: string
	type?: WineType
}

const WINE_TYPES: readonly WineType[] = ['red', 'white', 'sparkling', 'dessert', 'rose']

const API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-haiku-5-5'
const SYSTEM = `You are a wine label reader. Extract:
- producer: winery or producer name
- name: wine name or cuvée
- vintage: 4-digit year, or empty string if not visible
- country: country of origin in English, or empty string if not visible
- type: one of "red", "white", "rose", "sparkling", "dessert", or empty string if not determinable
Reply with ONLY valid JSON: {"producer":"...","name":"...","vintage":"...","country":"...","type":"..."}`

const MAX_DIMENSION = 1568

async function normaliseBlob(blob: Blob): Promise<{ data: string; mediaType: string }> {
	const supported = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
	const bitmap = await createImageBitmap(blob)
	const { width, height } = bitmap
	const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height))
	const w = Math.round(width * scale)
	const h = Math.round(height * scale)
	const canvas = new OffscreenCanvas(w, h)
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
	bitmap.close()
	const mediaType = supported.includes(blob.type) ? blob.type : 'image/jpeg'
	const out = await canvas.convertToBlob({
		type: mediaType === 'image/gif' ? 'image/jpeg' : mediaType,
		quality: 0.85
	})
	const buf = await out.arrayBuffer()
	const bytes = new Uint8Array(buf)
	let binary = ''
	for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
	return { data: btoa(binary), mediaType: out.type }
}

export async function runClaudeOcr(blob: Blob, apiKey: string): Promise<OcrResult> {
	const { data, mediaType } = await normaliseBlob(blob)
	const res = await fetch(API_URL, {
		method: 'POST',
		headers: {
			'x-api-key': apiKey,
			'anthropic-version': '2023-06-01',
			'anthropic-dangerous-direct-browser-access': 'true',
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			model: MODEL,
			max_tokens: 256,
			// Haiku 5.5 thinks by default; a label read doesn't need it and the
			// thinking tokens would eat the small max_tokens budget
			thinking: { type: 'disabled' },
			system: SYSTEM,
			messages: [
				{
					role: 'user',
					content: [
						{ type: 'image', source: { type: 'base64', media_type: mediaType, data } },
						{ type: 'text', text: 'Extract the wine label fields.' }
					]
				}
			]
		})
	})
	if (!res.ok) {
		const body = await res.text().catch(() => '')
		throw new Error(`Claude API error ${res.status}: ${body}`)
	}
	const json = await res.json()
	const rawText: string =
		json.content?.find((c: { type?: string }) => c.type === 'text')?.text ?? ''
	const match = rawText.match(/\{[\s\S]*\}/)
	let fields: Record<string, string> = {}
	try {
		fields = match ? JSON.parse(match[0]) : {}
	} catch {
		// Claude returned unparseable content — fall through with empty fields
	}
	// Format as newline-separated lines so extractPreFill in +page.svelte works unchanged
	const text = [fields.producer ?? '', fields.name ?? '', fields.vintage ?? '']
		.filter(Boolean)
		.join('\n')
	const rawType = (fields.type ?? '').toLowerCase().trim()
	const type = (WINE_TYPES as readonly string[]).includes(rawType)
		? (rawType as WineType)
		: undefined
	return { text, country: fields.country ?? '', type }
}
