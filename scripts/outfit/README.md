# TauriTavern Lucky — Outfit bundle

This branch packages the pinned Outfit frontend and original JavaScript backend on every application target built by upstream. The native extension-store bridge is shared across platforms; no external Node installation, Termux or remote backend is required.

## Bundled sources and storage

- Frontend: wenshui012/Outfit-Manager, e2a98eaf5bc860029d41e82b6a65a7c8f4f09a6d.
- Backend: wenshui012/Outfit-Manager-Server, e13afe64dba250e92b62dd71932774ebbde00ae6 (2.0.3).
- BaiBai frontend: baibai-git/ST-BaiBai-Tools, 2f3a221e00dd713baba45e1f857d093141593c09 (manifest version 1.0.0).
- Original sources and notices are included in application resources. Node filesystem, hashing and Express dependencies are adapted to the WebView and native extension store; original transactions, partition validation, recovery, revisions and image GC remain in the original backend.

The persistent namespace remains `outfit-manager-native-v1`. Immutable native Blob entries and a checksummed atomic directory index preserve files, directory renames, journals and snapshots. Empty files are represented by the index without Blob IO. Unreadable referenced blocks, corrupt indexes and ambiguous failed commits stop writes. Images retain their canonical plugin API paths in storage and exports; presentation resolves them to Blob URLs. Web Locks enforce a single owning document.

Export application archives and Outfit data before changing installations. Existing data in another installation is not copied automatically. Do not install a second copy of the frontend extension in this application.

柏宝箱随 Lucky 安装包内置，在扩展管理中显示为“柏宝箱 · Tauri 内置版”，沿用现有扩展启用/停用和设置保存机制。不要另外安装同一插件的第三方副本。构建使用固定提交中的原始 `dist/index.js`、音频和说明，构建清单记录来源与脚本 SHA-256；不会在应用启动时下载安装插件代码。

此次只内置柏宝箱前端，不包含柏宝库后端；柏宝库相关面板会显示未安装，对应服务端功能不可用。插件默认把首次显示的聊天限制为最多 10 层，可在插件设置中关闭“减少加载楼层数”后调整酒馆原生设置。已有的柏宝箱用户配置仍沿用 `extension_settings.baiBaiToolkit`。

该接入不承诺性能提升。2026-10-15 的 Chromium 隔离实验中，相同 100 层、10 层和 TT 内置虚拟化条件下均未测出额外渲染收益。插件保留原始滚动、界面和请求处理行为；原生 WebView、移动设备与复杂角色卡的完整交互仍需安装后验收。

## Complete build coverage

`.github/workflows/outfit-macos.yml` keeps its historical filename but now runs **TauriTavern-Lucky - All Upstream Targets**, on every push to this feature branch or manual dispatch. Build jobs are derived from upstream stable/canary/OpenHarmony workflows, including their matrices, toolchains, dependencies and build commands:

| Target | Packages |
| --- | --- |
| Windows x64 | NSIS, MSI, debug NSIS with devtools, portable executable |
| macOS Intel and Apple Silicon | DMG and app, release and debug with devtools |
| Linux x64 | AppImage, DEB, RPM, portable binary |
| Linux ARM64 | DEB, RPM, portable binary |
| Android | APKs split for arm64-v8a and armeabi-v7a |
| iOS ARM64 | Unsigned IPA, standard and external-beta policy variants |
| Flatpak x64 | Installable `.flatpak` bundle |
| Nix x64 and ARM64 | Exported runtime closures (`.nar.zst`) |
| Experimental OpenHarmony ARM64 | Unsigned HAP |

## Automatic upstream synchronization

The default branch owns `.github/workflows/outfit-sync-upstream.yml`. GitHub checks `Darkatse/TauriTavern:dev` every 30 minutes, at minutes 17 and 47 UTC, and supports manual **Run workflow**. Scheduled execution may be delayed by GitHub.

On a new upstream commit, the workflow prepares merges into both `main` and `feat/outfit-manager-bundled`, retaining fork commits. It regenerates the full packaging workflow, updates the recorded upstream revision, runs native/plugin smoke checks and `pnpm run check`, then pushes both candidates atomically. The existing Outfit push workflow builds all platforms. Unchanged upstream commits cause no push or build.

Conflicts, failed generation/checks or concurrent user pushes stop the operation. No force push or automatic conflict resolution is used, and neither remote branch is updated by a rejected atomic push. The Actions log and job summary report failures; GitHub notifications follow your account's Actions notification settings.

