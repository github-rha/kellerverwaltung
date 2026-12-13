import { beforeEach, describe, expect, it, vi } from 'vitest'
import { get as storeGet } from 'svelte/store'
import { clear } from 'idb-keyval'
import { createWine, initStore, updateWine } from './store'
import { loadCellar, loadPhoto, savePhoto, savePhotoBuffer, unsyncedStore } from './persist'
import { SyncError, forcePull, gitBlobSha, looksLikeAvif, pull, push } from './sync'
import type { SyncSettings } from './settings'
import type { Cellar } from './types'

const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

const settings: SyncSettings = { repo: 'user/cellar', pat: 'test-pat' }

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' }
	})
}

function notFound(): Response {
	return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
}

function textToBase64(text: string): string {
	const bytes = new TextEncoder().encode(text)
	let binary = ''
	for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
	return btoa(binary)
}

function bufferToBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer)
	let binary = ''
	for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
	return btoa(binary)
}

const emptyCellar: Cellar = { schemaVersion: 1, wines: [] }

// Minimal AVIF: ISO-BMFF 'ftyp' box with 'avif' brand, plus a few payload bytes.
function avifBytes() {
	return new Uint8Array([
		0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x10, 0x20, 0x30
	])
}

function fakePhotoBlob(): Blob {
	const buffer = new Uint8Array([1, 2, 3, 4]).buffer
	return { arrayBuffer: () => Promise.resolve(buffer) } as unknown as Blob
}

beforeEach(async () => {
	await clear()
	await initStore()
	mockFetch.mockReset()
})

describe('push', () => {
	it('PUTs cellar.json with correct base64 content when file does not exist', async () => {
		mockFetch
			.mockResolvedValueOnce(notFound()) // GET cellar.json → 404
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT cellar.json
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json → 404 (no OCR data, file absent)

		await push(settings)

		const putCall = mockFetch.mock.calls[1]
		expect(putCall[0]).toBe('https://api.github.com/repos/user/cellar/contents/data/cellar.json')
		expect(putCall[1].method).toBe('PUT')
		const body = JSON.parse(putCall[1].body)
		expect(body.message).toBe('sync: update cellar.json')
		expect(body.sha).toBeUndefined()
		// Verify the content decodes back to valid cellar JSON
		const decoded = new TextDecoder().decode(
			Uint8Array.from(atob(body.content), (c) => c.charCodeAt(0))
		)
		expect(JSON.parse(decoded)).toMatchObject({ schemaVersion: 1, wines: [] })
	})

	it('includes SHA in PUT when cellar.json already exists on GitHub', async () => {
		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'existing-sha', content: '' }) // GET → file exists
			)
			.mockResolvedValueOnce(jsonResponse({}, 200)) // PUT cellar.json
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json → 404

		await push(settings)

		const body = JSON.parse(mockFetch.mock.calls[1][1].body)
		expect(body.sha).toBe('existing-sha')
	})

	it('PUTs each photo at the correct path', async () => {
		const wine = await createWine({
			type: 'red',
			producer: 'Keller',
			name: 'Riesling',
			vintage: 2020,
			bottles: 3,
			notes: '',
			country: ''
		})
		await savePhoto(wine.id, fakePhotoBlob())
		await updateWine(wine.id, { photoRef: `photos/${wine.id}.avif` })

		mockFetch
			.mockResolvedValueOnce(notFound()) // GET data/photos listing → 404
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT photo
			.mockResolvedValueOnce(notFound()) // GET cellar.json → 404
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT cellar.json

		await push(settings)

		expect(mockFetch.mock.calls[0][0]).toBe(
			'https://api.github.com/repos/user/cellar/contents/data/photos'
		)

		const photoPutCall = mockFetch.mock.calls[1]
		expect(photoPutCall[0]).toBe(
			`https://api.github.com/repos/user/cellar/contents/data/photos/${wine.id}.avif`
		)
		expect(photoPutCall[1].method).toBe('PUT')
		const photoBody = JSON.parse(photoPutCall[1].body)
		expect(photoBody.sha).toBeUndefined()
		// Verify photo content is base64-encoded binary
		const decoded = Uint8Array.from(atob(photoBody.content), (c) => c.charCodeAt(0))
		expect(Array.from(decoded)).toEqual([1, 2, 3, 4])
	})

	it('skips uploading a photo whose content is unchanged on GitHub', async () => {
		const wine = await createWine({
			type: 'red',
			producer: 'Keller',
			name: 'Riesling',
			vintage: 2020,
			bottles: 3,
			notes: '',
			country: ''
		})
		await savePhoto(wine.id, fakePhotoBlob())
		await updateWine(wine.id, { photoRef: `photos/${wine.id}.avif` })
		const sha = await gitBlobSha(new Uint8Array([1, 2, 3, 4]))

		mockFetch
			.mockResolvedValueOnce(jsonResponse([{ name: `${wine.id}.avif`, sha }])) // listing
			.mockResolvedValueOnce(notFound()) // GET cellar.json
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT cellar.json

		await push(settings)

		expect(mockFetch).toHaveBeenCalledTimes(3)
		expect(mockFetch.mock.calls[2][0]).toContain('data/cellar.json')
	})

	it('re-uploads a changed photo with the remote SHA', async () => {
		const wine = await createWine({
			type: 'red',
			producer: 'Keller',
			name: 'Riesling',
			vintage: 2020,
			bottles: 3,
			notes: '',
			country: ''
		})
		await savePhoto(wine.id, fakePhotoBlob())
		await updateWine(wine.id, { photoRef: `photos/${wine.id}.avif` })

		mockFetch
			.mockResolvedValueOnce(jsonResponse([{ name: `${wine.id}.avif`, sha: 'stale-sha' }]))
			.mockResolvedValueOnce(jsonResponse({}, 200)) // PUT photo
			.mockResolvedValueOnce(notFound()) // GET cellar.json
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT cellar.json

		await push(settings)

		expect(JSON.parse(mockFetch.mock.calls[1][1].body).sha).toBe('stale-sha')
	})

	it('sets unsyncedStore to false after success', async () => {
		// Create a wine to make the store unsynced
		await createWine({
			type: 'white',
			producer: 'P',
			name: 'N',
			vintage: 2021,
			bottles: 1,
			notes: '',
			country: ''
		})
		expect(storeGet(unsyncedStore)).toBe(true)

		mockFetch
			.mockResolvedValueOnce(notFound()) // GET cellar.json
			.mockResolvedValueOnce(jsonResponse({}, 201)) // PUT cellar.json

		await push(settings)

		expect(storeGet(unsyncedStore)).toBe(false)
	})

	it('throws SyncError when GitHub returns 401', async () => {
		mockFetch.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))

		await expect(push(settings)).rejects.toBeInstanceOf(SyncError)
	})
})

