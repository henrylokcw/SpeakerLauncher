<script setup>
// SpeakerLauncher text brand (replaces Modrinth TextLogo)
defineProps({
	class: { type: String, default: '' },
})
</script>

<template>
	<span class="speaker-logo font-bold tracking-tight" :class="$props.class">SpeakerLauncher</span>
</template>

<style scoped>
.speaker-logo {
	font-size: inherit;
	line-height: 1;
	color: inherit;
}
</style>
