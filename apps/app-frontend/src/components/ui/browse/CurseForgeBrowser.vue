<script setup lang="ts">
import {
	CheckIcon,
	DownloadIcon,
	ExternalIcon,
	KeyIcon,
	RefreshCwIcon,
	SearchIcon,
	SpinnerIcon,
	XIcon,
} from '@modrinth/assets'
import { Button, injectNotificationManager } from '@modrinth/ui'
import { openUrl } from '@tauri-apps/plugin-opener'
import { useDebounceFn } from '@vueuse/core'
import { computed, onMounted, ref, watch } from 'vue'

import {
	CF_SORT_OPTIONS,
	type CfFile,
	getCurseForgeModFiles,
	getCustomCurseForgeApiKey,
	loaderNameToCfType,
	type NormalizedCfMod,
	normalizeCfMod,
	projectTypeToCfClassId,
	resolveCfFileDownloadUrl,
	searchCurseForge,
	setCustomCurseForgeApiKey,
} from '@/helpers/curseforge'
import {
	add_project_from_url,
	type ContentFileProjectType,
	list as listInstances,
} from '@/helpers/instance'
import type { GameInstance } from '@/helpers/types'

const props = defineProps<{
	projectType: string
	gameVersions: string[]
	instance: GameInstance | null
}>()

const emit = defineEmits<{
	'update:projectType': [value: string]
	installed: [instanceId: string]
}>()

const { addNotification, handleError } = injectNotificationManager()

const CF_TABS = [
	{ id: 'mod', label: 'Mods' },
	{ id: 'modpack', label: 'Modpacks' },
	{ id: 'resourcepack', label: 'Resource Packs' },
	{ id: 'shader', label: 'Shaders' },
	{ id: 'datapack', label: 'Data Packs' },
] as const

const LOADERS = [
	{ value: '', label: 'All loaders' },
	{ value: 'fabric', label: 'Fabric' },
	{ value: 'forge', label: 'Forge' },
	{ value: 'neoforge', label: 'NeoForge' },
	{ value: 'quilt', label: 'Quilt' },
] as const

const PAGE_SIZE = 20

const activeTab = computed(() => {
	return CF_TABS.some((t) => t.id === props.projectType) ? props.projectType : 'mod'
})

const searchQuery = ref('')
const sortField = ref<number>(2)
const selectedGameVersion = ref<string>(props.instance?.game_version ?? '')
const selectedLoader = ref<string>(
	props.instance?.loader && props.instance.loader !== 'vanilla' ? props.instance.loader : '',
)
const page = ref(0)
const totalCount = ref(0)
const loading = ref(false)
const error = ref<string | null>(null)
const results = ref<NormalizedCfMod[]>([])

const showKeyEditor = ref(false)
const customKeyInput = ref(getCustomCurseForgeApiKey())

// Install modal state
const installModalMod = ref<NormalizedCfMod | null>(null)
const installFilesLoading = ref(false)
const installFilesError = ref<string | null>(null)
const installFiles = ref<CfFile[]>([])
const instances = ref<GameInstance[]>([])
const targetInstanceId = ref<string>(props.instance?.id ?? '')
const installingFileId = ref<number | null>(null)
const installedModIds = ref<Set<number>>(new Set())

const showLoaderFilter = computed(() => activeTab.value === 'mod' || activeTab.value === 'modpack')
const canDirectInstall = computed(() => activeTab.value !== 'modpack')

const totalPages = computed(() => {
	// CurseForge API caps index + pageSize at 10,000
	const capped = Math.min(totalCount.value, 10_000)
	return Math.max(1, Math.ceil(capped / PAGE_SIZE))
})

function mapProjectTypeToInstallType(pt: string): ContentFileProjectType | undefined {
	if (pt === 'mod') return 'mod'
	if (pt === 'resourcepack') return 'resourcepack'
	if (pt === 'shader') return 'shader'
	if (pt === 'datapack') return 'datapack'
	return undefined
}

let activeSearchId = 0