describe('pull', () => {
	it('throws SyncError("unsynced") when local changes exist', async () => {
		await createWine({
			type: 'red',
			producer: 'P',
			name: 'N',
			vintage: 2020,
			bottles: 1,
			notes: '',
			country: ''
		})
		expect(storeGet(unsyncedStore)).toBe(true)

		await expect(pull(settings)).rejects.toThrow('unsynced')
	})

	it('downloads and applies cellar.json from GitHub', async () => {
		const remoteCellar: Cellar = {
			schemaVersion: 1,
			wines: [
				{
					id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
					type: 'white',
					producer: 'Remote Producer',
					producerKey: 'remote-producer',
					name: 'Remote Wine',
					vintage: 2019,
					bottles: 5,
					notes: '',
					country: '',
					photoRef: '',
					addedAt: '2025-01-01T00:00:00Z'
				}
			]
		}

		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({
					sha: 'abc',
					content: textToBase64(JSON.stringify(remoteCellar))
				})
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		await pull(settings)

		const cellar = await loadCellar()
		expect(cellar.wines).toHaveLength(1)
		expect(cellar.wines[0].producer).toBe('Remote Producer')
	})

	it('downloads photos referenced in pulled cellar', async () => {
		const photoBytes = avifBytes()
		const wineId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
		const remoteCellar: Cellar = {
			schemaVersion: 1,
			wines: [
				{
					id: wineId,
					type: 'red',
					producer: 'P',
					producerKey: 'p',
					name: 'N',
					vintage: 2020,
					bottles: 1,
					notes: '',
					country: '',
					photoRef: `photos/${wineId}.avif`,
					addedAt: '2025-01-01T00:00:00Z'
				}
			]
		}

		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(remoteCellar)) })
			)
			.mockResolvedValueOnce(jsonResponse([{ name: `${wineId}.avif`, sha: 'sha2' }]))
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha2', content: bufferToBase64(photoBytes.buffer) })
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		await pull(settings)

		const photo = await loadPhoto(wineId)
		expect(photo).toBeDefined()
		expect(photo).toBeInstanceOf(Blob)
	})

	it('skips downloading a photo already present locally with the same content', async () => {
		const photoBytes = avifBytes()
		const wineId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
		const remoteCellar: Cellar = {
			schemaVersion: 1,
			wines: [
				{
					id: wineId,
					type: 'red',
					producer: 'P',
					producerKey: 'p',
					name: 'N',
					vintage: 2020,
					bottles: 1,
					notes: '',
					country: '',
					photoRef: `photos/${wineId}.avif`,
					addedAt: '2025-01-01T00:00:00Z'
				}
			]
		}
		await savePhotoBuffer(wineId, photoBytes.buffer)
		const sha = await gitBlobSha(photoBytes)

		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(remoteCellar)) })
			)
			.mockResolvedValueOnce(jsonResponse([{ name: `${wineId}.avif`, sha }]))

		await forcePull(settings)

		expect(mockFetch).toHaveBeenCalledTimes(2)
		expect(await loadPhoto(wineId)).toBeInstanceOf(Blob)
	})

	it('skips a remote photo whose bytes are not a valid AVIF', async () => {
		const wineId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
		const remoteCellar: Cellar = {
			schemaVersion: 1,
			wines: [
				{
					id: wineId,
					type: 'red',
					producer: 'P',
					producerKey: 'p',
					name: 'N',
					vintage: 2020,
					bottles: 1,
					notes: '',
					country: '',
					photoRef: `photos/${wineId}.avif`,
					addedAt: '2025-01-01T00:00:00Z'
				}
			]
		}

		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(remoteCellar)) })
			)
			.mockResolvedValueOnce(jsonResponse([{ name: `${wineId}.avif`, sha: 'sha2' }]))
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha2', content: bufferToBase64(new Uint8Array([1, 2, 3, 4]).buffer) })
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		await pull(settings)

		const photo = await loadPhoto(wineId)
		expect(photo).toBeUndefined()
	})

	it('deletes local photos not present in pulled cellar', async () => {
		const localWine = await createWine({
			type: 'red',
			producer: 'P',
			name: 'N',
			vintage: 2020,
			bottles: 1,
			notes: '',
			country: ''
		})
		await savePhoto(localWine.id, fakePhotoBlob())
		await updateWine(localWine.id, { photoRef: `photos/${localWine.id}.avif` })

		// Remote cellar has no wines (and thus no photos)
		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(emptyCellar)) })
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		// Need to manually markSynced so pull isn't blocked
		const { markSynced } = await import('./persist')
		await markSynced()

		await pull(settings)

		const photo = await loadPhoto(localWine.id)
		expect(photo).toBeUndefined()
	})

	it('throws SyncError when cellar.json is not on GitHub', async () => {
		mockFetch.mockResolvedValueOnce(notFound())

		await expect(pull(settings)).rejects.toBeInstanceOf(SyncError)
	})

	it('throws SyncError when pulled cellar fails schema validation', async () => {
		const badCellar = { schemaVersion: 1, wines: [{ invalid: true }] }
		mockFetch.mockResolvedValueOnce(
			jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(badCellar)) })
		)

		await expect(pull(settings)).rejects.toBeInstanceOf(SyncError)
	})

	it('sets unsyncedStore to false after successful pull', async () => {
		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(emptyCellar)) })
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		await pull(settings)

		expect(storeGet(unsyncedStore)).toBe(false)
	})
})

