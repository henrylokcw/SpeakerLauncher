/**
 * CurseForge content search & file lookup helper for SpeakerLauncher.
 *
 * Uses Tauri's native HTTP plugin (`@tauri-apps/plugin-http`) so requests
 * bypass WebView CORS and CSP restrictions.
 *
 * Minecraft game id on CurseForge = 432
 * Class ids: mods=6, modpacks=4471, resource packs=12, shaders=6552, datapacks=6945, worlds=17
 */
import { fetch as tauriFetch } from '@tauri-apps/plugin-http'

import { BUILD_CURSEFORGE_API_KEY } from './curseforge-key.generated'

const CF_BASE = 'https://api.curseforge.com/v1'
const MINECRAFT_GAME_ID = 432
const CUSTOM_KEY_STORAGE = 'speakerlauncher-curseforge-api-key'

export const CF_CLASS_IDS: Record<string, number> = {
	mod: 6,
	modpack: 4471,
	resourcepack: 12,
	shader: 6552,
	world: 17,
	plugin: 5,
	datapack: 6945,
}

export const CF_MOD_LOADER_TYPES: Record<string, number> = {
	forge: 1,
	cauldron: 2,
	liteloader: 3,
	fabric: 4,
	quilt: 5,
	neoforge: 6,
}

export const CF_SORT_OPTIONS = [
	{ value: 2, label: 'Popularity' },
	{ value: 1, label: 'Featured' },
	{ value: 3, label: 'Last updated' },
	{ value: 6, label: 'Total downloads' },
	{ value: 4, label: 'Name' },
] as const

export type ContentSource = 'modrinth' | 'curseforge'

export type CfSearchParams = {
	query?: string
	classId?: number
	gameVersion?: string
	modLoaderType?: number
	pageSize?: number
	index?: number
	sortField?: number
	sortOrder?: 'asc' | 'desc'
}

export type CfPagination = {
	index: number
	pageSize: number
	resultCount: number
	totalCount: number
}

export type CfFile = {
	id: number
	modId: number
	displayName: string
	fileName: string
	releaseType: 1 | 2 | 3 // 1=Release, 2=Beta, 3=Alpha
	fileDate: string
	fileLength: number
	downloadUrl: string | null
	gameVersions: string[]
}

export type CfMod = {
	id: number
	name: string
	slug: string
	summary: string
	downloadCount: number
	logo?: { url: string; thumbnailUrl?: string }
	authors: { name: string; url: string }[]
	links: { websiteUrl: string }
	dateModified: string
	categories: { name: string; id: number }[]
	allowModDistribution?: boolean | null
	latestFiles?: CfFile[]
	latestFilesIndexes?: {
		gameVersion: string
		fileId: number
		filename: string
		modLoader?: number
	}[]
}

export type NormalizedCfMod = {
	source: 'curseforge'
	id: number
	slug: string
	title: string
	description: string
	downloads: number
	icon_url: string | null
	author: string
	url: string
	date_modified: string
	categories: string[]
	allowDistribution: boolean
	raw: CfMod
}

export function getCustomCurseForgeApiKey(): string {
	try {
		return window.localStorage.getItem(CUSTOM_KEY_STORAGE)?.trim() || ''
	} catch {
		return ''
	}
}

export function setCustomCurseForgeApiKey(key: string): void {
	try {
		const trimmed = key.trim()
		if (trimmed) {
			window.localStorage.setItem(CUSTOM_KEY_STORAGE, trimmed)
		} else {
			window.localStorage.removeItem(CUSTOM_KEY_STORAGE)
		}
	} catch {
		// ignore storage errors
	}
}

export function getCurseForgeApiKey(): string {
	const custom = getCustomCurseForgeApiKey()
	if (custom) return custom
	const envKey = (import.meta.env?.VITE_CURSEFORGE_API_KEY as string | undefined)?.trim()
	if (envKey) return envKey
	return BUILD_CURSEFORGE_API_KEY.trim()
}

export function hasCurseForgeApiKey(): boolean {
	return getCurseForgeApiKey().length > 0
}