One-time setup: create a fine-grained personal access token restricted to `KingMing-jm/TauriTavern`, with repository **Contents: Read and write** and **Workflows: Read and write**. Store it as the repository Actions secret **`UPSTREAM_SYNC_TOKEN`**. Keep the value out of code, chat and artifacts. The token is supplied only to the final publication step; dependency installation and validation use no publisher credential.

This permission is needed because upstream updates and packaging regeneration can modify workflow files. A PAT push also triggers the existing build workflow; an ordinary `GITHUB_TOKEN` push does not. If the secret is absent or expires, updates stop with an explicit error. No-change runs remain read-only. Default-branch workflow placement is required by GitHub schedules; keep that controller on `main` when changing repository branches.

For a manual local merge, refresh packaging with:

```sh
pnpm install --frozen-lockfile
node scripts/outfit/release-workflow.mjs
node scripts/outfit/release-workflow.mjs --check
```

Commit the resulting workflow alongside the merge. CI rejects stale generation rather than silently dropping upstream targets. `BUILD-MANIFEST.json` derives its target inventory from those same upstream workflows. Platform jobs start only after native filesystem/router tests, original plugin tests and the real bundled backend smoke test pass.

Artifacts are downloadable under the run's **Artifacts** section. Desktop/mobile artifacts are uploaded by upstream's Tauri action; other jobs upload named package artifacts. GitHub wraps artifacts in ZIP; extract once, then install the contained package. A raw APK can be installed directly. These builds do not publish to upstream's package repositories or TestFlight groups.

## Local build

```sh
node --test scripts/outfit/*.test.mjs
node scripts/outfit/prepare.mjs
node scripts/outfit/smoke.mjs
pnpm run web:build --config-name vendor-libs
node --experimental-vm-modules scripts/outfit/baibai-smoke.mjs
node scripts/tauri-app.mjs --prepare-frontend build --target aarch64-apple-darwin --bundles app,dmg --config "$PWD/.outfit-build/tauri.outfit.desktop.conf.json"
# With Android SDK, NDK, JDK and signing configured:
node scripts/tauri-app.mjs --prepare-frontend android build --apk --split-per-abi --target aarch64 armv7 --config "$PWD/.outfit-build/tauri.outfit.android.conf.json"
```

Run preparation in a disposable build checkout. It generates `.outfit-build`, `src/scripts/extensions/outfit-manager` and `src/scripts/extensions/baibai-tools`, registers the bundled extensions, and isolates Android/iOS installed identifiers without changing Android's Kotlin/JNI namespace. Pinned plugin commits, tooling versions, resolved tooling lockfile and script hashes are retained in build manifests.

## Identity and signing

The personal edition mark is **Lucky**. `integrations/outfit-manager/targets.json` owns the product name `TauriTavern-Lucky`, launcher label `TauriTavern Lucky`, and executable name `tauritavern-lucky` (`.exe` on Windows). Preparation applies these names to desktop bundles, Android resources, the existing Xcode project, OpenHarmony labels, Linux desktop metadata and Flatpak/Nix packaging. Kotlin/JNI namespaces, Xcode target/scheme and native library names stay unchanged.

Download artifact names and contained packages carry `TauriTavern-Lucky`. APK names include version, ABI and build variant; IPA names distinguish the two policy variants; HAP names include the target architecture. Mobile package staging copies signed bytes without rewriting them. Installed identifiers and the Outfit storage namespace stay unchanged from earlier fork builds; the visible rename is not a data migration. Windows installation paths follow the Lucky product name. Its MSI UpgradeCode is pinned to the value previously derived for Lucky x64; pre-Lucky Outfit installers remain a separate installation lineage.

Windows/macOS use the Lucky product name and identifier `com.kingming.tauritavern.outfit`; Android/iOS use that installed identifier. Flatpak and OpenHarmony retain upstream's package identity to use their existing packaging contracts; they replace the corresponding original package. Nix retains the `tauritavern` flake output but installs `tauritavern-lucky`.

macOS uses ad-hoc signing without notarization. Android requires repository secrets `OUTFIT_ANDROID_KEYSTORE_BASE64`, `OUTFIT_ANDROID_KEY_ALIAS`, `OUTFIT_ANDROID_KEY_PASSWORD`. Missing secrets stop the build; CI never generates a replacement key. Both keystore preparation and the final APK verifier compare the actual certificate against `androidCertificateSha256` in `integrations/outfit-manager/targets.json`. Verification also checks the package ID and installation version. Only the public certificate fingerprint is uploaded with the signing note.

