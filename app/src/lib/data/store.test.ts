import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clear } from 'idb-keyval'
import {
	adjustCount,
	createWine,
	deleteWine,
	getAllWines,
	getTotalBottles,
	getWine,
	initStore,
	updateWine,
	type CreateWineInput
} from './store'

const sampleInput: CreateWineInput = {
	type: 'red',
	producer: 'Weingut Keller',
	name: 'Riesling Trocken',
	vintage: 2021,
	bottles: 6,
	notes: 'Test note',
	country: 'Germany'
}

beforeEach(async () => {
	await clear()
	await initStore()
})

describe('createWine', () => {
	it('returns a wine with UUID, addedAt, and all fields set', async () => {
		const wine = await createWine(sampleInput)

		expect(wine.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
		expect(wine.addedAt).toBeTruthy()
		expect(wine.type).toBe('red')
		expect(wine.producer).toBe('Weingut Keller')
		expect(wine.producerKey).toBe('weingut-keller')
		expect(wine.name).toBe('Riesling Trocken')
		expect(wine.vintage).toBe(2021)
		expect(wine.bottles).toBe(6)
		expect(wine.notes).toBe('Test note')
	})

	it('with missing required field throws validation error', async () => {
		await expect(createWine({ ...sampleInput, producer: '' })).rejects.toThrow('Validation failed')
	})
})

describe('adjustCount', () => {
	it('increments bottles by 1', async () => {
		const wine = await createWine(sampleInput)
		await adjustCount(wine.id, 1)
		expect(getWine(wine.id)?.bottles).toBe(7)
	})

	it('decrements bottles by 1', async () => {
		const wine = await createWine(sampleInput)
		await adjustCount(wine.id, -1)
		expect(getWine(wine.id)?.bottles).toBe(5)
	})

	it('does not go below 0', async () => {
		const wine = await createWine({ ...sampleInput, bottles: 0 })
		await adjustCount(wine.id, -1)
		expect(getWine(wine.id)?.bottles).toBe(0)
	})

	it('records a history entry when count increases', async () => {
		const wine = await createWine(sampleInput)
		await adjustCount(wine.id, 1)
		const updated = getWine(wine.id)
		expect(updated?.history).toHaveLength(1)
		expect(updated?.history?.[0].delta).toBe(1)
		expect(updated?.history?.[0].bottles).toBe(7)
	})

	it('records a history entry when count decreases', async () => {
		const wine = await createWine(sampleInput)
		await adjustCount(wine.id, -1)
		const updated = getWine(wine.id)
		expect(updated?.history).toHaveLength(1)
		expect(updated?.history?.[0].delta).toBe(-1)
		expect(updated?.history?.[0].bottles).toBe(5)
	})

	it('does not record a history entry when already at 0 and decremented', async () => {
		const wine = await createWine({ ...sampleInput, bottles: 0 })
		await adjustCount(wine.id, -1)
		const updated = getWine(wine.id)
		expect(updated?.history ?? []).toHaveLength(0)
	})

	it('accumulates multiple history entries in order', async () => {
		const wine = await createWine(sampleInput)
		await adjustCount(wine.id, 1)
		await adjustCount(wine.id, -1)
		await adjustCount(wine.id, 1)
		const updated = getWine(wine.id)
		expect(updated?.history).toHaveLength(3)
		expect(updated?.history?.map((h) => h.delta)).toEqual([1, -1, 1])
	})
})

describe('updateWine', () => {
	it('changes fields and preserves others', async () => {
		const wine = await createWine(sampleInput)
		await updateWine(wine.id, { name: 'Updated Name' })

		const updated = getWine(wine.id)
		expect(updated?.name).toBe('Updated Name')
		expect(updated?.producer).toBe('Weingut Keller')
		expect(updated?.vintage).toBe(2021)
	})
})

describe('deleteWine', () => {
	it('removes entry from wines array', async () => {
		const wine = await createWine(sampleInput)
		expect(getAllWines()).toHaveLength(1)

		await deleteWine(wine.id)
		expect(getAllWines()).toHaveLength(0)
	})
})

describe('getAllWines', () => {
	it('returns all wines', async () => {
		await createWine(sampleInput)
		await createWine({ ...sampleInput, name: 'Second Wine' })
		expect(getAllWines()).toHaveLength(2)
	})
})

describe('getTotalBottles', () => {
	it('sums all bottle counts', async () => {
		await createWine({ ...sampleInput, bottles: 6 })
		await createWine({ ...sampleInput, bottles: 4 })
		expect(getTotalBottles()).toBe(10)
	})
})

describe('store on a fresh page load', () => {
	async function freshStore() {
		vi.resetModules()
		return import('./store')
	}

	it('keeps existing wines when a wine is added before the list was loaded', async () => {
		await createWine(sampleInput)
		const store = await freshStore()

		await store.createWine({ ...sampleInput, name: 'Second' })

		const { loadCellar } = await import('./persist')
		const names = (await loadCellar()).wines.map((w) => w.name)
		expect(names).toEqual(['Riesling Trocken', 'Second'])
	})

	it('adjusts the count of a stored wine before the list was loaded', async () => {
		const wine = await createWine(sampleInput)
		const store = await freshStore()

		await store.adjustCount(wine.id, -1)

		const { loadCellar } = await import('./persist')
		const wines = (await loadCellar()).wines
		expect(wines).toHaveLength(1)
		expect(wines[0].bottles).toBe(5)
	})
})
