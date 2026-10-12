# SpeakerLauncher

Custom Minecraft launcher based on Modrinth App.

## Build the Windows .exe (no install on your PC)

1. Create a **new empty repository** on your GitHub account.
2. Upload **everything in this folder** into that repo (drag-and-drop on github.com is fine).
3. Open the **Actions** tab → enable workflows if asked.
4. Select **Build SpeakerLauncher Windows** → **Run workflow**.
5. When it finishes, download the **SpeakerLauncher-Windows** artifact and run the setup `.exe`.

The workflow automatically:
- Clones the official [modrinth/code](https://github.com/modrinth/code) source
- Overlays these SpeakerLauncher changes
- Builds a Windows installer on GitHub’s servers

## Coexistence with Modrinth App

Safe to install both. Data folders are separate:

- Modrinth App: `%APPDATA%\ModrinthApp`
- SpeakerLauncher: `%APPDATA%\com.speakerlauncher.SpeakerLauncher`

## Notes

- First build often takes 30–60 minutes.
- The build is **unsigned** — Windows SmartScreen may warn; use “More info” → “Run anyway”.
- Keep this repo **public** if you want free GitHub Actions minutes more easily.
