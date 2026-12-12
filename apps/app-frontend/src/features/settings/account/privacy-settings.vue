<script setup lang="ts">
import { defineMessages, injectNotificationManager, Toggle, useVIntl } from '@modrinth/ui'
import { onMounted, ref, watch } from 'vue'

import { get, set } from '@/helpers/settings.ts'

const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const settings = ref(await get())

// SpeakerLauncher: always disable telemetry / analytics
settings.value.telemetry = false

const messages = defineMessages({
	discordRichPresenceTitle: {
		id: 'app.settings.privacy.discord-rich-presence.title',
		defaultMessage: 'Discord Rich Presence',
	},
	discordRichPresenceDescription: {
		id: 'app.settings.privacy.discord-rich-presence.description',
		defaultMessage:
			'Show SpeakerLauncher as your current activity on Discord. This does not affect Rich Presence added to instances by mods. Requires an app restart.',
	},
})

onMounted(async () => {
	try {
		if (settings.value.telemetry !== false) {
			settings.value.telemetry = false
			await set(settings.value)
		}
	} catch (error) {
		handleError(error as Error)
	}
})

watch(
	settings,
	async () => {
		try {
			settings.value.telemetry = false
			await set(settings.value)
		} catch (error) {
			handleError(error as Error)
		}
	},
	{ deep: true },
)
</script>

<template>
	<div class="flex items-center justify-between gap-4">
		<div>
			<h2 class="m-0 text-lg font-semibold text-contrast">
				{{ formatMessage(messages.discordRichPresenceTitle) }}
			</h2>
			<p class="m-0 mt-1">
				{{ formatMessage(messages.discordRichPresenceDescription) }}
			</p>
		</div>
		<Toggle id="disable-discord-rpc" v-model="settings.discord_rpc" />
	</div>
</template>
