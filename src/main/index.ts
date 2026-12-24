import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  shell,
  Tray
} from 'electron'
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { AuraSettings, AudioMetrics, IPC_CHANNELS, MediaCommand, TrackInfo } from '@shared/types'
import { SettingsStore } from './store'
import { WindowManager } from './windows'
import { MediaBridge } from './media/mediaBridge'
import { LyricsEngine } from './lyrics/lyricsEngine'
import { FullscreenWatcher } from './system/fullscreenWatcher'
import { WledSync } from './rgb/wledSync'
import { GoveeSync } from './rgb/goveeSync'
import { StatsStore } from './stats/statsStore'
import { getLanIp, ObsServer } from './obs/obsServer'
import { DiscordRpc } from './social/discordRpc'
import { SyncRoomClient } from './social/syncRoomClient'
import { ScreenSampler } from './colors/screenSampler'
import { SmartAtmosphere } from './system/smartAtmosphere'
import { AURA_PRESETS } from '@shared/presets'

// Enable transparent overlay reliability across Windows GPUs
app.commandLine.appendSwitch('enable-transparent-visuals')

let store: SettingsStore
let windows: WindowManager
let media: MediaBridge
let lyricsEngine: LyricsEngine
let fullscreenWatcher: FullscreenWatcher
let wledSync: WledSync
let goveeSync: GoveeSync
let statsStore: StatsStore
let obsServer: ObsServer
let discordRpc: DiscordRpc
let syncRoomClient: SyncRoomClient
let screenSampler: ScreenSampler
let smartAtmosphere: SmartAtmosphere
let lastAudioMetrics: AudioMetrics | null = null
let sleepTimerHandle: NodeJS.Timeout | null = null
let tray: Tray | null = null
let isQuitting = false

