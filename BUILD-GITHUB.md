# Building & Releasing SpeakerLauncher on GitHub Actions

SpeakerLauncher automatically builds **Windows (x64)**, **macOS (Universal: Apple Silicon + Intel)**, and **Linux (x64: AppImage, `.deb`, `.rpm`)** and publishes a GitHub Release on every update pushed to `main` (or when pushing a `vX.Y.Z` tag, or triggering the workflow manually).

## How releases & auto-updates work

1. Pushing to `main` triggers [.github/workflows/release.yml](./.github/workflows/release.yml).
2. The `prepare` job computes the next SemVer version (starting from `VERSION` or auto-incrementing the patch version above the latest GitHub Release).
3. Three parallel jobs build and sign the Tauri updater artifacts for Windows, macOS, and Linux.
4. The `release` job generates `latest.json` and publishes a GitHub Release containing all platform installers plus the signed updater bundles.
5. Installed SpeakerLauncher clients automatically check `https://github.com/henrylokcw/SpeakerLauncher/releases/latest/download/latest.json` and display the **Update** / **Reload to update** button in the top title bar whenever a new version is released.

## Required Secrets

Under **Settings → Secrets and variables → Actions**:

- `VITE_CURSEFORGE_API_KEY`: CurseForge Core API key for Discover → CurseForge search and installs.
- `TAURI_SIGNING_PRIVATE_KEY`: Minisign private key matching the `pubkey` in `apps/app/tauri-release.conf.json`.

## Manual build / custom version

1. Open the **Actions** tab → **Build & Release SpeakerLauncher**.
2. Click **Run workflow**.
3. Optionally enter a custom SemVer version (e.g. `1.2.0`), or leave it blank to auto-increment.