async function cfFetch<T>(
	path: string,
	params?: Record<string, string | number | undefined>,
): Promise<T> {
	const key = getCurseForgeApiKey()
	if (!key) {
		throw new Error(
			'CurseForge API key is not configured. Add VITE_CURSEFORGE_API_KEY to GitHub Actions secrets or enter a personal CurseForge API key below.',
		)
	}
	const url = new URL(CF_BASE + path)
	if (params) {
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
		}
	}
	const res = await tauriFetch(url.toString(), {
		method: 'GET',
		headers: {
			Accept: 'application/json',
			'x-api-key': key,
		},
	})
	if (!res.ok) {
		const body = await res.text().catch(() => '')
		if (res.status === 403) {
			throw new Error(
				'CurseForge rejected the API key (HTTP 403). Check that your VITE_CURSEFORGE_API_KEY is valid.',
			)
		}
		throw new Error(`CurseForge API error ${res.status}: ${body || res.statusText}`)
	}
	return (await res.json()) as T
}

/** Search CurseForge projects for Minecraft */
export async function searchCurseForge(
	params: CfSearchParams = {},
): Promise<{ data: CfMod[]; pagination: CfPagination }> {
	return cfFetch('/mods/search', {
		gameId: MINECRAFT_GAME_ID,
		classId: params.classId,
		searchFilter: params.query?.trim() || undefined,
		gameVersion: params.gameVersion || undefined,
		modLoaderType: params.modLoaderType || undefined,
		pageSize: params.pageSize ?? 20,
		index: params.index ?? 0,
		sortField: params.sortField ?? 2,
		sortOrder: params.sortOrder ?? 'desc',
	})
}

/** Get a single mod by id */
export async function getCurseForgeMod(modId: number): Promise<{ data: CfMod }> {
	return cfFetch(`/mods/${modId}`)
}

/** Get files for a mod */
export async function getCurseForgeModFiles(
	modId: number,
	opts: { gameVersion?: string; modLoaderType?: number; pageSize?: number; index?: number } = {},
): Promise<{ data: CfFile[]; pagination: CfPagination }> {
	return cfFetch(`/mods/${modId}/files`, {
		gameVersion: opts.gameVersion || undefined,
		modLoaderType: opts.modLoaderType || undefined,
		pageSize: opts.pageSize ?? 25,
		index: opts.index ?? 0,
	})
}

/** Resolve download URL for a CurseForge file, with CDN fallback when downloadUrl is null */
export async function resolveCfFileDownloadUrl(modId: number, file: CfFile): Promise<string> {
	if (file.downloadUrl) {
		return file.downloadUrl
	}
	try {
		const res = await cfFetch<{ data: string | null }>(`/mods/${modId}/files/${file.id}/download-url`)
		if (res.data) return res.data
	} catch {
		// Fall through to official ForgeCDN pattern
	}
	const part1 = Math.floor(file.id / 1000)
	const part2 = file.id % 1000
	return `https://edge.forgecdn.net/files/${part1}/${part2}/${encodeURIComponent(file.fileName)}`
}

export function projectTypeToCfClassId(projectType: string): number | undefined {
	return CF_CLASS_IDS[projectType]
}

export function loaderNameToCfType(loader: string | undefined): number | undefined {
	if (!loader) return undefined
	return CF_MOD_LOADER_TYPES[loader.toLowerCase()]
}

export function normalizeCfMod(mod: CfMod): NormalizedCfMod {
	return {
		source: 'curseforge',
		id: mod.id,
		slug: mod.slug,
		title: mod.name,
		description: mod.summary,
		downloads: mod.downloadCount,
		icon_url: mod.logo?.thumbnailUrl ?? mod.logo?.url ?? null,
		author: mod.authors?.[0]?.name ?? 'Unknown',
		url: mod.links?.websiteUrl || `https://www.curseforge.com/minecraft/mc-mods/${mod.slug}`,
		date_modified: mod.dateModified,
		categories: Array.from(new Set((mod.categories || []).map((c) => c.name))),
		allowDistribution: mod.allowModDistribution !== false,
		raw: mod,
	}
}