function createTrayIcon(): Electron.NativeImage {
  // Minimalist Solar Eclipse Aura pure circle for Windows tray & macOS menu bar
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <defs>
      <radialGradient id="corona" cx="50%" cy="50%" r="50%">
        <stop offset="45%" stop-color="#FFF5E2" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#E88252" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="16" cy="16" r="15" fill="#0A0A0E"/>
    <circle cx="16" cy="16" r="13" fill="url(#corona)"/>
    <circle cx="16" cy="16.5" r="8" fill="#0A0A0E" stroke="#FFF8EE" stroke-width="1.2"/>
  </svg>`
  const img = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  )
  return img.resize({ width: 16, height: 16 })
}

function setupTray(): void {
  tray = new Tray(createTrayIcon())
  tray.setToolTip('aura kpd — Ambient Glow, Lyrics & Island')
  rebuildTrayMenu()
  tray.on('click', () => {
    windows.openStudio(store.get())
  })
}

function rebuildTrayMenu(): void {
  if (!tray) return
  const s = store.get()
  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Aura Control Center',
      click: () => windows.openStudio(store.get())
    },
    {
      label: 'StandBy Poster Mode (Ctrl+Shift+S)',
      click: () => windows.toggleStandby(store.get())
    },
    {
      label: 'Aura Lock Screen (Ctrl+Alt+L)',
      click: () => windows.toggleLockScreen(store.get())
    },
    {
      label: 'Minimize / Restore All Overlays (Ctrl+Shift+H)',
      click: () => toggleMinimizeAll()
    },
    { type: 'separator' },
    {
      label: 'Ambient Edge Glow',
      type: 'checkbox',
      checked: s.glow.enabled,
      click: () => applySettingsPatch({ glow: { ...store.get().glow, enabled: !s.glow.enabled } })
    },
    {
      label: 'Word-by-Word Lyrics',
      type: 'checkbox',
      checked: s.lyrics.enabled,
      click: () =>
        applySettingsPatch({ lyrics: { ...store.get().lyrics, enabled: !s.lyrics.enabled } })
    },
    {
      label: 'Lock Lyrics (Click-Through)',
      type: 'checkbox',
      checked: s.lyrics.locked,
      click: () =>
        applySettingsPatch({ lyrics: { ...store.get().lyrics, locked: !s.lyrics.locked } })
    },
    {
      label: 'Dynamic Island',
      type: 'checkbox',
      checked: s.island.enabled,
      click: () =>
        applySettingsPatch({ island: { ...store.get().island, enabled: !s.island.enabled } })
    },
    { type: 'separator' },
    {
      label: 'Quit Aura',
      click: () => {
        isQuitting = true
        app.quit()
      }
    }
  ])
  tray.setContextMenu(menu)
}

function applySettingsPatch(patch: Partial<AuraSettings>): AuraSettings {
  const prev = store.get()
  const prevTranslate = prev.lyrics.showTranslation
  const prevRom = prev.lyrics.showRomanized
  const prevLang = prev.lyrics.translationLang
  const prevLaunch = prev.general.launchAtLogin
  const prevShortcuts = JSON.stringify(prev.shortcuts)
  const updated = store.update(patch)

  fullscreenWatcher?.setEnabled(updated.general.autoHideFullscreen)
  media?.setFilterRules(updated.general.ignoreKeywords, updated.general.ignoreUnknownArtist)
  const needsServer =
    updated.obs.enabled ||
    updated.obs.remoteEnabled ||
    (updated.syncRoom.enabled && updated.syncRoom.role === 'host')
  obsServer?.sync(needsServer, updated.obs.port)
  discordRpc?.configure(updated.discord.enabled, updated.discord.clientId)
  syncRoomClient?.configure(
    updated.syncRoom.enabled,
    updated.syncRoom.role,
    updated.syncRoom.hostIp,
    updated.obs.port
  )
  screenSampler?.setEnabled(
    updated.glow.colorMode === 'screen' ||
      updated.glow.colorMode === 'hybrid' ||
      updated.lyrics.enabled
  )

  if (prevShortcuts !== JSON.stringify(updated.shortcuts)) {
    registerShortcuts()
  }

  if (prevLaunch !== updated.general.launchAtLogin) {
    try {
      app.setLoginItemSettings({ openAtLogin: updated.general.launchAtLogin })
    } catch {
      // Ignore in dev or unsupported environments
    }
  }
  windows.syncOverlays(updated)
  windows.broadcast(IPC_CHANNELS.SETTINGS_CHANGED, updated)
  rebuildTrayMenu()

  if (
    prevTranslate !== updated.lyrics.showTranslation ||
    prevRom !== updated.lyrics.showRomanized ||
    prevLang !== updated.lyrics.translationLang
  ) {
    const cur = media.getCurrentTrack()
    if (cur) {
      lyricsEngine
        .fetchForTrack(
          cur,
          updated.lyrics.showTranslation,
          updated.lyrics.showRomanized,
          updated.lyrics.translationLang
        )
        .then((payload) => {
          windows.broadcast(IPC_CHANNELS.LYRICS_CHANGED, payload)
        })
    }
  }
  return updated
}

function toggleMinimizeAll(): boolean {
  const s = store.get()
  const nextMinimized = !s.general.allMinimized
  applySettingsPatch({ general: { ...s.general, allMinimized: nextMinimized } })
  if (nextMinimized) {
    windows.hideStudio()
    if (windows.standbyWindow && !windows.standbyWindow.isDestroyed()) {
      windows.standbyWindow.close()
    }
  }
  return nextMinimized
}

function registerShortcuts(): void {
  globalShortcut.unregisterAll()
  const sc = store.get().shortcuts
  const safeReg = (accel: string, fn: () => void) => {
    if (!accel) return
    try {
      globalShortcut.register(accel, fn)
    } catch {
      // Ignore invalid or OS-reserved key combos
    }
  }

  safeReg(sc.toggleGlow, () => {
    const s = store.get()
    applySettingsPatch({ glow: { ...s.glow, enabled: !s.glow.enabled } })
  })

  safeReg(sc.toggleLyricsLock, () => {
    const s = store.get()
    applySettingsPatch({ lyrics: { ...s.lyrics, locked: !s.lyrics.locked } })
  })

  safeReg(sc.toggleCompactTab, () => {
    toggleMinimizeAll()
  })

  safeReg(sc.toggleStandby, () => {
    windows.toggleStandby(store.get())
  })

  safeReg(sc.openStudio, () => {
    windows.openStudio(store.get())
  })

  safeReg(sc.toggleLockScreen, () => {
    windows.toggleLockScreen(store.get())
  })
}

function setupIpc(): void {
  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, () => store.get())

  ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, (_event, patch: Partial<AuraSettings>) => {
    return applySettingsPatch(patch)
  })

  ipcMain.handle(IPC_CHANNELS.RESET_SETTINGS, () => {
    const reset = store.reset()
    windows.syncOverlays(reset)
    windows.broadcast(IPC_CHANNELS.SETTINGS_CHANGED, reset)
    rebuildTrayMenu()
    return reset
  })

  ipcMain.handle(IPC_CHANNELS.GET_DISPLAYS, () => windows.getDisplays())

  ipcMain.handle(IPC_CHANNELS.GET_TRACK, () => media.getCurrentTrack())
  ipcMain.handle(IPC_CHANNELS.GET_MEDIA_SESSIONS, () => media.getMediaSessions())
  ipcMain.handle(IPC_CHANNELS.SET_PREFERRED_SOURCE, (_event, appId: string) => {
    return media.setPreferredSource(appId)
  })
  ipcMain.handle(IPC_CHANNELS.GET_LYRICS, () => lyricsEngine.getCurrentLyrics())
  ipcMain.handle(IPC_CHANNELS.MEDIA_COMMAND, (_event, cmd: MediaCommand, val?: number) => {
    return media.sendCommand(cmd, val)
  })

  ipcMain.handle(IPC_CHANNELS.SET_LYRICS_LOCKED, (_event, locked: boolean) => {
    const s = store.get()
    return applySettingsPatch({ lyrics: { ...s.lyrics, locked } })
  })

  ipcMain.handle(IPC_CHANNELS.SET_VINYL_LOCKED, (_event, locked: boolean) => {
    const s = store.get()
    return applySettingsPatch({ vinylWidget: { ...s.vinylWidget, locked } })
  })

  ipcMain.handle(IPC_CHANNELS.GET_STATS, () => statsStore.get())
  ipcMain.handle(IPC_CHANNELS.CLEAR_STATS, () => statsStore.clear())

  ipcMain.handle(IPC_CHANNELS.OPEN_KARAOKE_SEARCH, () => {
    const cur = media.getCurrentTrack()
    const query = cur ? `${cur.title} ${cur.artist} karaoke` : 'karaoke songs'
    shell.openExternal(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
    )
  })

  ipcMain.handle(IPC_CHANNELS.IMPORT_MANUAL_LRC, (_event, rawLrc: string) => {
    const payload = lyricsEngine.importManualLrc(media.getCurrentTrack(), rawLrc)
    if (payload) {
      windows.broadcast(IPC_CHANNELS.LYRICS_CHANGED, payload)
    }
    return payload
  })

  ipcMain.handle(IPC_CHANNELS.GET_LOCAL_URLS, () => {
    const port = store.get().obs.port || 3847
    const lanIp = getLanIp()
    return {
      obsUrl: `http://localhost:${port}/obs`,
      remoteUrl: `http://${lanIp}:${port}/remote`,
      lanIp
    }
  })

  ipcMain.handle(IPC_CHANNELS.CHECK_UPDATES, async () => {
    const current = app.getVersion() || '4.0.0'
    return {
      current,
      latest: current,
      hasUpdate: false,
      url: 'https://github.com'
    }
  })

  ipcMain.handle(IPC_CHANNELS.GET_SCREEN_PALETTE, () => screenSampler.getPalette())

  ipcMain.handle(IPC_CHANNELS.TOGGLE_MINIMIZE_ALL, () => {
    return toggleMinimizeAll()
  })

  ipcMain.handle(IPC_CHANNELS.SET_STUDIO_COMPACT, () => {
    // Collapse Studio cleanly to the centralized Dynamic Island
    windows.hideStudio()
    return store.get()
  })

  ipcMain.handle(IPC_CHANNELS.TOGGLE_STANDBY, () => {
    return windows.toggleStandby(store.get())
  })

  ipcMain.handle(IPC_CHANNELS.TOGGLE_LOCKSCREEN, () => {
    return windows.toggleLockScreen(store.get())
  })

  ipcMain.handle(IPC_CHANNELS.UNLOCK_LOCKSCREEN, () => {
    windows.unlockLockScreen(store.get())
  })

  ipcMain.handle(IPC_CHANNELS.SET_SLEEP_TIMER, (_event, minutes: number | null) => {
    if (sleepTimerHandle) {
      clearTimeout(sleepTimerHandle)
      sleepTimerHandle = null
    }
    const s = store.get()
    if (!minutes || minutes <= 0) {
      return applySettingsPatch({ general: { ...s.general, sleepTimerEndAt: null } })
    }
    const endAt = Date.now() + minutes * 60000
    sleepTimerHandle = setTimeout(() => {
      sleepTimerHandle = null
      const curTrack = media.getCurrentTrack()
      if (curTrack?.isPlaying) {
        media.sendCommand('playPause')
      }
      const cur = store.get()
      applySettingsPatch({
        general: { ...cur.general, sleepTimerEndAt: null },
        glow: { ...cur.glow, enabled: false }
      })
    }, minutes * 60000)
    return applySettingsPatch({ general: { ...s.general, sleepTimerEndAt: endAt } })
  })

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_LYRIC_CARD,
    (_event, dataUrl: string, fileName: string): string | null => {
      try {
        const img = nativeImage.createFromDataURL(dataUrl)
        clipboard.writeImage(img)
        const dir = join(app.getPath('pictures'), 'Aura-Cards')
        mkdirSync(dir, { recursive: true })
        const outPath = join(dir, fileName)
        writeFileSync(outPath, img.toPNG())
        return outPath
      } catch {
        return null
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_REEL_VIDEO,
    (_event, base64Webm: string, fileName: string): string | null => {
      try {
        const dir = join(app.getPath('videos'), 'Aura-Reels')
        mkdirSync(dir, { recursive: true })
        const outPath = join(dir, fileName)
        const buf = Buffer.from(base64Webm, 'base64')
        writeFileSync(outPath, buf)
        shell.showItemInFolder(outPath)
        return outPath
      } catch {
        return null
      }
    }
  )

  ipcMain.on(IPC_CHANNELS.SEND_AUDIO_METRICS, (_event, metrics: AudioMetrics) => {
    lastAudioMetrics = metrics
    windows.broadcast(IPC_CHANNELS.AUDIO_METRICS, metrics)
    const s = store.get()
    if (s.rgb.enabled || s.rgb.goveeEnabled) {
      const screenPal = screenSampler.getPalette()
      const albumPal = media.getCurrentTrack()?.palette ?? s.glow.customColors
      const palette: [string, string, string, string] =
        s.glow.colorMode === 'hybrid'
          ? [albumPal[0], screenPal[0], albumPal[1], screenPal[1]]
          : s.glow.colorMode === 'screen'
            ? screenPal
            : s.glow.colorMode === 'album' && media.getCurrentTrack()?.palette
              ? media.getCurrentTrack()!.palette
              : s.glow.customColors
      if (s.rgb.enabled) wledSync.sendFrame(s, palette, metrics)
      if (s.rgb.goveeEnabled) goveeSync.sendFrame(s, palette, metrics)
    }
  })

  ipcMain.on(
    IPC_CHANNELS.SET_ISLAND_INTERACTIVE,
    (_event, payload: { interactive: boolean; expanded?: boolean }) => {
      windows.setIslandInteractive(payload.interactive, Boolean(payload.expanded), store.get())
    }
  )

  ipcMain.on(IPC_CHANNELS.OPEN_STUDIO, () => {
    windows.openStudio(store.get())
  })

  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    isQuitting = true
    media?.stop()
    fullscreenWatcher?.stop()
    wledSync?.close()
    goveeSync?.close()
    obsServer?.stop()
    discordRpc?.disconnect()
    syncRoomClient?.stop()
    screenSampler?.stop()
    for (const win of windows.getAllWindows()) {
      if (!win.isDestroyed()) win.destroy()
    }
    if (windows.audioWindow && !windows.audioWindow.isDestroyed()) {
      windows.audioWindow.destroy()
    }
    app.quit()
  })

  ipcMain.on(IPC_CHANNELS.WINDOW_CONTROL, (event, action: 'minimize' | 'maximize' | 'close') => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win.isDestroyed()) return
    if (action === 'minimize') win.minimize()
    else if (action === 'maximize') {
      if (win.isMaximized()) win.unmaximize()
      else win.maximize()
    } else if (action === 'close') {
      win.hide()
    }
  })
}

