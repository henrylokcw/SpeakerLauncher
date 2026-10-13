# Build SpeakerLauncher for Windows

This environment cannot ship a prebuilt `.exe` (Tauri must be compiled on/for Windows with WebView2). Build on a Windows machine:

## Prerequisites
1. [Node.js 20+](https://nodejs.org/) and [pnpm](https://pnpm.io/)
2. [Rust](https://rustup.rs/) (stable)
3. [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with “Desktop development with C++”
4. [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (usually already on Windows 10/11)
5. Tauri prerequisites: https://v2.tauri.app/start/prerequisites/

## Steps

```powershell
git clone https://github.com/modrinth/code.git
cd code

# Apply SpeakerLauncher-patch (copy files over matching paths)
# ...

pnpm install
copy packages\app-lib\.env.prod packages\app-lib\.env

# Optional CurseForge key
# setx VITE_CURSEFORGE_API_KEY "your_key"

pnpm app:build
```

Output installers are typically under:

```
apps/app/target/release/bundle/nsis/SpeakerLauncher_*_x64-setup.exe
```

or

```
apps/app/src-tauri/target/release/bundle/...
```

(Exact path depends on monorepo turbo/tauri config; search for `*-setup.exe` after the build.)

## Dev run (no installer)

```powershell
pnpm app:dev
```

## Verify isolation after install

1. Install Modrinth App and SpeakerLauncher.
2. Check that both folders exist:
   - `%APPDATA%\ModrinthApp`
   - `%APPDATA%\com.speakerlauncher.SpeakerLauncher`
3. Create an instance in each — they should not appear in the other app.
