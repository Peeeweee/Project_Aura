import { contextBridge, ipcRenderer } from 'electron'
import {
  AuraSettings,
  AudioMetrics,
  DisplayInfo,
  IPC_CHANNELS,
  ListeningStats,
  LyricsPayload,
  MediaCommand,
  MediaSessionInfo,
  TrackInfo
} from '@shared/types'

const auraApi = {
  getSettings: (): Promise<AuraSettings> => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
  updateSettings: (patch: Partial<AuraSettings>): Promise<AuraSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SETTINGS, patch),
  resetSettings: (): Promise<AuraSettings> => ipcRenderer.invoke(IPC_CHANNELS.RESET_SETTINGS),
  onSettingsChanged: (cb: (settings: AuraSettings) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, settings: AuraSettings) => cb(settings)
    ipcRenderer.on(IPC_CHANNELS.SETTINGS_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SETTINGS_CHANGED, handler)
  },

  getDisplays: (): Promise<DisplayInfo[]> => ipcRenderer.invoke(IPC_CHANNELS.GET_DISPLAYS),

  getTrack: (): Promise<TrackInfo | null> => ipcRenderer.invoke(IPC_CHANNELS.GET_TRACK),
  onTrackChanged: (cb: (track: TrackInfo | null) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, track: TrackInfo | null) => cb(track)
    ipcRenderer.on(IPC_CHANNELS.TRACK_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TRACK_CHANGED, handler)
  },
  sendMediaCommand: (command: MediaCommand, value?: number): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_COMMAND, command, value),
  getMediaSessions: (): Promise<{ sessions: MediaSessionInfo[]; preferredAppId: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_MEDIA_SESSIONS),
  onMediaSessionsChanged: (
    cb: (payload: { sessions: MediaSessionInfo[]; preferredAppId: string }) => void
  ): (() => void) => {
    const handler = (
      _: Electron.IpcRendererEvent,
      payload: { sessions: MediaSessionInfo[]; preferredAppId: string }
    ) => cb(payload)
    ipcRenderer.on(IPC_CHANNELS.MEDIA_SESSIONS_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MEDIA_SESSIONS_CHANGED, handler)
  },
  setPreferredSource: (appId: string): Promise<{ sessions: MediaSessionInfo[]; preferredAppId: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_PREFERRED_SOURCE, appId),

  getLyrics: (): Promise<LyricsPayload | null> => ipcRenderer.invoke(IPC_CHANNELS.GET_LYRICS),
  onLyricsChanged: (cb: (lyrics: LyricsPayload | null) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, lyrics: LyricsPayload | null) => cb(lyrics)
    ipcRenderer.on(IPC_CHANNELS.LYRICS_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.LYRICS_CHANGED, handler)
  },

  sendAudioMetrics: (metrics: AudioMetrics): void => {
    ipcRenderer.send(IPC_CHANNELS.SEND_AUDIO_METRICS, metrics)
  },
  onAudioMetrics: (cb: (metrics: AudioMetrics) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, metrics: AudioMetrics) => cb(metrics)
    ipcRenderer.on(IPC_CHANNELS.AUDIO_METRICS, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AUDIO_METRICS, handler)
  },

  windowControl: (action: 'minimize' | 'maximize' | 'close'): void => {
    ipcRenderer.send(IPC_CHANNELS.WINDOW_CONTROL, action)
  },
  setIslandInteractive: (interactive: boolean, expanded: boolean): void => {
    ipcRenderer.send(IPC_CHANNELS.SET_ISLAND_INTERACTIVE, { interactive, expanded })
  },
  onIslandForceCollapse: (cb: () => void): (() => void) => {
    const handler = () => cb()
    ipcRenderer.on(IPC_CHANNELS.ISLAND_FORCE_COLLAPSE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.ISLAND_FORCE_COLLAPSE, handler)
  },
  openStudio: (): void => {
    ipcRenderer.send(IPC_CHANNELS.OPEN_STUDIO)
  },
  setLyricsLocked: (locked: boolean): Promise<AuraSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_LYRICS_LOCKED, locked),
  toggleMinimizeAll: (): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_MINIMIZE_ALL),
  setStudioCompact: (compact: boolean): Promise<AuraSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_STUDIO_COMPACT, compact),
  toggleStandby: (): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_STANDBY),
  toggleLockScreen: (): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_LOCKSCREEN),
  unlockLockScreen: (): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.UNLOCK_LOCKSCREEN),
  setSleepTimer: (minutes: number | null): Promise<AuraSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_SLEEP_TIMER, minutes),
  exportLyricCard: (dataUrl: string, fileName: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_LYRIC_CARD, dataUrl, fileName),
  exportReelVideo: (base64Webm: string, fileName: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_REEL_VIDEO, base64Webm, fileName),
  quitApp: (): void => {
    ipcRenderer.send(IPC_CHANNELS.QUIT_APP)
  },
  getStats: (): Promise<ListeningStats> => ipcRenderer.invoke(IPC_CHANNELS.GET_STATS),
  clearStats: (): Promise<ListeningStats> => ipcRenderer.invoke(IPC_CHANNELS.CLEAR_STATS),
  openKaraokeSearch: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.OPEN_KARAOKE_SEARCH),
  setVinylLocked: (locked: boolean): Promise<AuraSettings> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_VINYL_LOCKED, locked),
  importManualLrc: (rawLrc: string): Promise<LyricsPayload | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.IMPORT_MANUAL_LRC, rawLrc),
  getLocalUrls: (): Promise<{ obsUrl: string; remoteUrl: string; lanIp: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_LOCAL_URLS),
  checkUpdates: (): Promise<{ current: string; latest: string; hasUpdate: boolean; url: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHECK_UPDATES),
  getScreenPalette: (): Promise<[string, string, string, string]> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_SCREEN_PALETTE),
  onScreenPaletteChanged: (
    cb: (palette: [string, string, string, string]) => void
  ): (() => void) => {
    const handler = (
      _: Electron.IpcRendererEvent,
      palette: [string, string, string, string]
    ) => cb(palette)
    ipcRenderer.on(IPC_CHANNELS.SCREEN_PALETTE_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SCREEN_PALETTE_CHANGED, handler)
  },

  platform: process.platform
}

contextBridge.exposeInMainWorld('aura', auraApi)

export type AuraApi = typeof auraApi