async function runSearch(resetPage = false) {
	if (resetPage) page.value = 0
	const searchId = ++activeSearchId
	loading.value = true
	error.value = null

	try {
		const classId = projectTypeToCfClassId(activeTab.value) ?? 6
		const res = await searchCurseForge({
			query: searchQuery.value,
			classId,
			gameVersion: selectedGameVersion.value || undefined,
			modLoaderType: showLoaderFilter.value ? loaderNameToCfType(selectedLoader.value) : undefined,
			sortField: sortField.value,
			sortOrder: sortField.value === 4 ? 'asc' : 'desc',
			pageSize: PAGE_SIZE,
			index: page.value * PAGE_SIZE,
		})
		if (searchId !== activeSearchId) return
		results.value = (res.data || []).map(normalizeCfMod)
		totalCount.value = res.pagination?.totalCount ?? results.value.length
	} catch (e: unknown) {
		if (searchId !== activeSearchId) return
		error.value = e instanceof Error ? e.message : String(e)
		results.value = []
		totalCount.value = 0
	} finally {
		if (searchId === activeSearchId) {
			loading.value = false
		}
	}
}

const debouncedSearch = useDebounceFn(() => {
	void runSearch(true)
}, 350)

watch(searchQuery, () => {
	debouncedSearch()
})

watch([activeTab, sortField, selectedGameVersion, selectedLoader], () => {
	void runSearch(true)
})

watch(
	() => props.instance,
	(inst) => {
		if (inst) {
			selectedGameVersion.value = inst.game_version ?? ''
			selectedLoader.value = inst.loader && inst.loader !== 'vanilla' ? inst.loader : ''
			targetInstanceId.value = inst.id
		}
	},
)

onMounted(() => {
	void runSearch(true)
})

function goToPage(nextPage: number) {
	if (nextPage < 0 || nextPage >= totalPages.value) return
	page.value = nextPage
	void runSearch(false)
}

function saveCustomKey() {
	setCustomCurseForgeApiKey(customKeyInput.value)
	showKeyEditor.value = false
	void runSearch(true)
}

function formatDownloads(n: number): string {
	if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
	if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
	return String(n)
}

function formatDate(iso: string): string {
	if (!iso) return ''
	const d = new Date(iso)
	if (Number.isNaN(d.getTime())) return ''
	return d.toLocaleDateString()
}

function releaseTypeLabel(type: number): { text: string; cls: string } {
	if (type === 1) return { text: 'Release', cls: 'bg-green/20 text-green' }
	if (type === 2) return { text: 'Beta', cls: 'bg-orange/20 text-orange' }
	return { text: 'Alpha', cls: 'bg-red/20 text-red' }
}

async function openInstallModal(mod: NormalizedCfMod) {
	installModalMod.value = mod
	installFiles.value = []
	installFilesError.value = null
	installFilesLoading.value = true

	try {
		if (!props.instance) {
			const allInstances = await listInstances().catch(() => [])
			instances.value = allInstances
			if (!targetInstanceId.value && allInstances.length > 0) {
				targetInstanceId.value = allInstances[0].id
			}
		} else {
			instances.value = [props.instance]
			targetInstanceId.value = props.instance.id
		}

		const activeInst =
			instances.value.find((i) => i.id === targetInstanceId.value) ?? props.instance
		const filterGameVersion = selectedGameVersion.value || activeInst?.game_version || undefined
		const filterLoader = showLoaderFilter.value
			? loaderNameToCfType(selectedLoader.value || activeInst?.loader)
			: undefined

		let filesRes = await getCurseForgeModFiles(mod.id, {
			gameVersion: filterGameVersion,
			modLoaderType: filterLoader,
			pageSize: 25,
		})
		if ((!filesRes.data || filesRes.data.length === 0) && (filterGameVersion || filterLoader)) {
			filesRes = await getCurseForgeModFiles(mod.id, { pageSize: 25 })
		}
		installFiles.value = filesRes.data || []
	} catch (e: unknown) {
		installFilesError.value = e instanceof Error ? e.message : String(e)
	} finally {
		installFilesLoading.value = false
	}
}

function closeInstallModal() {
	if (installingFileId.value !== null) return
	installModalMod.value = null
}

