<script setup lang="ts">
import {
	AppearanceSettingsLayout,
	injectAuth,
	injectNotificationManager,
	injectUserPreferences,
	provideAppearanceSettings,
} from '@modrinth/ui'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { platform } from '@tauri-apps/plugin-os'
import { watchDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'

import { useAppSettings } from '@/composables/use-app-settings.ts'
import { type AccentPresetId, type ColorTheme, type DarkTheme, isDarkTheme, useTheme } from '@/composables/use-theme.ts'
import { type AppSettings, appSettingsKeys, get, set } from '@/helpers/settings.ts'

const theme = useTheme()
const appSettings = useAppSettings()
const auth = injectAuth()
const { handleError } = injectNotificationManager()
const { updatePreferences } = injectUserPreferences()
const queryClient = useQueryClient()
const os = platform()

type AppearanceSettingKey =
	| 'theme'
	| 'sync_theme_across_devices'
	| 'advanced_rendering'
	| 'app_zoom'
	| 'native_decorations'

type AppearanceSettings = Pick<AppSettings, AppearanceSettingKey>

function readAppearanceSettings(): AppearanceSettings {
	return {
		theme: theme.preferred,
		sync_theme_across_devices: theme.syncAcrossDevices,
		advanced_rendering: theme.advancedRendering,
		app_zoom: appSettings.appZoom,
		native_decorations: appSettings.nativeDecorations,
	}
}

function applyAppearanceSettings(value: AppearanceSettings, preferredDark?: DarkTheme): void {
	if (preferredDark) {
		theme.preferredDark = preferredDark
	} else if (isDarkTheme(value.theme)) {
		theme.preferredDark = value.theme
	}
	theme.preferred = value.theme
	theme.syncAcrossDevices = value.sync_theme_across_devices
	theme.advancedRendering = value.advanced_rendering
	appSettings.appZoom = value.app_zoom
	appSettings.nativeDecorations = value.native_decorations
}

const settingsMutation = useMutation({
	mutationKey: appSettingsKeys.update,
	scope: { id: 'app-settings' },
	networkMode: 'always',
	mutationFn: async (patch: Partial<AppearanceSettings>) => {
		await set({ ...(await get()), ...patch })
	},
	onMutate: async (patch) => {
		const previousAppearance = readAppearanceSettings()
		const previousPreferredDark = theme.preferredDark
		applyAppearanceSettings({ ...previousAppearance, ...patch })

		await queryClient.cancelQueries({ queryKey: appSettingsKeys.all })
		const previousSettings = queryClient.getQueryData<AppSettings>(appSettingsKeys.all)
		if (previousSettings) {
			queryClient.setQueryData(appSettingsKeys.all, { ...previousSettings, ...patch })
		}

		return { previousAppearance, previousPreferredDark, previousSettings }
	},
	onError: (error, _patch, context) => {
		if (context) {
			applyAppearanceSettings(context.previousAppearance, context.previousPreferredDark)
			if (context.previousSettings) {
				queryClient.setQueryData(appSettingsKeys.all, context.previousSettings)
			}
		}
		handleError(error)
	},
	onSettled: async () => {
		if (queryClient.isMutating({ mutationKey: appSettingsKeys.update }) === 1) {
			await queryClient.invalidateQueries({ queryKey: appSettingsKeys.all })
		}
	},
})

const zoom = ref(appSettings.appZoom)
watchDebounced(zoom, (value) => settingsMutation.mutate({ app_zoom: value }), { debounce: 1000 })

const themeOptions = computed(() =>
	theme.options.filter(
		(option) => option !== 'retro' || appSettings.devMode || theme.preferred === 'retro',
	),
)

const preferredDarkTheme = computed(() => theme.preferredDark)

function setTheme(value: ColorTheme): Promise<void> {
	return settingsMutation.mutateAsync({ theme: value })
}

function setSyncAcrossDevices(enabled: boolean): Promise<void> {
	return settingsMutation.mutateAsync({ sync_theme_across_devices: enabled })
}

function setAdvancedRendering(enabled: boolean): Promise<void> {
	return settingsMutation.mutateAsync({ advanced_rendering: enabled })
}

function setNativeDecorations(enabled: boolean): Promise<void> {
	return settingsMutation.mutateAsync({ native_decorations: enabled })
}

provideAppearanceSettings({
	theme: {
		current: computed(() => theme.preferred),
		options: themeOptions,
		system: computed(() => (theme.native === 'light' ? 'light' : preferredDarkTheme.value)),
		preferredDark: preferredDarkTheme,
		set: setTheme,
		syncAcrossDevices: {
			value: computed(() => theme.syncAcrossDevices),
			set: setSyncAcrossDevices,
		},
		syncDisabled: computed(() => true),
	},
	zoom: {
		value: zoom,
		set: (value) => {
			zoom.value = value
		},
		enabled: computed(() => appSettings.getFeatureFlag('app_zoom')),
	},
	advancedRendering: {
		value: computed(() => theme.advancedRendering),
		set: setAdvancedRendering,
	},
	nativeDecorations:
		os !== 'macos'
			? {
					value: computed(() => appSettings.nativeDecorations),
					set: setNativeDecorations,
				}
			: undefined,
	updatePreferences,
})

function selectAccent(id: AccentPresetId) {
	theme.setAccentPreset(id)
}

function onCustomAccentInput(e: Event) {
	const hex = (e.target as HTMLInputElement).value
	theme.setCustomAccent(hex)
}
</script>

<template>
	<div class="flex flex-col gap-6">
		<section class="bg-bg-raised border border-solid border-surface-5 rounded-xl p-4 flex flex-col gap-3">
			<div class="flex flex-col gap-1">
				<h3 class="m-0 text-lg font-semibold text-contrast">Accent color</h3>
				<p class="m-0 text-sm text-secondary">
					Choose the primary color used for buttons, highlights, and selected states.
					Default is silver in dark mode and grey in light mode.
				</p>
			</div>
			<div class="flex flex-wrap gap-2 items-center">
				<button
					v-for="preset in theme.accentPresets"
					:key="preset.id"
					type="button"
					class="accent-swatch relative flex items-center justify-center w-9 h-9 rounded-full border-2 border-solid cursor-pointer transition-transform hover:scale-110"
					:class="
						theme.accentPreset === preset.id
							? 'border-contrast scale-110'
							: 'border-transparent'
					"
					:style="{
						background:
							preset.id === 'custom'
								? theme.customAccent
								: isDarkTheme(theme.active)
									? preset.dark
									: preset.light,
					}"
					:title="preset.label"
					@click="selectAccent(preset.id)"
				>
					<span
						v-if="theme.accentPreset === preset.id"
						class="w-2.5 h-2.5 rounded-full bg-bg"
					/>
				</button>
				<label
					v-if="theme.accentPreset === 'custom'"
					class="flex items-center gap-2 text-sm ml-2"
				>
					<span class="text-secondary">Custom</span>
					<input
						type="color"
						:value="theme.customAccent"
						class="w-9 h-9 p-0 border-0 bg-transparent cursor-pointer"
						@input="onCustomAccentInput"
					/>
				</label>
			</div>
		</section>

		<AppearanceSettingsLayout />
	</div>
</template>

<style scoped>
.accent-swatch {
	box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.25);
}
</style>
