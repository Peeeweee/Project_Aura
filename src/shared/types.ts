export type GlowStyle =
  | 'apple-ambient'
  | 'aurora-flow'
  | 'neon-pulse'
  | 'minimal-whisper'
  | 'spectrum-edge'
  | 'prism-wave'
  | 'vinyl-warmth'
  | 'drop-pulse'
  | 'orbital-comet'
  | 'jarvis-hud'
  | 'jarvis-adaptive'
  | 'cyber-scanner'
  | 'led-marquee'
  | 'plasma-flame'
  | 'radar-sweep'

export type GlowAnimationMode = 'default' | 'music-sync' | 'idle' | 'static'

export type GlowLayout =
  | 'full-border'
  | 'top-bottom'
  | 'bottom-horizon'
  | 'side-pillars'
  | 'corner-orbs'
  | 'notch-hug'

export type LyricsStyle =
  | 'apple-fluid'
  | 'minimal-desktop'
  | 'karaoke-pill'
  | 'editorial'
  | 'cinema-subtitle'
  | 'floating-card'
  | 'imessage'
  | 'ios-notifications'
  | 'codestyle'
  | 'silk-focus'
  | 'slot-machine'
  | 'constellation'
  | 'magnetic-dots'
  | 'apple-cash'
  | 'wall-3d'
  | 'fisheye'
  | 'visual-icons'

export type VinylWidgetStyle = 'vinyl' | 'cd-case' | 'cassette'

export type LyricsFont =
  | 'sf-pro'
  | 'inter-display'
  | 'editorial-serif'
  | 'minimal-mono'
  | 'soft-rounded'
  | 'poster-bold'

export type ArtworkMode = 'original' | 'vinyl' | 'microdots' | 'mesh'

export type IslandTheme =
  | 'liquid-glass'
  | 'apple-midnight'
  | 'frosted-ice'
  | 'cyber-hud'
  | 'neon-prism'
  | 'vinyl-lounge'
  | 'retro-winamp'
  | 'minimal-whisper'
  | 'aurora-silk'
  | 'monochrome-ink'
  | 'titanium-edge'
export type ThemeMode = 'dark' | 'light' | 'auto'

export interface DisplayInfo {
  id: number
  label: string
  width: number
  height: number
  x: number
  y: number
  isPrimary: boolean
}

export interface UserCustomPreset {
  id: string
  name: string
  swatch: [string, string, string]
  glow: Partial<AuraSettings['glow']>
  lyrics: Partial<AuraSettings['lyrics']>
  island: Partial<AuraSettings['island']>
}

export interface AuraShortcuts {
  toggleGlow: string
  toggleLyricsLock: string
  toggleCompactTab: string
  toggleStandby: string
  openStudio: string
  toggleLockScreen: string
}

