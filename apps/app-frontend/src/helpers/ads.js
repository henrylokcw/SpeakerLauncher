// Ads system disabled in SpeakerLauncher — all functions are safe no-ops

export async function init_ads_window(_overrideShown = false) {
	return
}

export async function take_ads_window_hold() {
	return
}

export async function release_ads_window_hold() {
	return
}

export async function hide_ads_window(_reset) {
	return
}

export async function should_show_ads_consent_popup() {
	return false
}

export async function perform_ads_consent_action(_action) {
	return
}

export async function open_ads_consent_preferences() {
	return
}

export async function record_ads_click() {
	return
}

export async function open_ads_link(_path, _origin) {
	return
}

export async function get_ads_debug_state() {
	return null
}
