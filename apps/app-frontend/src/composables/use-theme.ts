import { prepareThemeColorTransition } from '@modrinth/ui'
import { computed, reactive, ref, watch } from 'vue'

export const THEME_OPTIONS = ['dark', 'light', 'oled', 'retro', 'system'] as const
export const DARK_THEMES = ['dark', 'oled', 'retro'] as const

/** Built-in accent presets (SpeakerLauncher) */
export const ACCENT_PRESETS = [
	{ id: 'default', label: 'Default', dark: '#c8cdd8', light: '#4a4d55' },
	{ id: 'green', label: 'Green', dark: '#1bd96a', light: '#00af5c' },
	{ id: 'blue', label: 'Blue', dark: '#5196df', light: '#1f68c0' },
	{ id: 'purple', label: 'Purple', dark: '#ba7eff', light: '#8e32f3' },
	{ id: 'orange', label: 'Orange', dark: '#e7a038', light: '#c66019' },
	{ id: 'red', label: 'Red', dark: '#f67687', light: '#cb2245' },
	{ id: 'custom', label: 'Custom', dark: '#ffffff', light: '#595b61' },
] as const

export type ColorTheme = (typeof THEME_OPTIONS)[number]
export type DarkTheme = (typeof DARK_THEMES)[number]
export type AccentPresetId = (typeof ACCENT_PRESETS)[number]['id']
type Theme = Exclude<ColorTheme, 'system'>
type NativeTheme = 'light' | 'dark'

const PREFERRED_THEME_KEY = 'speakerlauncher-theme'
const PREFERRED_DARK_THEME_KEY = 'speakerlauncher-preferred-dark-theme'
const ACCENT_PRESET_KEY = 'speakerlauncher-accent-preset'
const ACCENT_CUSTOM_KEY = 'speakerlauncher-accent-custom'

export function isDarkTheme(theme: string): theme is DarkTheme {
	return (DARK_THEMES as readonly string[]).includes(theme)
}

function loadPreferredTheme(): ColorTheme {
	try {
		const stored = window.localStorage.getItem(PREFERRED_THEME_KEY)
		if (stored && (THEME_OPTIONS as readonly string[]).includes(stored)) {
			return stored as ColorTheme
		}
		// migrate from old key
		const legacy = window.localStorage.getItem('modrinth-theme')
		if (legacy && (THEME_OPTIONS as readonly string[]).includes(legacy)) {
			return legacy as ColorTheme
		}
	} catch {
		// storage blocked or full
	}

	for (const option of THEME_OPTIONS) {
		if (option !== 'system' && document.documentElement.classList.contains(`${option}-mode`)) {
			return option
		}
	}

	return 'dark'
}

function loadPreferredDarkTheme(): DarkTheme {
	try {
		const stored = window.localStorage.getItem(PREFERRED_DARK_THEME_KEY)
		if (stored && isDarkTheme(stored)) {
			return stored
		}
		const legacy = window.localStorage.getItem('modrinth-preferred-dark-theme')
		if (legacy && isDarkTheme(legacy)) {
			return legacy
		}
	} catch {
		// storage blocked or full
	}

	return 'dark'
}

function loadAccentPreset(): AccentPresetId {
	try {
		const stored = window.localStorage.getItem(ACCENT_PRESET_KEY)
		if (stored && ACCENT_PRESETS.some((p) => p.id === stored)) {
			return stored as AccentPresetId
		}
	} catch {}
	return 'default'
}

function loadCustomAccent(): string {
	try {
		return window.localStorage.getItem(ACCENT_CUSTOM_KEY) || '#7c8aff'
	} catch {
		return '#7c8aff'
	}
}

const preferred = ref<ColorTheme>(loadPreferredTheme())
const preview = ref<ColorTheme | null>(null)
const preferredDark = ref<DarkTheme>(loadPreferredDarkTheme())
const advancedRendering = ref(true)
const syncAcrossDevices = ref(false)
const accentPreset = ref<AccentPresetId>(loadAccentPreset())
const customAccent = ref<string>(loadCustomAccent())
const nativeThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
const native = ref<NativeTheme>(nativeThemeQuery.matches ? 'dark' : 'light')
const active = computed<Theme>(() => {
	const selectedTheme = preview.value ?? preferred.value
	if (selectedTheme !== 'system') {
		return selectedTheme
	}

	return native.value === 'light' ? 'light' : preferredDark.value
})