export interface AuraSettings {
  general: {
    theme: ThemeMode
    launchAtLogin: boolean
    hideInScreenShare: boolean
    autoHideFullscreen: boolean
    zeroPowerIdle: boolean
    ecoMode: boolean // 30 FPS GPU/battery saver
    autoVibeDj: boolean // auto-adapts shader style to chill/groove/hype mood
    allMinimized: boolean
    onboardingCompleted: boolean
    audioSensitivity: number // 0.4..2.5
    audioAutoGain: boolean
    ignoreKeywords: string[]
    ignoreUnknownArtist: boolean
    sleepTimerEndAt: number | null
  }
  glow: {
    enabled: boolean
    style: GlowStyle
    layout: GlowLayout
    animationMode: GlowAnimationMode
    gradientCount: 1 | 2 | 4
    primaryRatio: number // 0.2..0.8 (Primary vs Secondary weight)
    thickness: number // 16..120 px
    glowSoftness: number // 0.1..1.0 (sharp rim -> dreamy bloom)
    opacity: number // 0.1..1.0
    intensity: number // 0.3..2.0
    speed: number // 0.2..2.5
    beatReactive: boolean
    colorMode: 'album' | 'screen' | 'hybrid' | 'custom'
    customColors: [string, string, string, string]
    monitorMode: 'all' | 'primary' | 'selected'
    selectedDisplayIds: number[]
  }
  lyrics: {
    enabled: boolean
    locked: boolean // true = click-through
    style: LyricsStyle
    fontFamily: LyricsFont
    fontSize: number // 18..56 px
    alignment: 'left' | 'center' | 'right'
    colorMode: 'album' | 'white'
    offsetMs: number // -2000..2000 ms
    smartWordTiming: boolean
    showBackgroundVocals: boolean
    showRomanized: boolean
    showTranslation: boolean
    translationLang: string // 'en' | 'tl' | 'es' | 'ja' | 'ko' | 'zh-CN' | 'fr'
    romanizedColor: string // custom color for Romanized pronunciation line
    translationColor: string // custom color for Translated meaning line
    adaptiveScrim: boolean
    perSongOffsets: Record<string, number>
    bounds: { x: number; y: number; width: number; height: number } | null
  }
  island: {
    enabled: boolean
    theme: IslandTheme
    artworkMode: ArtworkMode
    showWaveform: boolean
    showArtistInCompact: boolean
    showCompactProgress: boolean
    autoHideWhenPaused: boolean
    position: 'top-center' | 'bottom-center'
  }
  rgb: {
    enabled: boolean
    wledIp: string
    wledPort: number
    ledCount: number
    brightness: number // 0.1..1.0
    goveeEnabled: boolean
    goveeIp: string
  }
  karaoke: {
    micEnabled: boolean
    micReverb: number // 0..1
  }
  syncRoom: {
    enabled: boolean
    role: 'host' | 'guest'
    roomCode: string
    hostIp: string
  }
  standby: {
    showClock: boolean
    vinylSpin: boolean
    targetDisplayId: number | null
    autoScreensaverEnabled: boolean
    autoScreensaverMinutes: number // 1..15 min idle
  }
  lockScreen: {
    passcode: string // empty = tap/Space to unlock; 4 digits = iOS PIN pad
    showLyrics: boolean
    showMediaControls: boolean
    clockStyle: 'modern' | 'serif' | 'mono'
  }
  atmosphere: {
    nightModeEnabled: boolean
    nightStartHour: number // 0..23 (default 22 = 10 PM)
    nightDimFactor: number // 0.3..0.8 (default 0.55)
  }
  visualizer: {
    enabled: boolean
    style: 'bars' | 'wave' | 'mirror'
  }
  savedQuotes: SavedLyricQuote[]
  vinylWidget: {
    enabled: boolean
    locked: boolean
    style: VinylWidgetStyle
    size: number // 140..280 px
    bounds: { x: number; y: number } | null
  }
  wallpaper: {
    enabled: boolean
    showClock: boolean
    showLyrics: boolean
  }
  obs: {
    enabled: boolean
    port: number
    remoteEnabled: boolean
  }
  discord: {
    enabled: boolean
    clientId: string
    showLyrics: boolean
  }
  shortcuts: AuraShortcuts
  customPresets: UserCustomPreset[]
}

