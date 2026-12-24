import React, { useEffect, useState } from 'react'
import { Tv, Play, Pause, SkipBack, SkipForward, Layers, Sparkles, RefreshCw, Power } from 'lucide-react'

interface TvSettings {
  mode: 'standalone' | 'mirror'
  laptopIp: string
  glowEnabled: boolean
  glowStyle: string
  glowLayout: string
  glowThickness: string
  lyricsEnabled: boolean
  lyricTheme: string
  lyricSize: string
  cinemaMode: boolean
  vinylSpin: boolean
  showRomanized: boolean
  showTranslation: boolean
  floatingOverlay: boolean
  tvIslandEnabled: boolean
}

interface TvStatus {
  deviceName?: string
  version?: string
  settings?: TvSettings
  track?: {
    title: string
    artist: string
    sourceApp: string
    isPlaying: boolean
  }
}

const TV_GLOW_STYLES = [
  { id: 'plasma-flame', label: 'Plasma' },
  { id: 'orbital-comet', label: 'Circular LED' },
  { id: 'jarvis-adaptive', label: 'J.A.R.V.I.S.' },
  { id: 'radar-sweep', label: 'Radar' },
  { id: 'apple-ambient', label: 'Apple Ambient' },
  { id: 'aurora-flow', label: 'Aurora' },
  { id: 'cyber-scanner', label: 'Laser' },
  { id: 'neon-pulse', label: 'Neon' },
  { id: 'vinyl-warmth', label: 'Vinyl' },
  { id: 'minimal-whisper', label: 'Whisper' }
]

const TV_LAYOUTS = [
  { id: 'full-border', label: 'Full Border' },
  { id: 'top-bottom', label: 'Top & Bottom' },
  { id: 'bottom-horizon', label: 'Horizon' },
  { id: 'corner-orbs', label: 'Corners' }
]

const TV_LYRIC_THEMES = [
  { id: 'apple-fluid', label: 'Apple Fluid' },
  { id: 'karaoke-pill', label: 'Karaoke Pill' },
  { id: 'cinema-subtitle', label: 'Cinema Bar' },
  { id: 'editorial-serif', label: 'Editorial Serif' }
]