describe('gitBlobSha', () => {
	it('matches the SHA git assigns to the same content', async () => {
		expect(await gitBlobSha(new TextEncoder().encode('hello\n'))).toBe(
			'ce013625030ba8dba906f756967f9e9ca394464a'
		)
	})
})

describe('looksLikeAvif', () => {
	it('accepts bytes with an ftyp box header', () => {
		expect(looksLikeAvif(avifBytes())).toBe(true)
	})

	it('rejects bytes without an ftyp box header', () => {
		expect(looksLikeAvif(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBe(false)
	})

	it('rejects bytes shorter than a box header', () => {
		expect(looksLikeAvif(new Uint8Array([0x66, 0x74, 0x79, 0x70]))).toBe(false)
	})
})

describe('forcePull', () => {
	it('succeeds even when unsyncedStore is true', async () => {
		await createWine({
			type: 'red',
			producer: 'P',
			name: 'N',
			vintage: 2020,
			bottles: 1,
			notes: '',
			country: ''
		})
		expect(storeGet(unsyncedStore)).toBe(true)

		mockFetch
			.mockResolvedValueOnce(
				jsonResponse({ sha: 'sha1', content: textToBase64(JSON.stringify(emptyCellar)) })
			)
			.mockResolvedValueOnce(notFound()) // GET ocr-training.json

		await expect(forcePull(settings)).resolves.toBeUndefined()

		const cellar = await loadCellar()
		expect(cellar.wines).toHaveLength(0)
	})
})
