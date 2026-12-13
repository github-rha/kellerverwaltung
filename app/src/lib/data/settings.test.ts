import { beforeEach, describe, expect, it } from 'vitest'
import { clear } from 'idb-keyval'
import {
	isConfigured,
	isValidRepo,
	loadClaudeApiKey,
	loadSettings,
	saveClaudeApiKey,
	saveSettings
} from './settings'

beforeEach(async () => {
	await clear()
})

describe('settings', () => {
	it('returns empty strings when nothing stored', async () => {
		const settings = await loadSettings()
		expect(settings).toEqual({ repo: '', pat: '' })
	})

	it('roundtrips repo and PAT', async () => {
		await saveSettings({ repo: 'user/cellar', pat: 'github_pat_abc123' })
		const settings = await loadSettings()
		expect(settings).toEqual({ repo: 'user/cellar', pat: 'github_pat_abc123' })
	})

	it('isConfigured returns false when repo is empty', () => {
		expect(isConfigured({ repo: '', pat: 'abc' })).toBe(false)
	})

	it('isConfigured returns false when PAT is empty', () => {
		expect(isConfigured({ repo: 'user/repo', pat: '' })).toBe(false)
	})

	it('isConfigured returns true when both are set', () => {
		expect(isConfigured({ repo: 'user/repo', pat: 'abc' })).toBe(true)
	})
})

describe('claude api key', () => {
	it('returns empty string when nothing stored', async () => {
		expect(await loadClaudeApiKey()).toBe('')
	})
	it('roundtrips the key', async () => {
		await saveClaudeApiKey('sk-ant-abc123')
		expect(await loadClaudeApiKey()).toBe('sk-ant-abc123')
	})
})

describe('isValidRepo', () => {
	it('accepts owner/repo names', () => {
		expect(isValidRepo('octo-cat/my.cellar_data')).toBe(true)
	})

	it('rejects values that are not exactly owner/repo', () => {
		for (const repo of ['cellar', 'a/b/c', 'owner/..', '../x', 'owner/repo?x=1', 'own er/repo']) {
			expect(isValidRepo(repo)).toBe(false)
		}
	})
})
