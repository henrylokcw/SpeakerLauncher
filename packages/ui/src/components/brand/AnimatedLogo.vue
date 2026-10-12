<script setup>
defineProps({
	class: { type: String, default: '' },
})
</script>

<template>
	<svg
		:class="$props.class"
		viewBox="0 0 40 40"
		xmlns="http://www.w3.org/2000/svg"
		aria-label="SpeakerLauncher"
	>
		<!-- Simple speaker-inspired mark without Modrinth branding -->
		<circle cx="20" cy="20" r="18" fill="currentColor" opacity="0.15" />
		<path
			d="M14 16v8h4l6 5V11l-6 5h-4z"
			fill="currentColor"
		/>
		<path
			d="M28 15a6 6 0 010 10"
			stroke="currentColor"
			stroke-width="2"
			fill="none"
			stroke-linecap="round"
		/>
	</svg>
</template>