export const DEFAULT_SETTINGS: AuraSettings = {
  general: {
    theme: 'dark',
    launchAtLogin: false,
    hideInScreenShare: false,
    autoHideFullscreen: true,
    zeroPowerIdle: true,
    ecoMode: false,
    autoVibeDj: false,
    allMinimized: false,
    onboardingCompleted: false,
    audioSensitivity: 1.1,
    audioAutoGain: true,
    ignoreKeywords: ['facebook', 'zoom', 'teams', 'google meet', 'instagram', 'tiktok', 'discord'],
    ignoreUnknownArtist: true,
    sleepTimerEndAt: null
  },
  glow: {
    enabled: true,
    style: 'apple-ambient',
    layout: 'full-border',
    animationMode: 'music-sync',
    gradientCount: 4,
    primaryRatio: 0.6,
    thickness: 52,
    glowSoftness: 0.72,
    opacity: 0.85,
    intensity: 1.15,
    speed: 1.0,
    beatReactive: true,
    colorMode: 'album',
    customColors: ['#38BDF8', '#818CF8', '#C084FC', '#F472B6'],
    monitorMode: 'all',
    selectedDisplayIds: []
  },
  lyrics: {
    enabled: true,
    locked: true,
    style: 'apple-fluid',
    fontFamily: 'sf-pro',
    fontSize: 34,
    alignment: 'center',
    colorMode: 'album',
    offsetMs: 0,
    smartWordTiming: true,
    showBackgroundVocals: true,
    showRomanized: true,
    showTranslation: false,
    translationLang: 'en',
    romanizedColor: '#38BDF8',
    translationColor: '#FDE68A',
    adaptiveScrim: true,
    perSongOffsets: {},
    bounds: null
  },
  island: {
    enabled: true,
    theme: 'liquid-glass',
    artworkMode: 'original',
    showWaveform: true,
    showArtistInCompact: true,
    showCompactProgress: true,
    autoHideWhenPaused: false,
    position: 'top-center'
  },
  rgb: {
    enabled: false,
    wledIp: '192.168.1.50',
    wledPort: 21324,
    ledCount: 60,
    brightness: 0.85,
    goveeEnabled: false,
    goveeIp: '192.168.1.60'
  },
  karaoke: {
    micEnabled: false,
    micReverb: 0.35
  },
  syncRoom: {
    enabled: false,
    role: 'host',
    roomCode: 'AURA01',
    hostIp: ''
  },
  standby: {
    showClock: true,
    vinylSpin: true,
    targetDisplayId: null,
    autoScreensaverEnabled: false,
    autoScreensaverMinutes: 3
  },
  lockScreen: {
    passcode: '',
    showLyrics: true,
    showMediaControls: true,
    clockStyle: 'modern'
  },
  atmosphere: {
    nightModeEnabled: false,
    nightStartHour: 22,
    nightDimFactor: 0.55
  },
  visualizer: {
    enabled: false,
    style: 'bars'
  },
  savedQuotes: [],
  vinylWidget: {
    enabled: false,
    locked: false,
    style: 'vinyl',
    size: 196,
    bounds: null
  },
  wallpaper: {
    enabled: false,
    showClock: true,
    showLyrics: true
  },
  obs: {
    enabled: false,
    port: 3847,
    remoteEnabled: true
  },
  discord: {
    enabled: false,
    clientId: '1315729842102489128',
    showLyrics: true
  },
  shortcuts: {
    toggleGlow: 'CommandOrControl+Shift+G',
    toggleLyricsLock: 'CommandOrControl+Shift+L',
    toggleCompactTab: 'CommandOrControl+Shift+H',
    toggleStandby: 'CommandOrControl+Shift+S',
    openStudio: 'CommandOrControl+Shift+A',
    toggleLockScreen: 'CommandOrControl+Alt+L'
  },
  customPresets: []
}

export interface TrackStatEntry {
  id: string
  title: string
  artist: string
  coverDataUrl: string | null
  palette?: [string, string, string, string]
  plays: number
  listenedMs: number
  lastPlayedAt: number
}

export interface ListeningStats {
  totalListenedMs: number
  totalPlays: number
  hourlyMs: number[] // 24 hours (0..23)
  dailyMs: Record<string, number> // YYYY-MM-DD -> ms
  sources: Record<string, number> // Spotify / Brave / Apple Music -> ms
  tracks: Record<string, TrackStatEntry>
}

export interface MediaSessionInfo {
  appId: string
  sourceApp: string
  title: string
  artist: string
  isPlaying: boolean
  isActive: boolean
}

export interface TrackInfo {
  id: string
  title: string
  artist: string
  album: string
  coverDataUrl: string | null
  durationMs: number
  positionMs: number
  lastUpdatedAt: number
  isPlaying: boolean
  sourceApp: string
  palette: [string, string, string, string]
}

