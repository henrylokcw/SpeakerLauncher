# Running SpeakerLauncher alongside Modrinth App

**Yes — both can be installed at the same time.** They do not share data folders or install names when this patch is applied.

## How isolation works

| Resource | Modrinth App | SpeakerLauncher |
|----------|--------------|-----------------|
| Windows install folder | typically `...\Modrinth App\` | `...\SpeakerLauncher\` |
| App identifier | `ModrinthApp` | `com.speakerlauncher.SpeakerLauncher` |
| Data / DB folder (Windows) | `%APPDATA%\ModrinthApp\` | `%APPDATA%\com.speakerlauncher.SpeakerLauncher\` |
| Data folder (Linux) | `~/.local/share/ModrinthApp/` | `~/.local/share/com.speakerlauncher.SpeakerLauncher/` |
| Data folder (macOS) | `~/Library/Application Support/ModrinthApp/` | `~/Library/Application Support/com.speakerlauncher.SpeakerLauncher/` |
| Deep link scheme | `modrinth://` | `speakerlauncher://` |
| Theme localStorage keys | `modrinth-theme` | `speakerlauncher-theme` |
| Executable name | `Modrinth App.exe` | `SpeakerLauncher.exe` |

Instances, caches, Java downloads, and the SQLite app DB live under the data folder above, so **profiles are separate**. Minecraft itself (`.minecraft`) is only touched if you point an instance at the same game directory; by default each launcher keeps its own instance folders.

## Optional shared Minecraft

If you want both launchers to use the same Minecraft saves/resource packs, set the instance directory in each app’s settings to the same path. That is optional and not the default.

## Single-instance lock

Each app uses Tauri’s single-instance plugin keyed by its own identifier, so opening SpeakerLauncher will not focus or block Modrinth App and vice versa.