async function installFile(file: CfFile) {
	const mod = installModalMod.value
	if (!mod) return
	const instanceId = targetInstanceId.value
	if (!instanceId) {
		addNotification({
			title: 'No instance selected',
			text: 'Create or select a Minecraft instance before installing content.',
			type: 'warning',
		})
		return
	}

	installingFileId.value = file.id
	try {
		const downloadUrl = await resolveCfFileDownloadUrl(mod.id, file)
		const projectType = mapProjectTypeToInstallType(activeTab.value)
		await add_project_from_url(instanceId, downloadUrl, file.fileName, projectType)
		installedModIds.value = new Set([...installedModIds.value, mod.id])
		addNotification({
			title: 'Installed from CurseForge',
			text: `${mod.title} (${file.fileName}) was added to your instance.`,
			type: 'success',
		})
		emit('installed', instanceId)
		installModalMod.value = null
	} catch (e: unknown) {
		const message = e instanceof Error ? e.message : String(e)
		if (message.includes('403') || message.includes('404')) {
			addNotification({
				title: 'Direct download restricted',
				text: 'The author disabled third-party downloads for this file. Opening CurseForge in your browser instead.',
				type: 'warning',
			})
			void openUrl(`${mod.url}/files/${file.id}`)
		} else {
			handleError(e as Error)
		}
	} finally {
		installingFileId.value = null
	}
}

function openExternal(url: string) {
	void openUrl(url)
}
</script>

