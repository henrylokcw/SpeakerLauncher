<script setup lang="ts">
import type { ContentSource } from '@/helpers/curseforge'

const source = defineModel<ContentSource>({ default: 'modrinth' })
</script>

<template>
	<div
		class="inline-flex items-center gap-1 p-1 rounded-xl bg-button-bg border border-solid border-surface-5"
		role="tablist"
		aria-label="Content source"
	>
		<button
			type="button"
			role="tab"
			class="px-3 py-1.5 rounded-lg text-sm font-medium border-0 cursor-pointer transition-colors"
			:class="
				source === 'modrinth'
					? 'bg-brand text-[var(--color-accent-contrast)]'
					: 'bg-transparent text-secondary hover:text-contrast'
			"
			:aria-selected="source === 'modrinth'"
			@click="source = 'modrinth'"
		>
			Modrinth
		</button>
		<button
			type="button"
			role="tab"
			class="px-3 py-1.5 rounded-lg text-sm font-medium border-0 cursor-pointer transition-colors"
			:class="
				source === 'curseforge'
					? 'bg-brand text-[var(--color-accent-contrast)]'
					: 'bg-transparent text-secondary hover:text-contrast'
			"
			:aria-selected="source === 'curseforge'"
			@click="source = 'curseforge'"
		>
			CurseForge
		</button>
	</div>
</template>
