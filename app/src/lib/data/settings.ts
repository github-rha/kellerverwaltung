import { get, set } from 'idb-keyval'

export interface SyncSettings {
	repo: string // "owner/repo"
	pat: string
}

const REPO_KEY = 'kellerverwaltung-settings-repo'
const PAT_KEY = 'kellerverwaltung-settings-pat'

export function isConfigured(settings: SyncSettings): boolean {
	return settings.repo.trim().length > 0 && settings.pat.trim().length > 0
}

// GitHub owner/repo names: no slashes, dots-only segments or other path tricks
// that could point the PAT at a different API endpoint.
export function isValidRepo(repo: string): boolean {
	return /^[A-Za-z0-9-]+\/(?!\.{1,2}$)[A-Za-z0-9._-]+$/.test(repo.trim())
}

export async function loadSettings(): Promise<SyncSettings> {
	const [repo, pat] = await Promise.all([get<string>(REPO_KEY), get<string>(PAT_KEY)])
	return { repo: repo ?? '', pat: pat ?? '' }
}

export async function saveSettings(settings: SyncSettings): Promise<void> {
	await Promise.all([set(REPO_KEY, settings.repo), set(PAT_KEY, settings.pat)])
}

const CLAUDE_KEY = 'kellerverwaltung-settings-claude-key'

export async function loadClaudeApiKey(): Promise<string> {
	return (await get<string>(CLAUDE_KEY)) ?? ''
}

export async function saveClaudeApiKey(key: string): Promise<void> {
	await set(CLAUDE_KEY, key)
}
