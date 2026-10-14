/**
 * CurseForge content search helper for SpeakerLauncher Discover tab.
 *
 * Uses the public CurseForge API (https://docs.curseforge.com/).
 * You need a CurseForge Core API key (free for non-commercial use):
 *   https://console.curseforge.com/
 *
 * Set VITE_CURSEFORGE_API_KEY in your env, or pass apiKey when calling.
 *
 * Minecraft game id on CurseForge = 432
 * Class ids: mods=6, modpacks=4471, resource packs=12, shaders=6552, worlds=17
 */

const CF_BASE = 'https://api.curseforge.com/v1'
const MINECRAFT_GAME_ID = 432

export const CF_CLASS_IDS: Record<string, number> = {
	mod: 6,
	modpack: 4471,
	resourcepack: 12,
	shader: 6552,
	world: 17,
	plugin: 5, // Bukkit plugins (limited relevance for client launcher)
	datapack: 6945,
}

export type ContentSource = 'modrinth' | 'curseforge'

export type CfSearchParams = {
	query?: string
	classId?: number
	gameVersion?: string
	modLoaderType?: number // 1=Forge 4=Fabric 5=Quilt 6=NeoForge
	pageSize?: number
	index?: number
	sortField?: number
	sortOrder?: 'asc' | 'desc'
}

export type CfMod = {
	id: number
	name: string
	slug: string
	summary: string
	downloadCount: number
	logo?: { url: string }
	authors: { name: string; url: string }[]
	links: { websiteUrl: string }
	dateModified: string
	categories: { name: string; id: number }[]
	latestFilesIndexes?: { gameVersion: string; fileId: number; filename: string; modLoader?: number }[]
}

function getApiKey(): string {
	// Injected at build time only — never commit the real key
	return (import.meta as any).env?.VITE_CURSEFORGE_API_KEY || ''
}

async function cfFetch<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
	const key = getApiKey()
	if (!key) {
		throw new Error(
			'CurseForge needs an API key. Create a free key at https://console.curseforge.com/ then set VITE_CURSEFORGE_API_KEY as a GitHub Actions secret and rebuild.',
		)
	}
	const url = new URL(CF_BASE + path)
	if (params) {
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
		}
	}
	const res = await fetch(url.toString(), {
		headers: {
			Accept: 'application/json',
			'x-api-key': key,
		},
	})
	if (!res.ok) {
		const body = await res.text().catch(() => '')
		throw new Error(`CurseForge API ${res.status}: ${body || res.statusText}`)
	}
	return res.json() as Promise<T>
}

/** Search CurseForge projects for Minecraft */
export async function searchCurseForge(params: CfSearchParams = {}): Promise<{ data: CfMod[]; pagination: any }> {
	return cfFetch('/mods/search', {
		gameId: MINECRAFT_GAME_ID,
		classId: params.classId,
		searchFilter: params.query,
		gameVersion: params.gameVersion,
		modLoaderType: params.modLoaderType,
		pageSize: params.pageSize ?? 20,
		index: params.index ?? 0,
		sortField: params.sortField ?? 2, // Popularity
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
) {
	return cfFetch(`/mods/${modId}/files`, {
		gameVersion: opts.gameVersion,
		modLoaderType: opts.modLoaderType,
		pageSize: opts.pageSize ?? 20,
		index: opts.index ?? 0,
	})
}

/** Resolve download URL for a file */
export async function getCurseForgeDownloadUrl(modId: number, fileId: number): Promise<string> {
	const res = await cfFetch<{ data: string }>(`/mods/${modId}/files/${fileId}/download-url`)
	return res.data
}

/**
 * Map Modrinth projectType route param to CurseForge class id.
 */
export function projectTypeToCfClassId(projectType: string): number | undefined {
	return CF_CLASS_IDS[projectType]
}

/**
 * Normalize a CurseForge mod into a shape closer to Modrinth search hits
 * so the Discover UI can render both sources with less branching.
 */
export function normalizeCfMod(mod: CfMod) {
	return {
		source: 'curseforge' as const,
		id: String(mod.id),
		slug: mod.slug,
		title: mod.name,
		description: mod.summary,
		downloads: mod.downloadCount,
		icon_url: mod.logo?.url ?? null,
		author: mod.authors?.[0]?.name ?? 'Unknown',
		url: mod.links?.websiteUrl,
		date_modified: mod.dateModified,
		categories: (mod.categories || []).map((c) => c.name),
		raw: mod,
	}
}