const resolvedAccent = computed(() => {
	const preset = ACCENT_PRESETS.find((p) => p.id === accentPreset.value) ?? ACCENT_PRESETS[0]
	if (preset.id === 'custom') {
		return customAccent.value
	}
	const dark = isDarkTheme(active.value)
	return dark ? preset.dark : preset.light
})

nativeThemeQuery.addEventListener('change', (event) => {
	native.value = event.matches ? 'dark' : 'light'
})

watch([preferred, preview], ([selectedPreferred, selectedPreview]) => {
	const selectedTheme = selectedPreview ?? selectedPreferred
	if (isDarkTheme(selectedTheme)) {
		preferredDark.value = selectedTheme
	}
})

watch(
	preferred,
	(theme) => {
		try {
			window.localStorage.setItem(PREFERRED_THEME_KEY, theme)
		} catch {}
	},
	{ immediate: true },
)

watch(preferredDark, (theme) => {
	try {
		window.localStorage.setItem(PREFERRED_DARK_THEME_KEY, theme)
	} catch {}
})

watch(accentPreset, (v) => {
	try {
		window.localStorage.setItem(ACCENT_PRESET_KEY, v)
	} catch {}
})

watch(customAccent, (v) => {
	try {
		window.localStorage.setItem(ACCENT_CUSTOM_KEY, v)
	} catch {}
})

function contrastFor(hex: string): string {
	const h = hex.replace('#', '')
	const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
	const n = parseInt(full, 16)
	if (Number.isNaN(n)) return '#000000'
	const r = (n >> 16) & 255
	const g = (n >> 8) & 255
	const b = n & 255
	// relative luminance
	const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
	return lum > 0.55 ? '#000000' : '#ffffff'
}

function applyAccentColor(hex: string) {
	const html = document.documentElement
	const contrast = contrastFor(hex)
	html.style.setProperty('--speaker-accent', hex)
	html.style.setProperty('--color-brand', hex)
	html.style.setProperty('--color-brand-highlight', hex)
	html.style.setProperty('--color-accent-contrast', contrast)
	html.style.setProperty('--color-button-text-selected', contrast)
	html.style.setProperty('--color-button-bg-selected', hex)
	html.style.setProperty('--color-chip-bg-selected', hex)
	html.style.setProperty('--color-chip-text-selected', contrast)
	html.style.setProperty('--color-toggle-bg-selected', hex)
	html.style.setProperty('--color-toggle-text-selected', contrast)
	// Sidebar selected nav: force readable label on accent bg
	html.style.setProperty('--color-text-selected', contrast)
	html.classList.add('speaker-accent-custom')
}

watch(
	[active, resolvedAccent],
	([theme, accent], previous) => {
		if (previous && previous[0] !== theme) {
			prepareThemeColorTransition()
		}

		const html = document.documentElement
		for (const option of THEME_OPTIONS) {
			html.classList.remove(`${option}-mode`)
		}
		html.classList.add(`${theme}-mode`)
		applyAccentColor(accent)
	},
	{ immediate: true },
)

function applyAccountAppearance(appearance: { auto: boolean; theme: string }): void {
	if (isDarkTheme(appearance.theme)) {
		preferredDark.value = appearance.theme
	}

	if (appearance.auto) {
		preferred.value = 'system'
		return
	}

	if ((THEME_OPTIONS as readonly string[]).includes(appearance.theme)) {
		preferred.value = appearance.theme as ColorTheme
	}
}

function setAccentPreset(id: AccentPresetId) {
	accentPreset.value = id
}

function setCustomAccent(hex: string) {
	customAccent.value = hex
	accentPreset.value = 'custom'
}

const theme = reactive({
	preferred,
	preview,
	preferredDark,
	active,
	native,
	syncAcrossDevices,
	advancedRendering,
	options: THEME_OPTIONS,
	accentPreset,
	customAccent,
	resolvedAccent,
	accentPresets: ACCENT_PRESETS,
	setAccentPreset,
	setCustomAccent,
	applyAccountAppearance,
})

export function useTheme() {
	return theme
}
