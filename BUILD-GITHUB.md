# Build SpeakerLauncher on GitHub (no install on your PC)

Yes — use **GitHub Actions**. GitHub’s free Windows runners compile the app and you download the `.exe`.

## Steps (about 10–15 minutes of your time; build takes ~20–60 min)

### 1. Create a GitHub account
If you don’t have one: https://github.com/signup

### 2. Fork the Modrinth monorepo
1. Open https://github.com/modrinth/code  
2. Click **Fork** → create the fork under your account  

### 3. Apply the SpeakerLauncher patch on GitHub

**Option A — GitHub web UI (no local tools)**  
1. In your fork, upload/replace files from `SpeakerLauncher-patch` so paths match, e.g.:
   - `apps/app/tauri.conf.json`
   - `apps/app-frontend/src/App.vue`
   - `packages/assets/styles/variables.scss`
   - … (all files from the patch ZIP)
2. Also add:
   - `.github/workflows/speakerlauncher-windows.yml`  
     (from this patch folder)

**Option B — GitHub Codespaces (browser only)**  
1. On your fork, click **Code → Codespaces → Create codespace**  
2. In the browser terminal:

```bash
# Upload or curl the patch, then:
unzip SpeakerLauncher-patch.zip
cp -R SpeakerLauncher-patch/apps/* apps/
cp -R SpeakerLauncher-patch/packages/* packages/
cp -R SpeakerLauncher-patch/.github/* .github/
git add -A
git commit -m "Apply SpeakerLauncher patch + Windows CI"
git push
```

### 4. Run the workflow
1. On your fork: **Actions** tab  
2. Enable workflows if prompted  
3. Select **SpeakerLauncher Windows build**  
4. Click **Run workflow** → **Run workflow**  

### 5. Download the installer
1. Open the finished run  
2. Scroll to **Artifacts**  
3. Download **SpeakerLauncher-Windows**  
4. Unzip → run `SpeakerLauncher_…_x64-setup.exe`  

## Notes

- **Free tier**: public repos get generous free Actions minutes; private repos have a smaller free quota.  
- **Signing**: this workflow does **not** code-sign. Windows SmartScreen may warn on first run — click “More info” → “Run anyway”. That’s normal for unsigned personal builds.  
- **Time**: first build often 30–60 minutes; later builds can be faster with cache.  
- **Both apps**: SpeakerLauncher uses its own data folder (`%APPDATA%\com.speakerlauncher.SpeakerLauncher`), so it won’t overwrite Modrinth App.

## If the build fails

Open the failed job log and check:
- `pnpm install` errors → try re-running; lockfile mismatches sometimes need `pnpm install` without `--frozen-lockfile` (the workflow already falls back).  
- Rust/Tauri errors → paste the error into a chat and we can fix the patch.  
- “No NSIS exe found” → the bundle path may differ; the log lists found `.exe` files so we can adjust the collect step.

## Trigger without the Actions UI

Push to a branch named `speakerlauncher` or `speakerlauncher-build` after the workflow file is on the repo — the workflow also runs on those pushes.
