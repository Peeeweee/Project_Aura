<p align="center">
  <img src="build/aura-kpd-4k.png" alt="aura kpd logo" width="128" height="128" />
</p>

<h1 align="center">aura kpd</h1>

<p align="center">
  <strong>Apple-inspired ambient edge glow, syllable-synced lyrics, and Dynamic Island music companion for Desktop &amp; Standalone Android TV.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-4.0.0-090A0E?style=flat-square" alt="Version 4.0.0" />
  <img src="https://img.shields.io/badge/Desktop-Electron%20%2B%20React%20%2B%20WebGL2-1F2937?style=flat-square" alt="Desktop Stack" />
  <img src="https://img.shields.io/badge/TV-Android%20TV%2011%2B%20(Google%20TV)-111827?style=flat-square" alt="Android TV" />
  <img src="https://img.shields.io/badge/License-MIT-374151?style=flat-square" alt="MIT License" />
</p>

---

## Overview

**aura kpd** turns any song playing on your computer or smart TV into a live, album-reactive visual atmosphere. It pairs a lightweight **Electron + WebGL2** desktop suite with a **100% standalone Android TV / Google TV app** (`aura-tv/`)—plus **Aura Connect**, allowing your laptop and TV to sync and control each other over local Wi-Fi.

---

## Desktop Features (`src/`)

- **Seamless 360° WebGL2 Ambient Edge Glow** (`src/renderer/src/glow/GlowOverlayView.tsx`)
  - Continuous, seam-free shaders including *Plasma Flames*, *Orbital Comet*, *Jarvis Adaptive*, *Radar Sweep*, *Aurora Flow*, *Cyber Scanner*, and *Vinyl Warmth*.
  - Reactive to album artwork palettes, real-time Web Audio FFT beats, and live desktop background luminance (`screenSampler.ts`).
- **Apple-Inspired Dynamic Island — 11 Designs** (`src/renderer/src/island/`)
  - Smooth `540ms` Liquid Morph transitions with 11 selectable island themes (`islandThemes.ts`).
  - **1-Click Active Streaming Source Switcher** powered by multi-session Windows SMTC (`src/main/media/mediaBridge.ts`) to switch seamlessly between Spotify, YouTube, Apple Music, iTunes, and browser tabs.
- **Drift-Free 60 FPS Syllable-Aware Synced Lyrics** (`src/main/lyrics/lyricsEngine.ts`, `src/renderer/src/lyrics/LyricsOverlayView.tsx`)
  - Phase-locked 60 FPS playback clock with phonetic syllable diction timing.
  - **Offline Romanization & Multi-Language Translation:** Built-in offline romanizers for Korean (`aromanize`), Japanese (`wanakana`), and Chinese (`pinyin-pro`), paired with sequential line-by-line translation and customizable highlight colors.
  - **Bright/Dark Adaptive Ink:** Automatically flips lyric contrast against bright webpages or dark desktops with zero muddy scrim boxes.
- **Lightweight 3-in-1 Unified Overlay** (`src/renderer/src/overlay/UnifiedOverlayView.tsx`)
  - Consolidates Edge Glow, Locked Lyrics, Web Audio FFT Engine, and the Floating 32-Bar Visualizer Strip into a single Chromium renderer process with zero-power idle throttling.
- **Full-Screen Experiences & Utilities**
  - **StandBy Poster Mode & 9:16 Lyric Reel Exporter** (`StandbyView.tsx`): Export animated `.webm` lyric reels and auto-activate StandBy when idle.
  - **Custom Apple-Style Lock Screen** (`LockScreenView.tsx`): Trigger via `Ctrl+Alt+L` with optional frosted iOS-style PIN keypad.
  - **Aura Studio, Lyric Vault & Wrapped 2.0** (`StudioView.tsx`, `WrappedDashboard.tsx`).
  - **Smart Home & Creator Integrations:** Govee LAN UDP (`goveeSync.ts`), WLED UDP (`wledSync.ts`), OBS local HTTP/WebSocket bridge (`obsServer.ts`), Discord Rich Presence (`discordRpc.ts`), and Windows WorkerW live wallpaper pinning (`wallpaperPin.ts`).

---

## Standalone Android TV / Google TV App (`aura-tv/`)

Built with zero Gradle overhead using native Android Java + a hardware-friendly tvOS 18 WebView stage, tested on **TCL Smart TV Pro (Android TV OS 11)**:

- **100% Standalone Native Detection** (`AuraMediaListenerService.java`)
  - Reads active playback directly from Spotify TV, YouTube TV, YouTube Music, Apple Music, TIDAL, and Plex via Android's `MediaSessionManager`—no phone or laptop required.