iOS archives use `--no-sign --archive-only`, then package the app in an IPA. Both standard and external-beta policy variants are built, but neither is an App Store/TestFlight signed distribution. Sign using your own Apple identity before installation. OpenHarmony HAPs are also unsigned and require device-specific signing.

### Persistent Android signing

Run on the maintainer's computer, with a JDK and authenticated GitHub CLI:

```sh
gh auth login --hostname github.com --git-protocol https --web
node scripts/outfit/android-signing.mjs setup
```

Setup creates a 4096-bit RSA signing key with a 100-year certificate only when no identity exists. It saves `android-release.jks` and `android-credentials.json` under `~/.local/share/tauritavern-lucky/signing/` (directory mode 0700, files 0600), pins the public SHA-256 fingerprint, and uploads the three secrets to `KingMing-jm/TauriTavern` using stdin. Subsequent runs verify and reuse that key. Back up this directory to an encrypted location: GitHub Secrets cannot export the keystore. Restore it on another computer; never generate a replacement, commit private files, or paste them into chat/logs.

Previously shipped disposable-key APKs cannot be updated using the new key. If their original private key is unavailable, export and verify a data backup, uninstall once, install the first permanently signed APK, and restore. Later releases retain the pinned certificate and package ID.

### Upgrade versions and platform boundaries

The packaging workflow supplies one `LUCKY_BUILD_NUMBER` from its persistent GitHub workflow `run_number`. `release-version.mjs` derives installation version `<upstream-major>.<upstream-minor>.<10000 + run_number>`, Android/HAP code `10000000 + run_number`, and an Apple build number within Apple's component limits. `RELEASE-IDENTITY.json` records the original upstream version and installation version. Reruns keep their version; new runs advance it even when upstream's version does not change. Do not reset/recreate the workflow counter or publish an older major/minor line as an update. Builds beyond 55,535 fail at the MSI limit and require a planned version-policy migration.

Set `LUCKY_BUILD_NUMBER` before preparation for a local release build. Preparation without it is for development/integration checks and does not claim to upgrade a newer CI installation. Nix consumes the same installation version; HAPs use the explicit Android-compatible version code rather than encoding the large patch number.

| Platform | Requirements for an upgrade |
| --- | --- |
| Android | Same pinned certificate, package ID and compatible ABI; increasing versionCode. Obsolete disposable-key installs require one export/reinstall/restore. |
| Windows | Same Lucky product name, publisher, installation scope and MSI UpgradeCode; increasing three-part version. Stay with the same installer family (MSI/NSIS) and architecture. Authenticode/SmartScreen trust is separate and is not configured here. |
| macOS | Quit and replace the existing Lucky `.app` at the same location; bundle ID/data paths stay fixed and bundle version increases. Ad-hoc signing does not provide notarization, Developer ID trust or guaranteed reuse of privacy approvals. |
| Linux | Upgrade DEB/RPM with the package manager, keeping package name/architecture. Close and replace AppImage/portable files. |
| Flatpak / Nix | Keep the existing app ID/branch or flake output/profile entry; install the new bundle/closure through the same tool. No upstream signed-repository publishing is added. |
| iOS | Re-sign with the same own team, bundle ID/application-identifier and compatible provisioning, then install the increasing build as an update. Policy variants replace each other. The upstream development team is removed from the Lucky overlay. Without the signing identity, an unsigned IPA cannot guarantee installation/upgrade. |
| OpenHarmony | Sign with the same own bundleName, appIdentifier, certificate and compatible provisioning, then replace-install the higher versionCode. Unsigned artifacts alone cannot guarantee acceptance. |

See [Android signing](https://developer.android.com/studio/publish/app-signing), [Tauri bundle configuration](https://v2.tauri.app/reference/config/), [MSI versions](https://learn.microsoft.com/en-us/windows/win32/msi/productversion), and [OpenHarmony signing profiles](https://github.com/openharmony/docs/blob/master/en/application-dev/security/app-provision-structure.md). Changing a package name to evade signature checks creates a different app, rather than an upgrade. Keep installed identifiers and data directory contracts stable.

## Verification limits

The smoke test uses the production TT extension-store frontend API, including streamed reads, chunked commits and Android base64 IPC. Only native command IO is replaced; it checks initial partition upload, restart persistence, images, invalid batches, snapshot restore, stale revisions, GC and corrupt-data write locks. Native tests cover storage failures, empty files, rename and snapshot block retention.

CI packaging success and installed-device behavior are separate evidence. No filesystem shim test certifies hardware power-loss durability. Physical-device startup, large wardrobes, image-grid performance and operating-system installation/signing acceptance still require device testing.