export function AuraConnectPanel(): React.ReactElement {
  const [tvIp, setTvIp] = useState<string>(() => localStorage.getItem('aura_connect_tv_ip') || '192.168.100.4')
  const [status, setStatus] = useState<TvStatus | null>(null)
  const [connected, setConnected] = useState(false)
  const [checking, setChecking] = useState(false)

  const baseUrl = `http://${tvIp.trim()}:3848`

  const pollTv = async () => {
    if (!tvIp.trim()) return
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), 1600)
      const res = await fetch(`${baseUrl}/api/tv/status`, { signal: controller.signal })
      clearTimeout(t)
      if (res.ok) {
        const data = (await res.json()) as TvStatus
        setStatus(data)
        setConnected(true)
        localStorage.setItem('aura_connect_tv_ip', tvIp.trim())
        return
      }
    } catch {
      // TV offline or app closed
    }
    setConnected(false)
  }

  useEffect(() => {
    pollTv()
    const id = setInterval(pollTv, 3000)
    return () => clearInterval(id)
  }, [tvIp])

  const updateTv = async (patch: Partial<TvSettings>) => {
    try {
      const res = await fetch(`${baseUrl}/api/tv/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      })
      if (res.ok) {
        const updated = (await res.json()) as TvSettings
        setStatus((prev) => (prev ? { ...prev, settings: updated } : { settings: updated }))
      }
    } catch {
      setConnected(false)
    }
  }

  const sendTvCmd = async (type: 'playPause' | 'next' | 'previous' | 'openStage' | 'powerOff') => {
    try {
      await fetch(`${baseUrl}/api/tv/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type })
      })
      setTimeout(pollTv, 300)
    } catch {
      setConnected(false)
    }
  }

  const s = status?.settings

  return (
    <div className="liquid-card rounded-[16px] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
              connected
                ? 'bg-[#30D158]/20 border-[#30D158]/50 text-[#30D158]'
                : 'bg-white/[0.06] border-white/10 text-white/50'
            }`}
          >
            <Tv className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-white/95 flex items-center gap-2">
              Aura Connect — Connect to a Device
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  connected ? 'bg-[#30D158]/20 text-[#30D158]' : 'bg-white/10 text-white/45'
                }`}
              >
                {connected ? status?.deviceName || 'TCL TV Connected' : 'TV Offline'}
              </span>
            </div>
            <div className="text-[11.5px] text-white/50">
              Control your TCL TV&apos;s standalone glow, lyrics, floating overlay &amp; playback live over Wi-Fi
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={tvIp}
            onChange={(e) => setTvIp(e.target.value)}
            placeholder="192.168.100.4"
            className="w-32 px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 text-[11.5px] font-mono text-white outline-none focus:border-[#5AC8FA]"
          />
          <button
            onClick={async () => {
              setChecking(true)
              await pollTv()
              setChecking(false)
            }}
            title="Refresh TV Connection"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          </button>
          {connected && (
            <button
              onClick={() => sendTvCmd('powerOff')}
              title="Turn Off aura kpd & Overlay on TCL TV"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF3B30]/20 hover:bg-[#FF3B30]/35 border border-[#FF3B30]/45 text-[#FF6961] text-[11px] font-semibold transition"
            >
              <Power className="w-3 h-3" /> Off
            </button>
          )}
        </div>
      </div>

      {connected && s && (
        <div className="pt-2 border-t border-white/[0.08] space-y-3">
          {/* Live TV Playback Bar */}
          <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-black/30 border border-white/[0.07]">
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-white truncate">
                {status?.track ? status.track.title : 'Ready on TCL TV'}
              </div>
              <div className="text-[11px] text-white/50 truncate">
                {status?.track
                  ? `${status.track.artist} · ${status.track.sourceApp}`
                  : 'Play Spotify TV / YouTube TV or mirror laptop'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => sendTvCmd('previous')}
                className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center text-white/80"
              >
                <SkipBack className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                onClick={() => sendTvCmd('playPause')}
                className="w-8 h-8 rounded-full bg-white text-black hover:scale-105 flex items-center justify-center transition"
              >
                {status?.track?.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={() => sendTvCmd('next')}
                className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center text-white/80"
              >
                <SkipForward className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </div>

          {/* TV Mode, Overlay, Island & Lyric Quick Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => updateTv({ mode: s.mode === 'mirror' ? 'standalone' : 'mirror' })}
              className={`px-3 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.mode === 'standalone'
                  ? 'bg-[#0A84FF] border-[#5AC8FA] text-white'
                  : 'bg-[#BF5AF2]/30 border-[#BF5AF2] text-white'
              }`}
            >
              {s.mode === 'standalone' ? 'Mode: Standalone TV' : 'Mode: Mirror Laptop'}
            </button>

            <button
              onClick={() => updateTv({ floatingOverlay: !s.floatingOverlay })}
              className={`px-3 py-1.5 rounded-xl text-[11.5px] font-semibold border transition inline-flex items-center gap-1.5 ${
                s.floatingOverlay
                  ? 'bg-[#30D158]/25 border-[#30D158]/70 text-[#30D158]'
                  : 'bg-white/[0.06] border-white/10 text-white/75 hover:bg-white/[0.12]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Floating Overlay {s.floatingOverlay ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={() => updateTv({ tvIslandEnabled: !s.tvIslandEnabled })}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.tvIslandEnabled
                  ? 'bg-white/[0.16] border-white/25 text-white'
                  : 'bg-white/[0.05] border-white/10 text-white/45'
              }`}
            >
              TV Island {s.tvIslandEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={() => updateTv({ glowEnabled: !s.glowEnabled })}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.glowEnabled
                  ? 'bg-white/[0.16] border-white/25 text-white'
                  : 'bg-white/[0.05] border-white/10 text-white/45'
              }`}
            >
              Glow {s.glowEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={() => updateTv({ cinemaMode: !s.cinemaMode })}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.cinemaMode
                  ? 'bg-white/[0.16] border-white/25 text-white'
                  : 'bg-white/[0.05] border-white/10 text-white/55'
              }`}
            >
              Cinema
            </button>

            <button
              onClick={() => updateTv({ showRomanized: !s.showRomanized })}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.showRomanized
                  ? 'bg-[#38BDF8]/20 border-[#38BDF8]/60 text-[#38BDF8]'
                  : 'bg-white/[0.05] border-white/10 text-white/55'
              }`}
            >
              Romaji
            </button>

            <button
              onClick={() => updateTv({ showTranslation: !s.showTranslation })}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition ${
                s.showTranslation
                  ? 'bg-[#FDE68A]/20 border-[#FDE68A]/60 text-[#FDE68A]'
                  : 'bg-white/[0.05] border-white/10 text-white/55'
              }`}
            >
              Translate
            </button>
          </div>

          {/* 10 TV Glow Style Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-white/45 mr-1 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Glow:
            </span>
            {TV_GLOW_STYLES.map((gs) => (
              <button
                key={gs.id}
                onClick={() => updateTv({ glowEnabled: true, glowStyle: gs.id })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                  s.glowStyle === gs.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/[0.05] border-white/10 text-white/70 hover:bg-white/[0.12]'
                }`}
              >
                {gs.label}
              </button>
            ))}
          </div>

          {/* 4 Layouts + 4 Lyric Themes */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-white/45 mr-1">Layout:</span>
            {TV_LAYOUTS.map((l) => (
              <button
                key={l.id}
                onClick={() => updateTv({ glowLayout: l.id })}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition ${
                  (s.glowLayout || 'full-border') === l.id
                    ? 'bg-[#0A84FF]/35 border-[#5AC8FA] text-white'
                    : 'bg-white/[0.04] border-white/10 text-white/65 hover:bg-white/[0.10]'
                }`}
              >
                {l.label}
              </button>
            ))}
            <span className="text-[11px] text-white/45 ml-2 mr-1">Lyrics:</span>
            {TV_LYRIC_THEMES.map((lt) => (
              <button
                key={lt.id}
                onClick={() => updateTv({ lyricsEnabled: true, lyricTheme: lt.id })}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition ${
                  (s.lyricTheme || 'apple-fluid') === lt.id
                    ? 'bg-[#0A84FF]/35 border-[#5AC8FA] text-white'
                    : 'bg-white/[0.04] border-white/10 text-white/65 hover:bg-white/[0.10]'
                }`}
              >
                {lt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
