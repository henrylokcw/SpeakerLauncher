<script setup lang="ts">
import {
	AppearanceSettingsLayout,
	injectAuth,
	injectUserPreferences,
	provideAppearanceSettings,
	useSavable,
} from '@modrinth/ui'
import { platform } from '@tauri-apps/plugin-os'
import { computed, inject, onBeforeUnmount, onMounted, watch } from 'vue'

import { useAppSettings } from '@/composables/use-app-settings.ts'
import {
	type AccentPresetId,
	type ColorTheme,
	isDarkTheme,
	useTheme,
} from '@/composables/use-theme.ts'
import { type AppSettings, get, set } from '@/helpers/settings.ts'
import { appSettingsModalContextKey } from '@/providers/app-settings-modal'

const theme = useTheme()
const appSettings = useAppSettings()
const auth = injectAuth()
const { updatePreferences } = injectUserPreferences()
const settingsModal = inject(appSettingsModalContextKey, null)
const os = platform()

type AppearanceSettingsState = {
	theme: ColorTheme
	syncAcrossDevices: boolean
	advancedRendering: boolean
	nativeDecorations: boolean
	accentPreset: AccentPresetId
	customAccent: string
}

function getAppearanceSettingsState(): AppearanceSettingsState {
	return {
		theme: theme.preferred,
		syncAcrossDevices: theme.syncAcrossDevices,
		advancedRendering: theme.advancedRendering,
		nativeDecorations: appSettings.nativeDecorations,
		accentPreset: theme.accentPreset,
		customAccent: theme.customAccent,
	}
}

const { saved, current, changes, saving, hasChanges, reset, save } = useSavable(
	getAppearanceSettingsState,
	async (appearanceChanges) => {
		const value = current.value
		if (
			value.syncAcrossDevices &&
			auth.user.value &&
			(appearanceChanges.theme !== undefined || appearanceChanges.syncAcrossDevices !== undefined)
		) {
			await updatePreferences({
				appearance: value.theme === 'system' ? { auto: true } : { auto: false, theme: value.theme },
			})
		}

		const nextSettings: AppSettings = {
			...(await get()),
			theme: value.theme,
			sync_theme_across_devices: value.syncAcrossDevices,
			advanced_rendering: value.advancedRendering,
			native_decorations: value.nativeDecorations,
		}

		await set(nextSettings)
		if (isDarkTheme(value.theme)) {
			theme.preferredDark = value.theme
		}
		theme.preferred = value.theme
		theme.syncAcrossDevices = value.syncAcrossDevices
		theme.advancedRendering = value.advancedRendering
		appSettings.nativeDecorations = value.nativeDecorations
		theme.setAccentPreset(value.accentPreset)
		if (value.accentPreset === 'custom') {
			theme.setCustomAccent(value.customAccent)
		}
	},
)

const themeOptions = computed(() =>
	theme.options.filter(
		(option) => option !== 'retro' || appSettings.devMode || current.value.theme === 'retro',
	),
)

const preferredDarkTheme = computed(() =>
	isDarkTheme(current.value.theme) ? current.value.theme : theme.preferredDark,
)

function setTheme(value: ColorTheme): void {
	current.value.theme = value
}

function setSyncAcrossDevices(enabled: boolean): void {
	current.value.syncAcrossDevices = enabled
}

function setAdvancedRendering(enabled: boolean): void {
	current.value.advancedRendering = enabled
}

function setNativeDecorations(enabled: boolean): void {
	current.value.nativeDecorations = enabled
}

function selectAccent(id: AccentPresetId) {
	current.value.accentPreset = id
	theme.setAccentPreset(id)
}

function onCustomAccentInput(e: Event) {
	const hex = (e.target as HTMLInputElement).value
	current.value.customAccent = hex
	current.value.accentPreset = 'custom'
	theme.setCustomAccent(hex)
}

watch(
	[() => current.value.theme, () => saved.value.theme],
	([selectedTheme, savedTheme]) => {
		theme.preview = selectedTheme === savedTheme ? null : selectedTheme
	},
	{ immediate: true },
)

async function saveAppearanceSettings(): Promise<void> {
	try {
		await save()
	} catch {
		return
	}
}

onMounted(() => {
	settingsModal?.registerUnsavedChangesController({
		hasChanges: () => hasChanges.value,
		getOriginal: () => saved.value,
		getModified: () => changes.value,
		isSaving: () => saving.value,
		reset,
		save: saveAppearanceSettings,
	})
})

onBeforeUnmount(() => {
	theme.preview = null
	settingsModal?.registerUnsavedChangesController(null)
})

provideAppearanceSettings({
	deferPersistence: true,
	theme: {
		current: computed(() => current.value.theme),
		options: themeOptions,
		system: computed(() => (theme.native === 'light' ? 'light' : preferredDarkTheme.value)),
		preferredDark: preferredDarkTheme,
		set: setTheme,
		syncAcrossDevices: {
			value: computed(() => current.value.syncAcrossDevices),
			set: setSyncAcrossDevices,
		},
		syncDisabled: computed(() => true), // SpeakerLauncher account sync disabled
	},
	advancedRendering: {
		value: computed(() => current.value.advancedRendering),
		set: setAdvancedRendering,
	},
	nativeDecorations:
		os !== 'macos'
			? {
					value: computed(() => current.value.nativeDecorations),
					set: setNativeDecorations,
				}
			: undefined,
	updatePreferences,
})
</script>

<template>
	<div class="flex flex-col gap-6">
		<!-- Accent color picker (SpeakerLauncher) — matches SpeakerLauncher settings card style -->
		<section class="bg-bg-raised border border-solid border-surface-5 rounded-xl p-4 flex flex-col gap-3">
			<div class="flex flex-col gap-1">
				<h3 class="m-0 text-lg font-semibold">Accent color</h3>
				<p class="m-0 text-sm text-secondary">
					Choose the primary color used for buttons, highlights, and selected states.
					Default is white in dark mode and grey in light mode.
				</p>
			</div>
			<div class="flex flex-wrap gap-2 items-center">
				<button
					v-for="preset in theme.accentPresets"
					:key="preset.id"
					type="button"
					class="accent-swatch relative flex items-center justify-center w-9 h-9 rounded-full border-2 border-solid transition-transform hover:scale-110"
					:class="
						current.accentPreset === preset.id
							? 'border-contrast scale-110'
							: 'border-transparent'
					"
					:style="{
						background:
							preset.id === 'custom'
								? current.customAccent
								: isDarkTheme(current.theme) || (current.theme === 'system' && theme.native === 'dark')
									? preset.dark
									: preset.light,
					}"
					:title="preset.label"
					@click="selectAccent(preset.id)"
				>
					<span
						v-if="current.accentPreset === preset.id"
						class="w-2.5 h-2.5 rounded-full bg-bg"
					/>
				</button>
				<label
					v-if="current.accentPreset === 'custom'"
					class="flex items-center gap-2 text-sm ml-2"
				>
					<span class="text-secondary">Custom</span>
					<input
						type="color"
						:value="current.customAccent"
						class="w-9 h-9 p-0 border-0 bg-transparent cursor-pointer"
						@input="onCustomAccentInput"
					/>
				</label>
			</div>
		</section>

		<!-- Original SpeakerLauncher appearance layout (theme mode, rendering, decorations) -->
		<AppearanceSettingsLayout />
	</div>
</template>

<style scoped>
.accent-swatch {
	box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.25);
}
</style>