- **24-Hue-Bucket Full-Spectrum Album Color Engine** (`AuraMediaListenerService.java` + `stage.html`)
  - Scans a `24×24` grid (576 pixels) across every album cover—including Bitmap artwork, Spotify CDN URLs, and iTunes HD fallbacks—grouping colors into 24 slices of the 360° wheel to extract 4 distinct, vivid colors.
  - Includes **7 selectable Color Palettes** in Control Center: *Album Vivid*, *Prismatic Flow*, *Violet Amethyst*, *Crimson Ember*, *Emerald Aurora*, *Cyber Magenta*, and *Sunset Orchid*.
- **Floating TV Overlay & Expandable TV Dynamic Island** (`AuraOverlayService.java`, `AuraRemoteKeyService.java`)
  - Click-through transparent overlay that floats over Spotify TV, YouTube TV, or the Google TV home screen.
  - **Hold `▲` (Up) for 450ms** on your TV remote to expand the Apple tvOS 18 Liquid Glass Dynamic Island with inline SVG controls (Glow toggle, Prev / Play-Pause / Next, Lyrics toggle, Full Stage, Power Off) and live progress bar.
- **Aura Connect (Laptop ↔ TV Wi-Fi Control)** (`TvControlServer.java`, `AuraConnectPanel.tsx`)
  - Embedded HTTP server on port `3848` lets you control TV glow styles, lyric themes, color palettes, and playback directly from Aura Studio on your laptop, or switch the TV into **Mirror Laptop** mode (`:3847`).

---

## Project Structure

```text
Project_Spoof/
├── src/
│   ├── main/                 # Electron main process (SMTC bridge, lyrics, palette, OBS, Govee/WLED, IPC)
│   ├── preload/              # Secure contextBridge IPC API
│   ├── renderer/src/         # React UI (UnifiedOverlay, Glow, Lyrics, Island, Studio, StandBy, LockScreen)
│   └── shared/               # Shared TypeScript types and presets
├── aura-tv/
│   ├── src/com/aura/tv/      # Native Android TV services (MediaListener, Overlay, RemoteKey, ControlServer)
│   ├── assets/stage.html     # Apple tvOS 18 Liquid Glass Stage, 10 Edge Glows & TV Dynamic Island
│   ├── res/                  # Pure-circle Solar Eclipse TV icon, banner, and accessibility config
│   └── build-apk.ps1         # Fast 4-second PowerShell APK compiler & signer (aapt2 + javac + d8 + apksigner)
├── build/                    # 4K Solar Eclipse logo (aura-kpd-4k.png) and Windows/PNG app icons
├── website/                  # Editorial launch website (website/index.html)
├── electron.vite.config.ts   # Electron-Vite build config
└── electron-builder.yml      # Windows NSIS installer configuration
```

---

## Getting Started

### 1. Desktop App (Windows / macOS)

**Prerequisites:** Node.js 20+ and `pnpm`

```bash
# Install dependencies
pnpm install

# Run locally in development mode
pnpm dev

# Type-check main and renderer processes
pnpm typecheck

# Build production Windows installer (dist/)
pnpm dist:win
```

### 2. Standalone Android TV / Google TV APK (`aura-tv/`)

**Prerequisites:** JDK 11–21 and Android SDK (`platform-tools` + `build-tools`)

```powershell
# Compile and sign dist/AuraTV-4.0.0-GoogleTV.apk
powershell -ExecutionPolicy Bypass -File aura-tv\build-apk.ps1

# Connect to your Android TV over Wi-Fi ADB and install
adb connect <TV_IP>:5555
adb -s <TV_IP>:5555 install -r dist\AuraTV-4.0.0-GoogleTV.apk

# Grant Overlay, Media Listener, and Hold-Up Remote Shortcut permissions
adb -s <TV_IP>:5555 shell appops set com.aura.tv SYSTEM_ALERT_WINDOW allow
adb -s <TV_IP>:5555 shell cmd notification allow_listener com.aura.tv/com.aura.tv.AuraMediaListenerService
adb -s <TV_IP>:5555 shell settings put secure enabled_accessibility_services com.aura.tv/com.aura.tv.AuraRemoteKeyService
adb -s <TV_IP>:5555 shell settings put secure accessibility_enabled 1
```

---

## Controls & Shortcuts

### Desktop
| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Alt + L` | Open custom Apple-style Lock Screen |
| Click Dynamic Island | Expand / collapse mini-player & source switcher |
| Tray Icon | Open Aura Studio, toggle overlays, or quit |

### Android TV Remote
| Input | Where | Action |
| :--- | :--- | :--- |
| **Hold `▲` (450ms)** | Anywhere (Floating Overlay) | Expand / collapse TV Dynamic Island |
| **`◀` / `▶` + `OK`** | Expanded TV Island | Navigate & trigger Glow, Playback, Lyrics, Stage, or Power Off |
| **`▲` (Up)** | Fullscreen TV Stage | Open Apple tvOS 18 Control Center |
| **`▼` (Down)** | Fullscreen TV Stage | Toggle Cinema Lyrics-Only Mode |
| **`OK` / `◀` / `▶`** | Fullscreen TV Stage | Play/Pause & Previous/Next Track |

---

## License

MIT © Paulo
