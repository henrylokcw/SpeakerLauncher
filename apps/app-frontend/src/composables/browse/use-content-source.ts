import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
	type ContentSource,
	normalizeCfMod,
	projectTypeToCfClassId,
	searchCurseForge,
} from '@/helpers/curseforge'
import { get_search_results_v3 } from '@/helpers/cache.js'

/**
 * Dual-source search for Discover tab (Modrinth + CurseForge).
 * Wire this into Browse.vue by replacing the pure Modrinth search call.
 */
export function useContentSource() {
	const route = useRoute()
	const router = useRouter()
	const source = ref<ContentSource>((route.query.source as ContentSource) || 'modrinth')
	const loading = ref(false)
	const results = ref<any[]>([])
	const error = ref<string | null>(null)

	watch(source, (s) => {
		const q = { ...route.query, source: s === 'modrinth' ? undefined : s }
		router.replace({ query: q })
	})

	async function search(opts: {
		projectType: string
		query?: string
		gameVersion?: string
		limit?: number
		offset?: number
	}) {
		loading.value = true
		error.value = null
		try {
			if (source.value === 'modrinth') {
				const data = await get_search_results_v3({
					query: opts.query,
					limit: opts.limit ?? 20,
					offset: opts.offset ?? 0,
					facets: JSON.stringify([
						[`project_type:${opts.projectType}`],
						...(opts.gameVersion ? [[`versions:${opts.gameVersion}`]] : []),
					]),
				})
				results.value = (data?.hits || []).map((h: any) => ({ ...h, source: 'modrinth' }))
			} else {
				const classId = projectTypeToCfClassId(opts.projectType)
				const data = await searchCurseForge({
					query: opts.query,
					classId,
					gameVersion: opts.gameVersion,
					pageSize: opts.limit ?? 20,
					index: opts.offset ?? 0,
				})
				results.value = (data.data || []).map(normalizeCfMod)
			}
		} catch (e: any) {
			error.value = e?.message || String(e)
			results.value = []
		} finally {
			loading.value = false
		}
	}

	return { source, loading, results, error, search }
}