export interface AudioMetrics {
  bass: number // 0..1
  mid: number // 0..1
  high: number // 0..1
  energy: number // 0..1
  beat: boolean
  drop: boolean // true on chorus/energy surge
  mood?: 'chill' | 'groove' | 'hype'
  bars: number[] // 24 frequency bars 0..1
}

export interface SavedLyricQuote {
  id: string
  text: string
  romanized?: string | null
  translation?: string | null
  title: string
  artist: string
  coverDataUrl: string | null
  palette: [string, string, string, string]
  timestampMs: number
  savedAt: number
}

export interface LyricWord {
  text: string
  startMs: number
  endMs: number
}

export interface LyricLine {
  startMs: number
  endMs: number
  text: string
  bgVocal?: string | null
  romanized?: string | null
  translation?: string | null
  words: LyricWord[]
}

export interface LyricsPayload {
  trackId: string
  provider: string
  isWordSynced: boolean
  isEstimated: boolean
  lines: LyricLine[]
}

export type MediaCommand = 'playPause' | 'next' | 'previous' | 'seek'

export const IPC_CHANNELS = {
  GET_SETTINGS: 'aura:get-settings',
  UPDATE_SETTINGS: 'aura:update-settings',
  RESET_SETTINGS: 'aura:reset-settings',
  SETTINGS_CHANGED: 'aura:settings-changed',
  GET_DISPLAYS: 'aura:get-displays',
  GET_TRACK: 'aura:get-track',
  TRACK_CHANGED: 'aura:track-changed',
  GET_MEDIA_SESSIONS: 'aura:get-media-sessions',
  MEDIA_SESSIONS_CHANGED: 'aura:media-sessions-changed',
  SET_PREFERRED_SOURCE: 'aura:set-preferred-source',
  MEDIA_COMMAND: 'aura:media-command',
  GET_LYRICS: 'aura:get-lyrics',
  LYRICS_CHANGED: 'aura:lyrics-changed',
  AUDIO_METRICS: 'aura:audio-metrics',
  SEND_AUDIO_METRICS: 'aura:send-audio-metrics',
  WINDOW_CONTROL: 'aura:window-control',
  SET_ISLAND_INTERACTIVE: 'aura:set-island-interactive',
  OPEN_STUDIO: 'aura:open-studio',
  SET_LYRICS_LOCKED: 'aura:set-lyrics-locked',
  TOGGLE_MINIMIZE_ALL: 'aura:toggle-minimize-all',
  SET_STUDIO_COMPACT: 'aura:set-studio-compact',
  TOGGLE_STANDBY: 'aura:toggle-standby',
  TOGGLE_LOCKSCREEN: 'aura:toggle-lockscreen',
  UNLOCK_LOCKSCREEN: 'aura:unlock-lockscreen',
  SET_SLEEP_TIMER: 'aura:set-sleep-timer',
  EXPORT_LYRIC_CARD: 'aura:export-lyric-card',
  EXPORT_REEL_VIDEO: 'aura:export-reel-video',
  QUIT_APP: 'aura:quit-app',
  GET_STATS: 'aura:get-stats',
  CLEAR_STATS: 'aura:clear-stats',
  OPEN_KARAOKE_SEARCH: 'aura:open-karaoke-search',
  SET_VINYL_LOCKED: 'aura:set-vinyl-locked',
  IMPORT_MANUAL_LRC: 'aura:import-manual-lrc',
  GET_LOCAL_URLS: 'aura:get-local-urls',
  CHECK_UPDATES: 'aura:check-updates',
  GET_SCREEN_PALETTE: 'aura:get-screen-palette',
  SCREEN_PALETTE_CHANGED: 'aura:screen-palette-changed',
  ISLAND_FORCE_COLLAPSE: 'aura:island-force-collapse'
} as const
