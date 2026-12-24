import { useEffect, useState } from 'react'
import {
  AuraSettings,
  AudioMetrics,
  DEFAULT_SETTINGS,
  DisplayInfo,
  LyricsPayload,
  MediaSessionInfo,
  TrackInfo
} from '@shared/types'

export function useAuraSettings() {
  const [settings, setSettings] = useState<AuraSettings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    window.aura?.getSettings().then((s) => {
      if (active) {
        setSettings(s)
        setLoaded(true)
      }
    })
    const unsub = window.aura?.onSettingsChanged((s) => setSettings(s))
    return () => {
      active = false
      unsub?.()
    }
  }, [])

  const updateSettings = async (patch: Partial<AuraSettings>) => {
    const next = await window.aura?.updateSettings(patch)
    if (next) setSettings(next)
  }

  const resetSettings = async () => {
    const next = await window.aura?.resetSettings()
    if (next) setSettings(next)
  }

  return { settings, loaded, updateSettings, resetSettings }
}

export function useAuraTrack() {
  const [track, setTrack] = useState<TrackInfo | null>(null)

  useEffect(() => {
    let active = true
    window.aura?.getTrack().then((t) => {
      if (active) setTrack(t)
    })
    const unsub = window.aura?.onTrackChanged((t) => setTrack(t))
    return () => {
      active = false
      unsub?.()
    }
  }, [])

  return track
}

export function useAuraMediaSessions() {
  const [data, setData] = useState<{ sessions: MediaSessionInfo[]; preferredAppId: string }>({
    sessions: [],
    preferredAppId: ''
  })

  useEffect(() => {
    let active = true
    window.aura?.getMediaSessions().then((res) => {
      if (active && res) setData(res)
    })
    const unsub = window.aura?.onMediaSessionsChanged((res) => {
      if (res) setData(res)
    })
    return () => {
      active = false
      unsub?.()
    }
  }, [])

  const selectSource = async (appId: string) => {
    const res = await window.aura?.setPreferredSource(appId)
    if (res) setData(res)
  }

  return { ...data, selectSource }
}

export function useAuraLyrics() {
  const [lyrics, setLyrics] = useState<LyricsPayload | null>(null)

  useEffect(() => {
    let active = true
    window.aura?.getLyrics().then((l) => {
      if (active) setLyrics(l)
    })
    const unsub = window.aura?.onLyricsChanged((l) => setLyrics(l))
    return () => {
      active = false
      unsub?.()
    }
  }, [])

  return lyrics
}

export function useAuraAudio() {
  const [audio, setAudio] = useState<AudioMetrics>({
    bass: 0,
    mid: 0,
    high: 0,
    energy: 0,
    beat: false,
    drop: false,
    bars: new Array(24).fill(0)
  })

  useEffect(() => {
    const unsub = window.aura?.onAudioMetrics((m) => setAudio(m))
    return () => unsub?.()
  }, [])

  return audio
}

export function useAuraDisplays() {
  const [displays, setDisplays] = useState<DisplayInfo[]>([])

  useEffect(() => {
    window.aura?.getDisplays().then(setDisplays)
  }, [])

  return displays
}

export function useAuraScreenPalette(): [string, string, string, string] {
  const [palette, setPalette] = useState<[string, string, string, string]>([
    '#38BDF8',
    '#818CF8',
    '#C084FC',
    '#F472B6'
  ])

  useEffect(() => {
    let active = true
    window.aura?.getScreenPalette().then((p) => {
      if (active && p) setPalette(p)
    })
    const unsub = window.aura?.onScreenPaletteChanged((p) => setPalette(p))
    return () => {
      active = false
      unsub?.()
    }
  }, [])

  return palette
}

/**
 * Returns the active 4-color palette across Glow, Lyrics, Island, Studio & Widgets:
 * - 'screen': live real-time desktop/background Ambilight colors
 * - 'album': OKLCH palette extracted from current album cover
 * - 'custom': user-picked HSV color wheel palette
 */
export function useActivePalette(
  settings: AuraSettings,
  track: TrackInfo | null
): [string, string, string, string] {
  const screenPalette = useAuraScreenPalette()
  if (settings.glow.colorMode === 'hybrid') {
    const album = track?.palette ?? settings.glow.customColors
    // Blend 2 rich Album Cover colors + 2 live Desktop/Screen Ambilight colors
    return [album[0], screenPalette[0], album[1], screenPalette[1]]
  }
  if (settings.glow.colorMode === 'screen') return screenPalette
  if (settings.glow.colorMode === 'album' && track?.palette) return track.palette
  return settings.glow.customColors
}