app.whenReady().then(() => {
  // Allow native Electron system-audio loopback capture (WASAPI on Windows / CoreAudio on macOS)
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen'] })
      if (sources.length > 0) {
        callback({ video: sources[0], audio: 'loopback' })
      } else {
        callback({ audio: 'loopback' })
      }
    } catch {
      callback({ audio: 'loopback' })
    }
  })

  store = new SettingsStore()
  windows = new WindowManager()
  media = new MediaBridge()
  lyricsEngine = new LyricsEngine()
  fullscreenWatcher = new FullscreenWatcher()
  wledSync = new WledSync()
  goveeSync = new GoveeSync()
  statsStore = new StatsStore()
  discordRpc = new DiscordRpc()
  syncRoomClient = new SyncRoomClient()
  screenSampler = new ScreenSampler()
  screenSampler.on('palette', (pal: [string, string, string, string]) => {
    windows.broadcast(IPC_CHANNELS.SCREEN_PALETTE_CHANGED, pal)
  })
  screenSampler.on('luminance', (isLight: boolean) => {
    for (const win of windows.getAllWindows()) {
      if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
        win.webContents
          .executeJavaScript(
            `window.__AURA_LIGHT_BG__ = ${isLight}; window.dispatchEvent(new CustomEvent('aura-light-bg', { detail: ${isLight} }));`
          )
          .catch(() => {})
      }
    }
  })
  syncRoomClient.on('sync', (data) => {
    if (data.track) windows.broadcast(IPC_CHANNELS.TRACK_CHANGED, data.track)
    if (data.lyrics) windows.broadcast(IPC_CHANNELS.LYRICS_CHANGED, data.lyrics)
    if (data.audio) windows.broadcast(IPC_CHANNELS.AUDIO_METRICS, data.audio)
  })
  obsServer = new ObsServer(
    () => ({
      track: media.getCurrentTrack(),
      lyrics: lyricsEngine.getCurrentLyrics(),
      audio: lastAudioMetrics,
      settings: store.get()
    }),
    {
      onMedia: (cmd) => media.sendCommand(cmd),
      onToggleGlow: () => {
        const s = store.get()
        applySettingsPatch({ glow: { ...s.glow, enabled: !s.glow.enabled } })
      },
      onToggleLyrics: () => {
        const s = store.get()
        applySettingsPatch({ lyrics: { ...s.lyrics, enabled: !s.lyrics.enabled } })
      },
      onToggleStandby: () => {
        windows.toggleStandby(store.get())
      },
      onApplyPreset: (presetId) => {
        const found = AURA_PRESETS.find((p) => p.id === presetId)
        if (!found) return
        const s = store.get()
        applySettingsPatch({
          glow: { ...s.glow, ...found.patch.glow },
          lyrics: { ...s.lyrics, ...found.patch.lyrics },
          island: { ...s.island, ...found.patch.island }
        })
      }
    }
  )

  const initSettings = store.get()
  media.setFilterRules(initSettings.general.ignoreKeywords, initSettings.general.ignoreUnknownArtist)
  const initNeedsServer =
    initSettings.obs.enabled ||
    initSettings.obs.remoteEnabled ||
    (initSettings.syncRoom.enabled && initSettings.syncRoom.role === 'host')
  obsServer.sync(initNeedsServer, initSettings.obs.port)
  discordRpc.configure(initSettings.discord.enabled, initSettings.discord.clientId)
  syncRoomClient.configure(
    initSettings.syncRoom.enabled,
    initSettings.syncRoom.role,
    initSettings.syncRoom.hostIp,
    initSettings.obs.port
  )
  screenSampler.setEnabled(
    initSettings.glow.colorMode === 'screen' ||
      initSettings.glow.colorMode === 'hybrid' ||
      initSettings.lyrics.enabled
  )

  windows.onLyricsBoundsChanged = (bounds) => {
    const s = store.get()
    store.update({ lyrics: { ...s.lyrics, bounds } })
  }
  windows.onVinylBoundsChanged = (bounds) => {
    const s = store.get()
    store.update({ vinylWidget: { ...s.vinylWidget, bounds } })
  }
  windows.onStudioVisibilityChanged = () => {
    windows.syncOverlays(store.get())
  }

  fullscreenWatcher.setEnabled(store.get().general.autoHideFullscreen)
  fullscreenWatcher.on('change', (isFs: boolean) => {
    windows.setFullscreenHidden(isFs, store.get())
  })
  fullscreenWatcher.start()

  smartAtmosphere = new SmartAtmosphere(
    () => store.get(),
    () => Boolean(media.getCurrentTrack()?.isPlaying),
    () => Boolean(windows.standbyWindow && !windows.standbyWindow.isDestroyed())
  )
  smartAtmosphere.on('open-standby', () => {
    if (!windows.standbyWindow || windows.standbyWindow.isDestroyed()) {
      windows.toggleStandby(store.get())
    }
  })
  smartAtmosphere.on('close-standby', () => {
    if (windows.standbyWindow && !windows.standbyWindow.isDestroyed()) {
      windows.toggleStandby(store.get())
    }
  })
  smartAtmosphere.on('night-changed', (isNight: boolean) => {
    for (const win of windows.getAllWindows()) {
      if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
        win.webContents
          .executeJavaScript(
            `window.__AURA_NIGHT_MODE__ = ${isNight}; window.dispatchEvent(new CustomEvent('aura-night-mode', { detail: ${isNight} }));`
          )
          .catch(() => {})
      }
    }
  })
  smartAtmosphere.start()

  let lastLyricsTrackId = ''
  media.on('track', (track: TrackInfo | null) => {
    statsStore.recordTick(track)
    windows.broadcast(IPC_CHANNELS.TRACK_CHANGED, track)

    // Update Discord Rich Presence with active track & lyric line
    const s = store.get()
    if (s.discord.enabled) {
      let activeLyric = ''
      const lyr = lyricsEngine.getCurrentLyrics()
      if (track && lyr?.lines?.length) {
        for (const l of lyr.lines) {
          if (track.positionMs >= l.startMs) activeLyric = l.text
          else break
        }
      }
      discordRpc.updatePresence(track, activeLyric, s.discord.showLyrics)
    }
    const nextId = track?.id ?? ''
    if (nextId !== lastLyricsTrackId) {
      lastLyricsTrackId = nextId
      const lyrCfg = store.get().lyrics
      lyricsEngine
        .fetchForTrack(track, lyrCfg.showTranslation, lyrCfg.showRomanized, lyrCfg.translationLang)
        .then((payload) => {
          windows.broadcast(IPC_CHANNELS.LYRICS_CHANGED, payload)
        })
    }
  })
  media.on('sessions', (payload) => {
    windows.broadcast(IPC_CHANNELS.MEDIA_SESSIONS_CHANGED, payload)
  })
  media.start()

  setupIpc()
  setupTray()
  registerShortcuts()

  // Open Control Center & sync unified overlays (audio engine runs inside the primary overlay!)
  windows.openStudio(store.get())
  windows.syncOverlays(store.get())

  // Re-sync overlays whenever monitors are plugged in or rearranged
  screen.on('display-added', () => windows.syncOverlays(store.get()))
  screen.on('display-removed', () => windows.syncOverlays(store.get()))
  screen.on('display-metrics-changed', () => windows.syncOverlays(store.get()))

  app.on('activate', () => {
    windows.openStudio(store.get())
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  media?.stop()
  fullscreenWatcher?.stop()
  wledSync?.close()
  goveeSync?.close()
  obsServer?.stop()
  discordRpc?.disconnect()
  syncRoomClient?.stop()
  screenSampler?.stop()
  smartAtmosphere?.stop()
  if (sleepTimerHandle) clearTimeout(sleepTimerHandle)
})

app.on('window-all-closed', () => {
  // Keep running in the tray / menu bar until explicitly quit
  if (isQuitting) {
    app.quit()
  }
})
