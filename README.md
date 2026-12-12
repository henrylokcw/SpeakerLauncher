# SpeakerLauncher

SpeakerLauncher is a customized Minecraft launcher built on Modrinth App with:

- **Windows, macOS (Universal), and Linux (AppImage, `.deb`, `.rpm`)** builds via GitHub Actions
- **Automatic GitHub Releases on every update** with signed in-app auto-updating (same title-bar **Update** / **Reload to update** button as Modrinth App, plus manual **Check for updates** in Settings)
- **CurseForge & Modrinth Discover** — browse, filter, and install CurseForge mods, resource packs, shaders, and data packs directly into your instances
- **Offline & Microsoft accounts** — supports both standard Microsoft accounts and username-only offline accounts
- **Clean, ad-free, telemetry-free UI** with custom accent color presets and full isolation alongside Modrinth App (see [COEXISTENCE.md](./COEXISTENCE.md))

## Automatic Releases & In-App Updates

Every push to `main` (or pushing a `vX.Y.Z` tag, or triggering **Build & Release SpeakerLauncher** manually in Actions):

1. Computes the next SemVer version (`v1.0.0`, `v1.0.1`, …)
2. Builds Windows x64, macOS Universal (Apple Silicon + Intel), and Linux x64 installers and signed updater bundles
3. Publishes a GitHub Release containing all platform downloads and `latest.json`
4. Installed copies of SpeakerLauncher automatically detect new releases and show the **Update** / **Reload to update** button in the top title bar

## Required GitHub Repository Secrets

Under **Settings → Secrets and variables → Actions**:

- `VITE_CURSEFORGE_API_KEY` — CurseForge Core API key (free at https://console.curseforge.com/)
- `TAURI_SIGNING_PRIVATE_KEY` — Tauri updater minisign private key (paired with the public key in `apps/app/tauri-release.conf.json`)