<template>
	<div class="flex flex-col gap-4">
		<!-- Project type tabs -->
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex flex-wrap items-center gap-1.5">
				<button
					v-for="tab in CF_TABS"
					:key="tab.id"
					type="button"
					class="px-3 py-1.5 rounded-lg text-sm font-medium border border-solid cursor-pointer transition-colors"
					:class="
						activeTab === tab.id
							? 'bg-brand text-[var(--color-accent-contrast)] border-brand'
							: 'bg-button-bg text-secondary border-surface-5 hover:text-contrast'
					"
					@click="emit('update:projectType', tab.id)"
				>
					{{ tab.label }}
				</button>
			</div>

			<button
				type="button"
				class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-button-bg text-secondary border border-solid border-surface-5 hover:text-contrast cursor-pointer"
				title="Configure custom CurseForge API key"
				@click="showKeyEditor = !showKeyEditor"
			>
				<KeyIcon class="w-3.5 h-3.5" />
				API Key
			</button>
		</div>

		<!-- Optional API key configuration -->
		<div
			v-if="showKeyEditor"
			class="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-bg-raised border border-solid border-surface-5"
		>
			<input
				v-model="customKeyInput"
				type="password"
				placeholder="Optional personal CurseForge Core API key ($2a$10$...)"
				class="flex-1 min-w-[240px] rounded-lg border border-solid border-surface-5 bg-bg px-3 py-1.5 text-sm text-contrast"
				@keyup.enter="saveCustomKey"
			/>
			<Button type="colored" color="brand" size="small" @click="saveCustomKey"> Save </Button>
			<Button
				type="outlined"
				size="small"
				@click="
					() => {
						customKeyInput = ''
						saveCustomKey()
					}
				"
			>
				Use default
			</Button>
		</div>

		<!-- Search & filter bar -->
		<div class="flex flex-wrap items-center gap-2">
			<div class="relative flex-1 min-w-[220px]">
				<SearchIcon
					class="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
				/>
				<input
					v-model="searchQuery"
					type="search"
					placeholder="Search CurseForge..."
					class="w-full rounded-xl border border-solid border-surface-5 bg-button-bg pl-9 pr-3 py-2 text-sm text-contrast outline-none focus:border-brand"
					@keyup.enter="runSearch(true)"
				/>
			</div>

			<select
				v-model="selectedGameVersion"
				aria-label="Minecraft version"
				class="rounded-xl border border-solid border-surface-5 bg-button-bg px-3 py-2 text-sm text-contrast cursor-pointer"
			>
				<option value="">All versions</option>
				<option v-for="ver in gameVersions" :key="ver" :value="ver">
					{{ ver }}
				</option>
			</select>

			<select
				v-if="showLoaderFilter"
				v-model="selectedLoader"
				aria-label="Mod loader"
				class="rounded-xl border border-solid border-surface-5 bg-button-bg px-3 py-2 text-sm text-contrast cursor-pointer"
			>
				<option v-for="loader in LOADERS" :key="loader.value" :value="loader.value">
					{{ loader.label }}
				</option>
			</select>

			<select
				v-model.number="sortField"
				aria-label="Sort by"
				class="rounded-xl border border-solid border-surface-5 bg-button-bg px-3 py-2 text-sm text-contrast cursor-pointer"
			>
				<option v-for="opt in CF_SORT_OPTIONS" :key="opt.value" :value="opt.value">
					Sort: {{ opt.label }}
				</option>
			</select>
		</div>

		<!-- Error state -->
		<div
			v-if="error"
			class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-red/10 border border-solid border-red/30 text-sm"
		>
			<span class="text-red">{{ error }}</span>
			<div class="flex items-center gap-2">
				<Button type="outlined" size="small" @click="showKeyEditor = true">
					<KeyIcon />
					Set API key
				</Button>
				<Button type="outlined" size="small" @click="runSearch(false)">
					<RefreshCwIcon />
					Retry
				</Button>
			</div>
		</div>

		<!-- Loading state -->
		<div v-if="loading" class="flex items-center justify-center gap-2 py-12 text-secondary">
			<SpinnerIcon class="w-5 h-5 animate-spin" />
			<span>Loading CurseForge...</span>
		</div>

		<!-- Results grid -->
		<div
			v-else-if="results.length > 0"
			class="grid gap-3"
			style="grid-template-columns: repeat(auto-fill, minmax(320px, 1fr))"
		>
			<div
				v-for="item in results"
				:key="'cf-' + item.id"
				class="flex flex-col justify-between gap-3 p-4 rounded-xl bg-button-bg border border-solid border-surface-5 hover:border-brand transition-colors"
			>
				<div class="flex gap-3 min-w-0">
					<img
						v-if="item.icon_url"
						:src="item.icon_url"
						alt=""
						class="w-14 h-14 rounded-xl object-cover shrink-0 bg-bg"
						loading="lazy"
					/>
					<div
						v-else
						class="w-14 h-14 rounded-xl shrink-0 bg-surface-5 flex items-center justify-center text-secondary font-bold text-lg"
					>
						CF
					</div>
					<div class="min-w-0 flex-1 flex flex-col gap-1">
						<div class="flex items-center gap-2 min-w-0">
							<span class="font-semibold text-contrast truncate">{{ item.title }}</span>
							<span
								class="shrink-0 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-orange/20 text-orange font-bold"
							>
								CurseForge
							</span>
						</div>
						<p class="m-0 text-xs text-secondary">
							by {{ item.author }} · {{ formatDownloads(item.downloads) }} downloads
							<span v-if="item.date_modified"> · {{ formatDate(item.date_modified) }}</span>
						</p>
						<p class="m-0 text-sm text-primary line-clamp-2">{{ item.description }}</p>
					</div>
				</div>

				<div class="flex items-center justify-between gap-2 pt-2 border-0 border-t border-solid border-surface-5">
					<div class="flex flex-wrap gap-1 min-w-0 overflow-hidden">
						<span
							v-for="cat in item.categories.slice(0, 3)"
							:key="cat"
							class="text-[11px] px-2 py-0.5 rounded-full bg-bg text-secondary truncate max-w-[110px]"
						>
							{{ cat }}
						</span>
					</div>
					<div class="flex items-center gap-1.5 shrink-0">
						<Button
							v-if="canDirectInstall"
							type="colored"
							color="brand"
							size="small"
							@click="openInstallModal(item)"
						>
							<CheckIcon v-if="installedModIds.has(item.id)" />
							<DownloadIcon v-else />
							{{ installedModIds.has(item.id) ? 'Installed' : 'Install' }}
						</Button>
						<Button
							v-else
							type="colored"
							color="brand"
							size="small"
							@click="openExternal(item.url)"
						>
							<ExternalIcon />
							View pack
						</Button>
						<Button
							type="outlined"
							size="small"
							title="Open on CurseForge"
							@click="openExternal(item.url)"
						>
							<ExternalIcon />
						</Button>
					</div>
				</div>
			</div>
		</div>

		<!-- Empty state -->
		<div v-else-if="!error" class="py-12 text-center text-secondary">
			No CurseForge results matched your search.
		</div>

		<!-- Pagination -->
		<div
			v-if="!loading && results.length > 0"
			class="flex items-center justify-between gap-3 pt-2"
		>
			<span class="text-xs text-secondary">
				Page {{ page + 1 }} of {{ totalPages }} ({{ totalCount.toLocaleString() }} total)
			</span>
			<div class="flex items-center gap-2">
				<Button type="outlined" size="small" :disabled="page <= 0" @click="goToPage(page - 1)">
					Previous
				</Button>
				<Button
					type="outlined"
					size="small"
					:disabled="page + 1 >= totalPages"
					@click="goToPage(page + 1)"
				>
					Next
				</Button>
			</div>
		</div>

		<!-- Install file modal -->
		<div
			v-if="installModalMod"
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
			@click.self="closeInstallModal"
		>
			<div
				class="w-full max-w-[560px] max-h-[80vh] flex flex-col rounded-2xl bg-bg-raised border border-solid border-surface-5 shadow-xl overflow-hidden"
			>
				<div
					class="flex items-center justify-between gap-3 px-5 py-4 border-0 border-b border-solid border-surface-5"
				>
					<div class="flex items-center gap-3 min-w-0">
						<img
							v-if="installModalMod.icon_url"
							:src="installModalMod.icon_url"
							alt=""
							class="w-10 h-10 rounded-lg object-cover shrink-0"
						/>
						<div class="min-w-0">
							<h3 class="m-0 text-base font-semibold text-contrast truncate">
								Install {{ installModalMod.title }}
							</h3>
							<p class="m-0 text-xs text-secondary">Select an instance and file version</p>
						</div>
					</div>
					<button
						type="button"
						class="p-1.5 rounded-lg border-0 bg-transparent text-secondary hover:text-contrast cursor-pointer"
						aria-label="Close"
						@click="closeInstallModal"
					>
						<XIcon class="w-5 h-5" />
					</button>
				</div>

				<div class="p-5 flex flex-col gap-4 overflow-y-auto">
					<!-- Target instance selector -->
					<div class="flex flex-col gap-1.5">
						<label class="text-xs font-semibold uppercase tracking-wide text-secondary">
							Target instance
						</label>
						<select
							v-if="instances.length > 0"
							v-model="targetInstanceId"
							class="w-full rounded-xl border border-solid border-surface-5 bg-button-bg px-3 py-2 text-sm text-contrast"
						>
							<option v-for="inst in instances" :key="inst.id" :value="inst.id">
								{{ inst.name }} ({{ inst.game_version }} · {{ inst.loader }})
							</option>
						</select>
						<p v-else class="m-0 text-sm text-red">
							No Minecraft instances found. Create an instance first, then install content into it.
						</p>
					</div>

					<!-- File list -->
					<div v-if="installFilesLoading" class="flex items-center justify-center gap-2 py-8 text-secondary">
						<SpinnerIcon class="w-4 h-4 animate-spin" />
						<span>Loading compatible files...</span>
					</div>
					<div v-else-if="installFilesError" class="text-sm text-red">
						{{ installFilesError }}
					</div>
					<div v-else-if="installFiles.length === 0" class="text-sm text-secondary py-4 text-center">
						No downloadable files found.
						<button
							type="button"
							class="ml-1 underline bg-transparent border-0 text-brand cursor-pointer"
							@click="openExternal(installModalMod.url)"
						>
							Open on CurseForge
						</button>
					</div>
					<div v-else class="flex flex-col gap-2">
						<div
							v-for="file in installFiles"
							:key="file.id"
							class="flex items-center justify-between gap-3 p-3 rounded-xl bg-button-bg border border-solid border-surface-5"
						>
							<div class="min-w-0 flex flex-col gap-1">
								<div class="flex items-center gap-2 min-w-0">
									<span class="text-sm font-medium text-contrast truncate">
										{{ file.displayName || file.fileName }}
									</span>
									<span
										class="shrink-0 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
										:class="releaseTypeLabel(file.releaseType).cls"
									>
										{{ releaseTypeLabel(file.releaseType).text }}
									</span>
								</div>
								<span class="text-xs text-secondary truncate">
									{{ (file.gameVersions || []).slice(0, 5).join(', ') }}
									<span v-if="file.fileDate"> · {{ formatDate(file.fileDate) }}</span>
								</span>
							</div>
							<Button
								type="colored"
								color="brand"
								size="small"
								:disabled="installingFileId !== null || !targetInstanceId"
								@click="installFile(file)"
							>
								<SpinnerIcon v-if="installingFileId === file.id" class="animate-spin" />
								<DownloadIcon v-else />
								{{ installingFileId === file.id ? 'Installing...' : 'Install' }}
							</Button>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>
