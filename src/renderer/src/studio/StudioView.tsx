import React, { useState } from 'react'
import {
  Monitor,
  Lock,
  Unlock,
  RotateCcw,
  Gamepad2,
  Keyboard,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Minimize2,
  Wifi,
  BatteryCharging,
  Languages,
  Power,
  Radio,
  Copy,
  Check,
  Plus,
  Download,
  Upload,
  Smartphone,
  SlidersHorizontal,
  Filter,
  Sun,
  Heart,
  Trash2,
  Moon,
  Sparkles
} from 'lucide-react'
import {
  Headphones,
  Lightbulb,
  Message,
  MusicNote2,
  ToggleLeft,
  Laptop,
  Eye,
  Lock as JiggLock,
  WeatherMoon,
  Trophy
} from 'jiggicons-react'
import {
  ArtworkMode,
  AuraShortcuts,
  GlowAnimationMode,
  GlowLayout,
  GlowStyle,
  ListeningStats,
  LyricsFont,
  LyricsStyle,
  ThemeMode,
  UserCustomPreset,
  VinylWidgetStyle
} from '@shared/types'
import { AURA_PRESETS } from '@shared/presets'
import { ISLAND_THEMES } from '../island/islandThemes'
import { ColorWheelPicker } from './ColorWheelPicker'
import { WrappedDashboard } from './WrappedDashboard'
import { OnboardingModal } from './OnboardingModal'
import { AuraConnectPanel } from './AuraConnectPanel'
import {
  useActivePalette,
  useAuraAudio,
  useAuraDisplays,
  useAuraLyrics,
  useAuraMediaSessions,
  useAuraSettings,
  useAuraTrack
} from '../shared/useAuraState'

type TabId = 'overview' | 'glow' | 'lyrics' | 'island' | 'vault' | 'stats' | 'system'

function AppleToggle({
  checked,
  onChange
}: {
  checked: boolean
  onChange: (val: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked
          ? 'bg-gradient-to-r from-[#0A84FF] to-[#5E5CE6]'
          : 'bg-white/15 hover:bg-white/20'
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-md transition-transform duration-200 ${
          checked ? 'translate-x-[21px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  )
}

function SettingRow({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 border-b border-white/[0.07] last:border-b-0">
      <div className="min-w-0">
        <div className="text-[13.5px] font-medium text-white/95">{title}</div>
        {description && <div className="text-[12px] text-white/50 mt-0.5">{description}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function StudioView(): React.ReactElement {
  const { settings, updateSettings, resetSettings } = useAuraSettings()
  const track = useAuraTrack()
  const lyrics = useAuraLyrics()
  const audio = useAuraAudio()
  const displays = useAuraDisplays()
  const { sessions, preferredAppId, selectSource } = useAuraMediaSessions()
  const [tab, setTab] = useState<TabId>('overview')
  const [stats, setStats] = useState<ListeningStats | null>(null)
  const [copiedObs, setCopiedObs] = useState(false)
  const [localUrls, setLocalUrls] = useState<{ obsUrl: string; remoteUrl: string; lanIp: string } | null>(null)
  const [customPresetName, setCustomPresetName] = useState('')
  const [showLrcPaste, setShowLrcPaste] = useState(false)
  const [lrcDraft, setLrcDraft] = useState('')
  const [lrcStatus, setLrcStatus] = useState<string | null>(null)
  const [recordingShortcut, setRecordingShortcut] = useState<keyof AuraShortcuts | null>(null)
  const [systemPrefersLight, setSystemPrefersLight] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false
  )

  React.useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!mq) return
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersLight(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  React.useEffect(() => {
    if (tab === 'stats') {
      window.aura?.getStats().then(setStats)
    }
    if (tab === 'system') {
      window.aura?.getLocalUrls().then(setLocalUrls)
    }
  }, [tab, settings.obs.port])

  // Live Custom Hotkey Recorder listener
  React.useEffect(() => {
    if (!recordingShortcut) return
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') {
        setRecordingShortcut(null)
        return
      }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
      const parts: string[] = []
      if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl')
      if (e.shiftKey) parts.push('Shift')
      if (e.altKey) parts.push('Alt')
      const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key
      parts.push(keyName)
      const accel = parts.join('+')
      updateSettings({
        shortcuts: { ...settings.shortcuts, [recordingShortcut]: accel }
      })
      setRecordingShortcut(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [recordingShortcut, settings.shortcuts])

  const isLightTheme =
    settings.general.theme === 'light' ||
    (settings.general.theme === 'auto' && systemPrefersLight)

  const palette = useActivePalette(settings, track)

  const currentSongOffset =
    track && settings.lyrics.perSongOffsets?.[track.id] !== undefined
      ? settings.lyrics.perSongOffsets[track.id]
      : settings.lyrics.offsetMs

  const setSongOffset = (nextOffset: number) => {
    if (track) {
      updateSettings({
        lyrics: {
          ...settings.lyrics,
          perSongOffsets: { ...settings.lyrics.perSongOffsets, [track.id]: nextOffset }
        }
      })
    } else {
      updateSettings({ lyrics: { ...settings.lyrics, offsetMs: nextOffset } })
    }
  }

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <Headphones variant="duotone" size={17} sound volume={0.25} />
    },
    {
      id: 'glow',
      label: 'Edge Glow',
      icon: <Lightbulb variant="duotone" size={17} sound volume={0.25} />
    },
    {
      id: 'lyrics',
      label: 'Live Lyrics',
      icon: <Message variant="duotone" size={17} sound volume={0.25} />
    },
    {
      id: 'island',
      label: 'Island & Widgets',
      icon: <MusicNote2 variant="duotone" size={17} sound volume={0.25} />
    },
    {
      id: 'vault',
      label: 'Lyric Vault',
      icon: <Heart className="w-[16px] h-[16px]" />
    },
    {
      id: 'stats',
      label: 'Wrapped Stats',
      icon: <Trophy variant="duotone" size={17} sound volume={0.25} />
    },
    {
      id: 'system',
      label: 'System & RGB',
      icon: <ToggleLeft variant="duotone" size={17} sound volume={0.25} />
    }
  ]

  const sleepMinsLeft = settings.general.sleepTimerEndAt
    ? Math.max(0, Math.ceil((settings.general.sleepTimerEndAt - Date.now()) / 60000))
    : 0

  return (
    <div className={`w-full h-full p-2.5 flex ${isLightTheme ? 'theme-light' : ''}`}>
      {!settings.general.onboardingCompleted && (
        <OnboardingModal
          onSelectPreset={(preset) =>
            updateSettings({
              glow: { ...settings.glow, ...preset.patch.glow },
              lyrics: { ...settings.lyrics, ...preset.patch.lyrics },
              island: { ...settings.island, ...preset.patch.island }
            })
          }
          onComplete={() =>
            updateSettings({
              general: { ...settings.general, onboardingCompleted: true }
            })
          }
        />
      )}
      <div className="liquid-glass relative w-full h-full rounded-[22px] overflow-hidden flex text-white">
        {/* Ambient album tint */}
        <div
          className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full opacity-20 blur-[90px] transition-colors duration-1000"
          style={{ background: palette[0] }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full opacity-20 blur-[100px] transition-colors duration-1000"
          style={{ background: palette[1] }}
        />

        {/* Sidebar */}
        <aside className="relative z-10 w-[228px] shrink-0 bg-black/25 border-r border-white/[0.08] flex flex-col justify-between p-4">
          <div>
            <div className="drag-region flex items-center justify-between mb-6 pt-0.5">
              <div className="no-drag flex items-center gap-2">
                <button
                  onClick={() => window.aura?.windowControl('close')}
                  title="Hide to Tray"
                  className="w-3 h-3 rounded-full bg-[#FF5F57] hover:brightness-110 transition"
                />
                <button
                  onClick={() => window.aura?.windowControl('minimize')}
                  title="Minimize"
                  className="w-3 h-3 rounded-full bg-[#FEBC2E] hover:brightness-110 transition"
                />
                <button
                  onClick={() => window.aura?.windowControl('maximize')}
                  title="Maximize"
                  className="w-3 h-3 rounded-full bg-[#28C840] hover:brightness-110 transition"
                />
              </div>
              <span className="text-[11px] font-semibold tracking-wider uppercase text-white/35">
                Aura v4.0
              </span>
            </div>

            <div className="flex items-center gap-2.5 px-2 mb-5">
              <div
                className="w-8 h-8 rounded-[10px] flex items-center justify-center shadow-lg border border-white/20"
                style={{
                  background: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})`
                }}
              >
                <MusicNote2 variant="solid" size={17} sound volume={0.25} className="text-white" />
              </div>
              <div>
                <div className="text-[15px] font-semibold tracking-tight leading-none">Aura</div>
                <div className="text-[11px] text-white/45 mt-1">Flagship Music Suite</div>
              </div>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                        : 'text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className={active ? 'text-[#5AC8FA]' : 'text-white/45'}>{item.icon}</span>
                    {item.label}
                  </button>
                )
              })}
            </nav>

            {/* Quick StandBy & Lock Screen Launch */}
            <div className="mt-4 space-y-1.5">
              <button
                onClick={() => window.aura?.toggleStandby()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[11px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-[12.5px] font-medium text-white transition"
              >
                <Laptop variant="duotone" size={16} sound volume={0.25} className="text-[#5AC8FA]" />
                StandBy Poster Mode
              </button>
              <button
                onClick={() => window.aura?.toggleLockScreen()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[11px] bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-[12.5px] font-medium text-white/90 transition"
              >
                <Lock className="w-3.5 h-3.5 text-[#A78BFA]" />
                Aura Lock Screen
              </button>
            </div>
          </div>

          {/* Mini Now Playing Card */}
          <div className="liquid-card rounded-[14px] p-3">
            <div className="flex items-center gap-2.5">
              {track?.coverDataUrl ? (
                <img
                  src={track.coverDataUrl}
                  alt={track.title}
                  className="w-10 h-10 rounded-[8px] object-cover shadow"
                />
              ) : (
                <div className="w-10 h-10 rounded-[8px] bg-white/10 flex items-center justify-center">
                  <MusicNote2 variant="duotone" size={18} className="text-white/50" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium truncate text-white/95">
                  {track ? track.title : 'Waiting for music…'}
                </div>
                <div className="text-[11px] truncate text-white/50">
                  {track ? track.artist : 'Play Spotify, Apple Music, or YouTube'}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-4 mt-2.5 pt-2 border-t border-white/[0.07]">
              <button
                onClick={() => window.aura?.sendMediaCommand('previous')}
                className="text-white/60 hover:text-white transition"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => window.aura?.sendMediaCommand('playPause')}
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
              >
                {track?.isPlaying ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <Play className="w-3 h-3 ml-0.5" />
                )}
              </button>
              <button
                onClick={() => window.aura?.sendMediaCommand('next')}
                className="text-white/60 hover:text-white transition"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="relative z-10 flex-1 flex flex-col min-w-0">
          <header className="drag-region h-14 px-6 flex items-center justify-between border-b border-white/[0.07] shrink-0">
            <h1 className="text-[17px] font-semibold tracking-tight">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <div className="no-drag flex items-center gap-2 text-[11.5px] text-white/60">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.09]">
                <span
                  className="w-1.5 h-1.5 rounded-full transition-transform duration-100"
                  style={{
                    background: audio.energy > 0.02 ? '#30D158' : '#FF9F0A',
                    transform: `scale(${1 + audio.bass * 0.9})`
                  }}
                />
                {audio.energy > 0.02 ? 'Audio Live' : 'Idle'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.09]">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    lyrics && lyrics.lines.length > 0 ? 'bg-[#5AC8FA]' : 'bg-white/30'
                  }`}
                />
                {lyrics && lyrics.lines.length > 0 ? `${lyrics.lines.length} lines` : 'No lyrics'}
              </span>
              <button
                onClick={() => window.aura?.setStudioCompact(true)}
                title="Close Settings and keep Dynamic Island + overlays active"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-white/85 font-medium transition"
              >
                <Minimize2 className="w-3 h-3" /> Collapse to Island
              </button>
              <button
                onClick={() => window.aura?.toggleMinimizeAll()}
                title="Shrink Dynamic Island into the tiny top tab (keeps Glow & Lyrics on)"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium transition ${
                  settings.general.allMinimized
                    ? 'bg-[#0A84FF]/25 border-[#0A84FF]/60 text-white'
                    : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/[0.12] text-white/85'
                }`}
              >
                <Eye variant="duotone" size={14} sound volume={0.25} />
                {settings.general.allMinimized ? 'Restore Island' : 'Compact Tab'}
              </button>
              <button
                onClick={() => window.aura?.quitApp()}
                title="Close all overlays and completely exit Aura"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/[0.14] hover:bg-red-500/[0.28] border border-red-400/25 hover:border-red-400/50 text-red-200 hover:text-white font-medium transition"
              >
                <Power className="w-3 h-3" /> Quit
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {tab === 'overview' && (
              <>
                {/* Apple Music Blurred Album Art Hero */}
                <div className="relative h-48 rounded-[20px] overflow-hidden border border-white/[0.12] bg-[#0B0B0F] flex flex-col items-center justify-between p-4 shadow-2xl">
                  {track?.coverDataUrl && (
                    <img
                      src={track.coverDataUrl}
                      alt=""
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-[42px] opacity-40 saturate-150 transition-all duration-1000"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/75" />

                  {settings.glow.enabled && (
                    <div
                      className="pointer-events-none absolute inset-0 rounded-[20px] transition-all duration-700"
                      style={{
                        boxShadow: `inset 0 0 ${Math.round(settings.glow.thickness * 0.9)}px ${palette[0]}99, inset 0 0 ${Math.round(settings.glow.thickness * 1.4)}px ${palette[1]}66`,
                        opacity: settings.glow.opacity
                      }}
                    />
                  )}

                  <div
                    className={`relative z-10 px-3.5 py-1.5 rounded-full bg-black/95 border border-white/15 flex items-center gap-2.5 shadow-2xl transition-opacity ${
                      settings.island.enabled ? 'opacity-100' : 'opacity-25'
                    }`}
                  >
                    {track?.coverDataUrl ? (
                      <img
                        src={track.coverDataUrl}
                        alt=""
                        className="w-4 h-4 rounded-[4px] object-cover"
                      />
                    ) : (
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${palette[0]}, ${palette[2]})`
                        }}
                      />
                    )}
                    <span className="text-[11.5px] font-medium text-white/95 max-w-[260px] truncate">
                      {track ? `${track.title} — ${track.artist}` : 'Dynamic Island Ready'}
                    </span>
                    <div className="flex items-end gap-[2px] h-3">
                      {[0, 3, 7, 11].map((barIdx, i) => {
                        const h = track?.isPlaying
                          ? Math.max(25, Math.round((audio.bars[barIdx] ?? 0.5) * 100))
                          : [45, 85, 55, 70][i]
                        return (
                          <span
                            key={i}
                            className="w-[2.5px] rounded-full transition-all duration-150"
                            style={{ height: `${h}%`, background: palette[i % palette.length] }}
                          />
                        )
                      })}
                    </div>
                  </div>

                  <div
                    className={`relative z-10 text-center transition-opacity ${
                      settings.lyrics.enabled ? 'opacity-100' : 'opacity-25'
                    }`}
                  >
                    <div className="text-[21px] font-bold tracking-tight drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
                      <span className="text-white">Feel the </span>
                      <span
                        className="text-white"
                        style={{ filter: `drop-shadow(0 0 14px ${palette[0]})` }}
                      >
                        rhythm
                      </span>
                      <span className="text-white/35"> across your screen</span>
                    </div>
                    <div className="text-[11px] text-white/55 mt-0.5">
                      {track
                        ? `OKLCH palette matched from “${track.title}”`
                        : 'Play any song to sync OKLCH album colors automatically'}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 border border-white/10">
                    {palette.map((c, idx) => (
                      <span
                        key={idx}
                        className="w-3.5 h-3.5 rounded-full border border-white/30 shadow-sm transition-colors duration-700"
                        style={{ background: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                {/* Master Toggles */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="liquid-card rounded-[15px] p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Lightbulb variant="duotone" size={18} sound volume={0.25} className="text-[#FF9F0A]" />
                      <div className="text-[13px] font-semibold">Edge Glow</div>
                    </div>
                    <AppleToggle
                      checked={settings.glow.enabled}
                      onChange={(v) => updateSettings({ glow: { ...settings.glow, enabled: v } })}
                    />
                  </div>
                  <div className="liquid-card rounded-[15px] p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Message variant="duotone" size={18} sound volume={0.25} className="text-[#5AC8FA]" />
                      <div className="text-[13px] font-semibold">Live Lyrics</div>
                    </div>
                    <AppleToggle
                      checked={settings.lyrics.enabled}
                      onChange={(v) =>
                        updateSettings({ lyrics: { ...settings.lyrics, enabled: v } })
                      }
                    />
                  </div>
                  <div className="liquid-card rounded-[15px] p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <MusicNote2 variant="duotone" size={18} sound volume={0.25} className="text-[#BF5AF2]" />
                      <div className="text-[13px] font-semibold">Island</div>
                    </div>
                    <AppleToggle
                      checked={settings.island.enabled}
                      onChange={(v) =>
                        updateSettings({ island: { ...settings.island, enabled: v } })
                      }
                    />
                  </div>
                </div>

                {/* Active Streaming App Switcher (Spotify, YouTube, Apple Music, iTunes…) */}
                <div className="liquid-card rounded-[16px] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[13px] font-semibold text-white/95">
                        Active Streaming Source
                      </div>
                      <div className="text-[11.5px] text-white/50">
                        {preferredAppId
                          ? 'Pinned to your chosen app — other browser tabs won’t hijack Aura'
                          : 'Automatically follows whichever app is playing, or click to lock one'}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/65">
                      {sessions.length} detected
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => selectSource('')}
                      className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition ${
                        !preferredAppId
                          ? 'bg-[#0A84FF] border-[#5AC8FA] text-white shadow'
                          : 'bg-white/[0.05] border-white/10 text-white/70 hover:bg-white/[0.12]'
                      }`}
                    >
                      Auto (Active)
                    </button>
                    {sessions.map((s) => {
                      const isPinned = preferredAppId === s.appId
                      return (
                        <button
                          key={s.appId}
                          onClick={() => selectSource(s.appId)}
                          className={`px-3 py-1.5 rounded-xl text-left border transition flex items-center gap-2 max-w-[230px] ${
                            isPinned
                              ? 'bg-[#0A84FF] border-[#5AC8FA] text-white shadow'
                              : s.isActive
                                ? 'bg-white/[0.12] border-white/25 text-white'
                                : 'bg-white/[0.05] border-white/10 text-white/75 hover:bg-white/[0.10]'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              s.isPlaying ? 'bg-[#30D158] shadow-[0_0_8px_#30D158]' : 'bg-white/30'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold leading-tight truncate">
                              {s.sourceApp}
                            </div>
                            <div className="text-[10.5px] opacity-65 truncate">
                              {s.title}
                              {s.artist ? ` · ${s.artist}` : ''}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Aura Connect — Connect to a Device (Live TCL TV Control) */}
                <AuraConnectPanel />

                {/* 1-Click Curated Presets */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    1-Click Studio Presets
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {AURA_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() =>
                          updateSettings({
                            glow: { ...settings.glow, ...preset.patch.glow },
                            lyrics: { ...settings.lyrics, ...preset.patch.lyrics },
                            island: { ...settings.island, ...preset.patch.island }
                          })
                        }
                        className="group text-left p-3.5 rounded-[15px] bg-white/[0.045] hover:bg-white/[0.1] border border-white/[0.09] hover:border-white/20 transition"
                      >
                        <div className="flex items-center gap-1.5 mb-2">
                          {preset.swatch.map((c, i) => (
                            <span
                              key={i}
                              className="w-3 h-3 rounded-full border border-white/25"
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                        <div className="text-[13px] font-semibold text-white/95">{preset.name}</div>
                        <div className="text-[11px] text-white/50 mt-0.5 leading-snug">
                          {preset.tagline}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom User Presets + .aura.json Share */}
                <div className="liquid-card rounded-[16px] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[12.5px] font-semibold">
                      Your Custom Presets &amp; Sharing (.aura.json)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const blob = new Blob(
                            [
                              JSON.stringify(
                                {
                                  name: customPresetName.trim() || 'My Aura Preset',
                                  glow: settings.glow,
                                  lyrics: settings.lyrics,
                                  island: settings.island
                                },
                                null,
                                2
                              )
                            ],
                            { type: 'application/json' }
                          )
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = 'my-vibe.aura.json'
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium transition"
                      >
                        <Download className="w-3 h-3" /> Export
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium cursor-pointer transition">
                        <Upload className="w-3 h-3" /> Import
                        <input
                          type="file"
                          accept=".json,.aura.json"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            file.text().then((txt) => {
                              try {
                                const parsed = JSON.parse(txt) as Partial<UserCustomPreset>
                                updateSettings({
                                  glow: { ...settings.glow, ...(parsed.glow ?? {}) },
                                  lyrics: { ...settings.lyrics, ...(parsed.lyrics ?? {}) },
                                  island: { ...settings.island, ...(parsed.island ?? {}) }
                                })
                              } catch {
                                // Ignore invalid file
                              }
                            })
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customPresetName}
                      onChange={(e) => setCustomPresetName(e.target.value)}
                      placeholder="Name your current setup (e.g. Late Night Coding)…"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-black/30 border border-white/15 text-[12px] text-white outline-none focus:border-[#5AC8FA]"
                    />
                    <button
                      onClick={() => {
                        const name = customPresetName.trim()
                        if (!name) return
                        const nextPreset: UserCustomPreset = {
                          id: `user-${Date.now()}`,
                          name,
                          swatch: [palette[0], palette[1], palette[2]],
                          glow: settings.glow,
                          lyrics: settings.lyrics,
                          island: settings.island
                        }
                        updateSettings({
                          customPresets: [...(settings.customPresets ?? []), nextPreset]
                        })
                        setCustomPresetName('')
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A84FF] hover:brightness-110 text-white text-[12px] font-semibold transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>

                  {(settings.customPresets ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {settings.customPresets.map((cp) => (
                        <div
                          key={cp.id}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-[12px]"
                        >
                          <button
                            onClick={() =>
                              updateSettings({
                                glow: { ...settings.glow, ...cp.glow },
                                lyrics: { ...settings.lyrics, ...cp.lyrics },
                                island: { ...settings.island, ...cp.island }
                              })
                            }
                            className="inline-flex items-center gap-1.5 font-medium hover:text-[#5AC8FA] transition"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ background: cp.swatch[0] }}
                            />
                            {cp.name}
                          </button>
                          <button
                            onClick={() =>
                              updateSettings({
                                customPresets: settings.customPresets.filter((x) => x.id !== cp.id)
                              })
                            }
                            className="text-white/40 hover:text-red-400 text-[11px]"
                            title="Delete preset"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === 'glow' && (
              <div className="space-y-5">
                {/* Lumn-Grade Animation & Gradient Controls */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Enable Ambient Lighting"
                    description="Click-through WebGL2 GPU lighting across your displays"
                  >
                    <AppleToggle
                      checked={settings.glow.enabled}
                      onChange={(v) => updateSettings({ glow: { ...settings.glow, enabled: v } })}
                    />
                  </SettingRow>
                  <SettingRow
                    title="Animation Mode"
                    description="Choose Music Sync, flowing Default, calm Idle, or No Animation"
                  >
                    <div className="flex bg-black/35 p-1 rounded-[10px] border border-white/10">
                      {(
                        [
                          { id: 'music-sync', label: 'Music Sync' },
                          { id: 'default', label: 'Default' },
                          { id: 'idle', label: 'Idle' },
                          { id: 'static', label: 'No Animation' }
                        ] as { id: GlowAnimationMode; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          onClick={() =>
                            updateSettings({
                              glow: {
                                ...settings.glow,
                                animationMode: m.id,
                                beatReactive: m.id === 'music-sync'
                              }
                            })
                          }
                          className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition ${
                            (settings.glow.animationMode ?? 'music-sync') === m.id
                              ? 'bg-[#0A84FF] text-white shadow'
                              : 'text-white/55 hover:text-white/85'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Gradient Colors"
                    description="Single solid accent, 2-color weighted split, or 4-color liquid mesh"
                  >
                    <div className="flex bg-black/35 p-1 rounded-[10px] border border-white/10">
                      {([1, 2, 4] as const).map((cnt) => (
                        <button
                          key={cnt}
                          onClick={() =>
                            updateSettings({ glow: { ...settings.glow, gradientCount: cnt } })
                          }
                          className={`px-3 py-1 rounded-[7px] text-[11.5px] font-medium transition ${
                            (settings.glow.gradientCount ?? 4) === cnt
                              ? 'bg-white/20 text-white'
                              : 'text-white/55 hover:text-white/85'
                          }`}
                        >
                          {cnt === 1 ? '1 Color' : `${cnt} Colors`}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                </div>

                {/* 6 Lighting Display Layouts (Not just Full Border!) */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Lighting Display Shape (6 Layouts)
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'full-border', name: 'Full Border', desc: 'All 4 monitor edges' },
                        { id: 'top-bottom', name: 'Top & Bottom', desc: 'Cinema horizontal bars' },
                        { id: 'bottom-horizon', name: 'Bottom Horizon', desc: 'Rises from bottom edge' },
                        { id: 'side-pillars', name: 'Side Pillars', desc: 'Left & right bezels only' },
                        { id: 'corner-orbs', name: 'Corner Orbs', desc: '4 ambient corner spotlights' },
                        { id: 'notch-hug', name: 'Notch Hug', desc: 'Glows around Dynamic Island' }
                      ] as { id: GlowLayout; name: string; desc: string }[]
                    ).map((ly) => {
                      const active = (settings.glow.layout ?? 'full-border') === ly.id
                      return (
                        <button
                          key={ly.id}
                          onClick={() =>
                            updateSettings({ glow: { ...settings.glow, layout: ly.id } })
                          }
                          className={`text-left p-3 rounded-[13px] border transition ${
                            active
                              ? 'bg-white/[0.15] border-[#5AC8FA]/75'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-[13px] font-semibold">{ly.name}</div>
                          <div className="text-[11px] text-white/50 mt-0.5">{ly.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 15 Shader Styles (8 Ambient + 7 Moving/Kinetic) */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Lighting Effects (15 GPU Shaders · Ambient &amp; Moving)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'orbital-comet', name: 'Circular LED Chase', desc: 'Twin glowing LED comets racing in a full circle' },
                        { id: 'jarvis-adaptive', name: 'J.A.R.V.I.S. Adaptive', desc: 'Holographic HUD adapted 100% to Album & Screen colors' },
                        { id: 'jarvis-hud', name: 'J.A.R.V.I.S. Classic', desc: 'Original Iron Man Stark cyan & gold holographic HUD' },
                        { id: 'cyber-scanner', name: 'Cyber Laser Scanner', desc: 'Dual laser beams bouncing along monitor bezels' },
                        { id: 'led-marquee', name: 'Chasing LED Strip', desc: 'Addressable RGB pixel beads chasing around edges' },
                        { id: 'plasma-flame', name: 'Plasma Flames', desc: 'Turbulent animated tongues of glowing energy' },
                        { id: 'radar-sweep', name: '360° Radar Sweep', desc: 'Cinematic rotating spotlight beam with decay trail' },
                        { id: 'apple-ambient', name: 'Apple Ambient', desc: 'Silky diffused liquid mesh' },
                        { id: 'aurora-flow', name: 'Aurora Flow', desc: 'Sweeping northern lights curtains' },
                        { id: 'neon-pulse', name: 'Neon Pulse', desc: 'High-energy bass-reactive bloom' },
                        { id: 'minimal-whisper', name: 'Minimal Whisper', desc: 'Ultra-subtle soft rim halo' },
                        { id: 'spectrum-edge', name: 'Spectrum Edge', desc: 'Live 24-band FFT bezel equalizer' },
                        { id: 'prism-wave', name: 'Prism Wave', desc: 'Iridescent chromatic refraction' },
                        { id: 'vinyl-warmth', name: 'Vinyl Warmth', desc: 'Cozy analog golden-amber glow' },
                        { id: 'drop-pulse', name: 'Drop Pulse', desc: 'Calm verses, dramatic chorus drops' }
                      ] as { id: GlowStyle; name: string; desc: string }[]
                    ).map((st) => {
                      const active = settings.glow.style === st.id
                      return (
                        <button
                          key={st.id}
                          onClick={() =>
                            updateSettings({ glow: { ...settings.glow, style: st.id } })
                          }
                          className={`text-left p-3 rounded-[13px] border transition ${
                            active
                              ? 'bg-white/[0.15] border-[#5AC8FA]/75'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-[13px] font-semibold">{st.name}</div>
                          <div className="text-[11px] text-white/50 mt-0.5">{st.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Thickness, Glow Softness, Opacity, Speed Sliders */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow title={`Thickness (${settings.glow.thickness}px)`}>
                    <input
                      type="range"
                      min={16}
                      max={120}
                      value={settings.glow.thickness}
                      onChange={(e) =>
                        updateSettings({
                          glow: { ...settings.glow, thickness: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                  <SettingRow title={`Glow Bloom (${Math.round((settings.glow.glowSoftness ?? 0.72) * 100)}%)`}>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={settings.glow.glowSoftness ?? 0.72}
                      onChange={(e) =>
                        updateSettings({
                          glow: { ...settings.glow, glowSoftness: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                  <SettingRow title={`Opacity (${Math.round(settings.glow.opacity * 100)}%)`}>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={settings.glow.opacity}
                      onChange={(e) =>
                        updateSettings({
                          glow: { ...settings.glow, opacity: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                  <SettingRow title={`Beat Intensity (${settings.glow.intensity.toFixed(2)}x)`}>
                    <input
                      type="range"
                      min={0.3}
                      max={2}
                      step={0.05}
                      value={settings.glow.intensity}
                      onChange={(e) =>
                        updateSettings({
                          glow: { ...settings.glow, intensity: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                  <SettingRow title={`Animation Speed (${settings.glow.speed.toFixed(1)}x)`}>
                    <input
                      type="range"
                      min={0.2}
                      max={2.5}
                      step={0.1}
                      value={settings.glow.speed}
                      onChange={(e) =>
                        updateSettings({
                          glow: { ...settings.glow, speed: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                </div>

                {/* Color Source: Album Art | Desktop / Screen Ambilight | Custom HSV Wheels */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Reactive Color Source"
                    description="Album Art, live Desktop/Screen, Hybrid (Album + Screen), or Custom Wheels"
                  >
                    <div className="flex bg-black/35 p-1 rounded-[10px] border border-white/10">
                      {(
                        [
                          { id: 'album', label: 'Album' },
                          { id: 'hybrid', label: 'Album + Screen' },
                          { id: 'screen', label: 'Screen' },
                          { id: 'custom', label: 'Custom' }
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          onClick={() =>
                            updateSettings({ glow: { ...settings.glow, colorMode: m.id } })
                          }
                          className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition ${
                            settings.glow.colorMode === m.id
                              ? 'bg-[#0A84FF] text-white shadow'
                              : 'text-white/55 hover:text-white/85'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </SettingRow>

                  {settings.glow.colorMode === 'custom' && (
                    <div className="py-4 space-y-4 border-b border-white/[0.07]">
                      <div className="flex items-center justify-around gap-4">
                        <ColorWheelPicker
                          label="Primary"
                          sublabel={`${Math.round((settings.glow.primaryRatio ?? 0.6) * 100)}%`}
                          value={settings.glow.customColors[0]}
                          onChange={(hex) => {
                            const next = [...settings.glow.customColors] as [
                              string,
                              string,
                              string,
                              string
                            ]
                            next[0] = hex
                            updateSettings({ glow: { ...settings.glow, customColors: next } })
                          }}
                        />
                        {(settings.glow.gradientCount ?? 4) >= 2 && (
                          <ColorWheelPicker
                            label="Secondary"
                            sublabel={`${Math.round((1 - (settings.glow.primaryRatio ?? 0.6)) * 100)}%`}
                            value={settings.glow.customColors[1]}
                            onChange={(hex) => {
                              const next = [...settings.glow.customColors] as [
                                string,
                                string,
                                string,
                                string
                              ]
                              next[1] = hex
                              updateSettings({ glow: { ...settings.glow, customColors: next } })
                            }}
                          />
                        )}
                      </div>

                      {(settings.glow.gradientCount ?? 4) === 2 && (
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <span className="text-[12px] text-white/60">Primary / Secondary Balance</span>
                          <input
                            type="range"
                            min={0.2}
                            max={0.8}
                            step={0.05}
                            value={settings.glow.primaryRatio ?? 0.6}
                            onChange={(e) =>
                              updateSettings({
                                glow: { ...settings.glow, primaryRatio: Number(e.target.value) }
                              })
                            }
                            className="aura-slider w-44"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <SettingRow
                    title="Target Monitors"
                    description="Choose all screens, primary only, or click individual monitors below"
                  >
                    <div className="flex items-center gap-1 bg-black/30 p-1 rounded-[10px] border border-white/10">
                      {(['all', 'primary', 'selected'] as const).map((mode) => (
                        <button
                          key={mode}
                          onClick={() =>
                            updateSettings({ glow: { ...settings.glow, monitorMode: mode } })
                          }
                          className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium capitalize transition ${
                            settings.glow.monitorMode === mode
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white/80'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </SettingRow>

                  {settings.glow.monitorMode === 'selected' && displays.length > 0 && (
                    <div className="py-3 flex flex-wrap gap-2.5">
                      {displays.map((d) => {
                        const selected = settings.glow.selectedDisplayIds.includes(d.id)
                        return (
                          <button
                            key={d.id}
                            onClick={() => {
                              const next = selected
                                ? settings.glow.selectedDisplayIds.filter((id) => id !== d.id)
                                : [...settings.glow.selectedDisplayIds, d.id]
                              updateSettings({
                                glow: { ...settings.glow, selectedDisplayIds: next }
                              })
                            }}
                            className={`flex items-center gap-2 px-3 py-2 rounded-[12px] border text-[12px] transition ${
                              selected
                                ? 'bg-[#0A84FF]/25 border-[#5AC8FA] text-white'
                                : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white'
                            }`}
                          >
                            <Monitor className="w-4 h-4" />
                            <div className="text-left">
                              <div className="font-semibold leading-none">
                                {d.label} {d.isPrimary ? '(Primary)' : ''}
                              </div>
                              <div className="text-[10.5px] opacity-65 mt-0.5">
                                {d.width} × {d.height}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'lyrics' && (
              <div className="space-y-5">
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Enable Floating Lyrics"
                    description="Word-by-word synced desktop lyrics overlay"
                  >
                    <AppleToggle
                      checked={settings.lyrics.enabled}
                      onChange={(v) =>
                        updateSettings({ lyrics: { ...settings.lyrics, enabled: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Click-Through Lock Mode"
                    description={
                      settings.lyrics.locked
                        ? 'Locked: clicks pass straight through'
                        : 'Unlocked: hover lyrics to drag or resize'
                    }
                  >
                    <button
                      onClick={() =>
                        updateSettings({
                          lyrics: { ...settings.lyrics, locked: !settings.lyrics.locked }
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[12px] font-medium border transition ${
                        settings.lyrics.locked
                          ? 'bg-[#0A84FF]/25 border-[#0A84FF]/60 text-white'
                          : 'bg-white/10 border-white/15 text-white/80'
                      }`}
                    >
                      {settings.lyrics.locked ? (
                        <>
                          <JiggLock variant="duotone" size={15} sound volume={0.25} /> Locked
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Unlocked
                        </>
                      )}
                    </button>
                  </SettingRow>
                  <SettingRow
                    title="Background Vocals Layering"
                    description="Shows parenthesized backing vocals smaller & tinted (Apple Music style)"
                  >
                    <AppleToggle
                      checked={settings.lyrics.showBackgroundVocals}
                      onChange={(v) =>
                        updateSettings({
                          lyrics: { ...settings.lyrics, showBackgroundVocals: v }
                        })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Romanized Lyrics (Romaji / Romaja / Pinyin)"
                    description="Offline Korean/Japanese/Chinese + universal romanization with custom color"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        value={settings.lyrics.romanizedColor || '#38BDF8'}
                        onChange={(e) =>
                          updateSettings({
                            lyrics: { ...settings.lyrics, romanizedColor: e.target.value }
                          })
                        }
                        title="Romanized text color"
                        className="w-7 h-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                      />
                      <AppleToggle
                        checked={settings.lyrics.showRomanized ?? true}
                        onChange={(v) =>
                          updateSettings({ lyrics: { ...settings.lyrics, showRomanized: v } })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Live Multi-Language Translation"
                    description="Translates Spanish, Italian, German, Korean, Japanese, Tagalog & more with custom color"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.lyrics.translationColor || '#FDE68A'}
                        onChange={(e) =>
                          updateSettings({
                            lyrics: { ...settings.lyrics, translationColor: e.target.value }
                          })
                        }
                        title="Translation text color"
                        className="w-7 h-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                      />
                      <select
                        value={settings.lyrics.translationLang || 'en'}
                        onChange={(e) =>
                          updateSettings({
                            lyrics: {
                              ...settings.lyrics,
                              showTranslation: true,
                              translationLang: e.target.value
                            }
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 text-[12px] text-white outline-none cursor-pointer"
                      >
                        <option value="en">English</option>
                        <option value="tl">Filipino / Tagalog</option>
                        <option value="es">Spanish</option>
                        <option value="it">Italian</option>
                        <option value="de">German</option>
                        <option value="ko">Korean</option>
                        <option value="ja">Japanese</option>
                        <option value="zh-CN">Chinese</option>
                        <option value="fr">French</option>
                      </select>
                      <Languages className="w-4 h-4 text-white/45" />
                      <AppleToggle
                        checked={settings.lyrics.showTranslation}
                        onChange={(v) =>
                          updateSettings({ lyrics: { ...settings.lyrics, showTranslation: v } })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Adaptive Contrast Scrim"
                    description="Soft invisible halo behind floating lyrics so text stays crisp over bright apps"
                  >
                    <AppleToggle
                      checked={settings.lyrics.adaptiveScrim}
                      onChange={(v) =>
                        updateSettings({ lyrics: { ...settings.lyrics, adaptiveScrim: v } })
                      }
                    />
                  </SettingRow>
                </div>

                {/* 6 Classic Styles */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Classic Lyrics Themes (6 Styles)
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'apple-fluid', name: 'Apple Fluid', desc: 'Glowing sweep + soft blur' },
                        { id: 'minimal-desktop', name: 'Minimal', desc: 'Clean floating typography' },
                        { id: 'karaoke-pill', name: 'Karaoke Pill', desc: 'Compact glass bar' },
                        { id: 'editorial', name: 'Editorial', desc: 'Bold uppercase display' },
                        { id: 'cinema-subtitle', name: 'Cinema', desc: 'Movie-style bottom caption' },
                        { id: 'floating-card', name: 'Glass Card', desc: 'Mini card with cover art' }
                      ] as { id: LyricsStyle; name: string; desc: string }[]
                    ).map((st) => {
                      const active = settings.lyrics.style === st.id
                      return (
                        <button
                          key={st.id}
                          onClick={() =>
                            updateSettings({ lyrics: { ...settings.lyrics, style: st.id } })
                          }
                          className={`text-left p-3 rounded-[13px] border transition ${
                            active
                              ? 'bg-white/[0.15] border-[#5AC8FA]/75'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-[13px] font-semibold">{st.name}</div>
                          <div className="text-[11px] text-white/50 mt-0.5">{st.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 11 Verci-Inspired Kinetic & Native iOS Motion Scenes */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Verci Motion & Native UI Scenes (11 Viral Styles)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'imessage', name: 'iMessage Thread', desc: 'Alternating Apple blue & gray chat bubbles' },
                        { id: 'ios-notifications', name: 'iOS Notifications', desc: 'Frosted iPhone lock-screen alert banners' },
                        { id: 'apple-cash', name: 'Apple Cash Alert', desc: 'Sleek titanium Apple Pay transfer cards' },
                        { id: 'codestyle', name: 'Codestyle Terminal', desc: 'Types lyrics as syntax-colored code + red cursor' },
                        { id: 'silk-focus', name: 'Silk Focus', desc: 'Snaps each word from soft blur to sharp focus' },
                        { id: 'slot-machine', name: 'Slot Machine', desc: 'Drops 3 words at a time like a vertical reel' },
                        { id: 'wall-3d', name: '3D Perspective Wall', desc: 'Words land one-by-one on an angled 3D wall' },
                        { id: 'fisheye', name: 'Fisheye Lens', desc: '5-line lyric stack magnified through a glass lens' },
                        { id: 'visual-icons', name: 'Visual Keywords', desc: 'Contextual glowing icons pop beside key words' },
                        { id: 'constellation', name: 'Constellation', desc: 'Star-by-star glowing canvas constellation lines' },
                        { id: 'magnetic-dots', name: 'Magnetic Particles', desc: '420+ spring micro-dots morphing into words' }
                      ] as { id: LyricsStyle; name: string; desc: string }[]
                    ).map((st) => {
                      const active = settings.lyrics.style === st.id
                      return (
                        <button
                          key={st.id}
                          onClick={() =>
                            updateSettings({ lyrics: { ...settings.lyrics, style: st.id } })
                          }
                          className={`text-left p-3 rounded-[13px] border transition ${
                            active
                              ? 'bg-white/[0.15] border-[#5AC8FA]/75'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-[13px] font-semibold">{st.name}</div>
                          <div className="text-[11px] text-white/50 mt-0.5">{st.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 6 Fonts */}
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Typography Font (6 Fonts)
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'sf-pro', name: 'SF Pro', sample: 'Ag', cls: 'font-sans' },
                        { id: 'inter-display', name: 'Inter Display', sample: 'Ag', cls: 'font-sans tracking-tight' },
                        { id: 'editorial-serif', name: 'Editorial Serif', sample: 'Ag', cls: 'font-serif italic' },
                        { id: 'minimal-mono', name: 'Minimal Mono', sample: 'Ag', cls: 'font-mono' },
                        { id: 'soft-rounded', name: 'Soft Rounded', sample: 'Ag', cls: 'font-sans font-bold' },
                        { id: 'poster-bold', name: 'Poster Bold', sample: 'AG', cls: 'font-black uppercase' }
                      ] as { id: LyricsFont; name: string; sample: string; cls: string }[]
                    ).map((f) => {
                      const active = settings.lyrics.fontFamily === f.id
                      return (
                        <button
                          key={f.id}
                          onClick={() =>
                            updateSettings({ lyrics: { ...settings.lyrics, fontFamily: f.id } })
                          }
                          className={`flex items-center justify-between p-3 rounded-[13px] border transition ${
                            active
                              ? 'bg-white/[0.15] border-[#5AC8FA]/75'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span className="text-[12.5px] font-medium">{f.name}</span>
                          <span className={`text-[18px] text-white/70 ${f.cls}`}>{f.sample}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Font Size & Per-Song Offset */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow title={`Font Size (${settings.lyrics.fontSize}px)`}>
                    <input
                      type="range"
                      min={18}
                      max={56}
                      value={settings.lyrics.fontSize}
                      onChange={(e) =>
                        updateSettings({
                          lyrics: { ...settings.lyrics, fontSize: Number(e.target.value) }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                  <SettingRow
                    title={`Sync Offset (${currentSongOffset >= 0 ? '+' : ''}${currentSongOffset}ms)`}
                    description={
                      track
                        ? `Saved specifically for “${track.title}”`
                        : 'Global default sync offset'
                    }
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setSongOffset(currentSongOffset - 500)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                      >
                        -0.5s
                      </button>
                      <button
                        onClick={() => setSongOffset(currentSongOffset - 100)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                      >
                        -0.1s
                      </button>
                      <button
                        onClick={() => setSongOffset(0)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                      >
                        0
                      </button>
                      <button
                        onClick={() => setSongOffset(currentSongOffset + 100)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                      >
                        +0.1s
                      </button>
                      <button
                        onClick={() => setSongOffset(currentSongOffset + 500)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                      >
                        +0.5s
                      </button>
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Manual .lrc Lyrics Import"
                    description="Paste synced [mm:ss.xx] lyrics for rare or unreleased songs (cached locally)"
                  >
                    <button
                      onClick={() => setShowLrcPaste((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[12px] font-medium transition"
                    >
                      {showLrcPaste ? 'Close' : 'Paste .lrc'}
                    </button>
                  </SettingRow>
                  {showLrcPaste && (
                    <div className="py-3 space-y-2 border-t border-white/[0.07]">
                      <textarea
                        rows={4}
                        value={lrcDraft}
                        onChange={(e) => setLrcDraft(e.target.value)}
                        placeholder="[00:12.00]Paste synced LRC lines here..."
                        className="w-full p-2.5 rounded-xl bg-black/40 border border-white/15 text-[11.5px] font-mono text-white outline-none focus:border-[#5AC8FA]"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-white/55">
                          {lrcStatus ?? (track ? `Applies to “${track.title}”` : 'Play a song first')}
                        </span>
                        <button
                          onClick={async () => {
                            const res = await window.aura?.importManualLrc(lrcDraft)
                            if (res) {
                              setLrcStatus(`Imported ${res.lines.length} synced lines!`)
                              setLrcDraft('')
                            } else {
                              setLrcStatus('No valid [mm:ss] timestamps found or no track playing.')
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-[#0A84FF] text-white text-[12px] font-semibold hover:brightness-110"
                        >
                          Apply &amp; Cache
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'island' && (
              <div className="space-y-5">
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Enable Dynamic Island"
                    description="Floating Apple-style pill with click-to-seek on hover"
                  >
                    <AppleToggle
                      checked={settings.island.enabled}
                      onChange={(v) =>
                        updateSettings({ island: { ...settings.island, enabled: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Show Title — Artist Marquee"
                    description="Scrolls both song title and artist smoothly inside the compact pill"
                  >
                    <AppleToggle
                      checked={settings.island.showArtistInCompact}
                      onChange={(v) =>
                        updateSettings({ island: { ...settings.island, showArtistInCompact: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Compact Bottom Progress Bar"
                    description="Ultra-thin luminous progress line hugging the bottom of the pill"
                  >
                    <AppleToggle
                      checked={settings.island.showCompactProgress}
                      onChange={(v) =>
                        updateSettings({ island: { ...settings.island, showCompactProgress: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Live Audio Waveform"
                    description="Reactive color-matched equalizer bars inside the pill"
                  >
                    <AppleToggle
                      checked={settings.island.showWaveform}
                      onChange={(v) =>
                        updateSettings({ island: { ...settings.island, showWaveform: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow title="Screen Position">
                    <div className="flex bg-black/30 p-1 rounded-[10px] border border-white/10">
                      {(['top-center', 'bottom-center'] as const).map((pos) => (
                        <button
                          key={pos}
                          onClick={() =>
                            updateSettings({ island: { ...settings.island, position: pos } })
                          }
                          className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition ${
                            settings.island.position === pos
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white/80'
                          }`}
                        >
                          {pos === 'top-center' ? 'Top Center' : 'Bottom Center'}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                </div>

                {/* 11 Selectable Dynamic Island Display Designs */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45">
                      Island Display Design (11 Styles)
                    </div>
                    <span className="text-[11px] text-white/40">Instant live preview</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {ISLAND_THEMES.map((item) => {
                      const active = (settings.island.theme ?? 'liquid-glass') === item.id
                      return (
                        <button
                          key={item.id}
                          onClick={() =>
                            updateSettings({ island: { ...settings.island, theme: item.id } })
                          }
                          className={`group text-left p-3 rounded-[14px] border transition-all ${
                            active
                              ? 'bg-white/[0.14] border-[#5AC8FA]/80 shadow-[0_0_18px_rgba(90,200,250,0.2)]'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          {/* Live miniature pill preview */}
                          <div
                            className={`w-full h-[26px] px-2 flex items-center justify-between mb-2 ${
                              item.id === 'cyber-hud' || item.id === 'retro-winamp'
                                ? 'rounded-[7px]'
                                : 'rounded-full'
                            }`}
                            style={{
                              background: item.previewBg,
                              border: `1px solid ${item.previewBorder}`
                            }}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-[4px] shrink-0"
                              style={{ background: item.previewAccent }}
                            />
                            <span
                              className={`h-1.5 w-14 rounded-full ${
                                item.isLight ? 'bg-black/45' : 'bg-white/65'
                              }`}
                            />
                            <div className="flex items-end gap-[1.5px] h-2.5">
                              {[50, 100, 70].map((h, idx) => (
                                <span
                                  key={idx}
                                  className="w-[2px] rounded-full"
                                  style={{ height: `${h}%`, background: item.previewAccent }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[13px] font-semibold truncate">{item.name}</span>
                            {active && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#0A84FF]/25 text-[#5AC8FA]">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-white/50 mt-0.5 truncate">
                            {item.tagline}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5">
                    Artwork Display Mode
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { id: 'original', name: 'Original Cover', desc: 'Crisp rounded album art' },
                        { id: 'vinyl', name: 'Spinning Vinyl', desc: 'Rotating vinyl disc effect' },
                        { id: 'microdots', name: 'Microdots', desc: 'Retro LED matrix dot grid' },
                        { id: 'mesh', name: 'Liquid Mesh', desc: 'Animated album color orb' }
                      ] as { id: ArtworkMode; name: string; desc: string }[]
                    ).map((m) => {
                      const active = settings.island.artworkMode === m.id
                      return (
                        <button
                          key={m.id}
                          onClick={() =>
                            updateSettings({ island: { ...settings.island, artworkMode: m.id } })
                          }
                          className={`text-left p-3.5 rounded-[14px] border transition ${
                            active
                              ? 'bg-white/[0.14] border-[#5AC8FA]/70'
                              : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-[13.5px] font-semibold">{m.name}</div>
                          <div className="text-[11.5px] text-white/50 mt-0.5">{m.desc}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Standalone Draggable Vinyl / CD / Cassette Desktop Widget */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Draggable Desktop Vinyl / CD / Cassette Widget"
                    description="Pin a spinning vinyl, acrylic CD jewel case, or retro cassette anywhere on your screen"
                  >
                    <AppleToggle
                      checked={settings.vinylWidget.enabled}
                      onChange={(v) =>
                        updateSettings({
                          vinylWidget: { ...settings.vinylWidget, enabled: v }
                        })
                      }
                    />
                  </SettingRow>
                  {settings.vinylWidget.enabled && (
                    <>
                      <SettingRow title="Widget Style">
                        <div className="flex bg-black/30 p-1 rounded-[10px] border border-white/10">
                          {(
                            [
                              { id: 'vinyl', label: 'Vinyl' },
                              { id: 'cd-case', label: 'CD Case' },
                              { id: 'cassette', label: 'Cassette' }
                            ] as { id: VinylWidgetStyle; label: string }[]
                          ).map((st) => (
                            <button
                              key={st.id}
                              onClick={() =>
                                updateSettings({
                                  vinylWidget: { ...settings.vinylWidget, style: st.id }
                                })
                              }
                              className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition ${
                                settings.vinylWidget.style === st.id
                                  ? 'bg-white/20 text-white'
                                  : 'text-white/50 hover:text-white/80'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </SettingRow>
                      <SettingRow title={`Widget Size (${settings.vinylWidget.size}px)`}>
                        <input
                          type="range"
                          min={140}
                          max={260}
                          value={settings.vinylWidget.size}
                          onChange={(e) =>
                            updateSettings({
                              vinylWidget: {
                                ...settings.vinylWidget,
                                size: Number(e.target.value)
                              }
                            })
                          }
                          className="aura-slider w-40"
                        />
                      </SettingRow>
                      <SettingRow
                        title="Lock Click-Through"
                        description="Unlock to drag the widget anywhere; lock so clicks pass through"
                      >
                        <AppleToggle
                          checked={settings.vinylWidget.locked}
                          onChange={(v) => window.aura?.setVinylLocked(v)}
                        />
                      </SettingRow>
                    </>
                  )}
                </div>

                {/* Live Desktop Wallpaper Mode */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Live Desktop Wallpaper Mode"
                    description="Ambient liquid-mesh album art + giant clock + lyrics layer on your desktop"
                  >
                    <AppleToggle
                      checked={settings.wallpaper.enabled}
                      onChange={(v) =>
                        updateSettings({ wallpaper: { ...settings.wallpaper, enabled: v } })
                      }
                    />
                  </SettingRow>
                  {settings.wallpaper.enabled && (
                    <>
                      <SettingRow title="Show Minimal Clock">
                        <AppleToggle
                          checked={settings.wallpaper.showClock}
                          onChange={(v) =>
                            updateSettings({ wallpaper: { ...settings.wallpaper, showClock: v } })
                          }
                        />
                      </SettingRow>
                      <SettingRow title="Show Ambient Lyrics">
                        <AppleToggle
                          checked={settings.wallpaper.showLyrics}
                          onChange={(v) =>
                            updateSettings({ wallpaper: { ...settings.wallpaper, showLyrics: v } })
                          }
                        />
                      </SettingRow>
                    </>
                  )}
                </div>

                {/* Floating Beat-Reactive Desktop Visualizer Strip */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Floating Desktop Visualizer Strip"
                    description="Zero-overhead 32-bar translucent audio spectrum hovering above your taskbar"
                  >
                    <AppleToggle
                      checked={Boolean(settings.visualizer?.enabled)}
                      onChange={(v) =>
                        updateSettings({
                          visualizer: {
                            style: settings.visualizer?.style ?? 'bars',
                            enabled: v
                          }
                        })
                      }
                    />
                  </SettingRow>
                  {settings.visualizer?.enabled && (
                    <SettingRow title="Visualizer Style">
                      <div className="flex bg-black/30 p-1 rounded-[10px] border border-white/10">
                        {(['bars', 'mirror', 'wave'] as const).map((st) => (
                          <button
                            key={st}
                            onClick={() =>
                              updateSettings({
                                visualizer: { ...settings.visualizer, style: st }
                              })
                            }
                            className={`px-3 py-1 rounded-[7px] text-[12px] font-medium capitalize transition ${
                              (settings.visualizer?.style ?? 'bars') === st
                                ? 'bg-white/20 text-white'
                                : 'text-white/50 hover:text-white/80'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </SettingRow>
                  )}
                </div>
              </div>
            )}

            {tab === 'vault' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[20px] font-bold tracking-tight flex items-center gap-2">
                      <Heart className="w-5 h-5 text-[#FF375F] fill-current" />
                      Lyric Vault
                    </h2>
                    <p className="text-[12.5px] text-white/55 mt-0.5">
                      Hover any lyric line in StandBy Poster Mode and click the heart to save lines that hit hard.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11.5px] font-semibold text-white/75">
                    {(settings.savedQuotes ?? []).length} saved
                  </span>
                </div>

                {(settings.savedQuotes ?? []).length === 0 ? (
                  <div className="liquid-card rounded-[18px] p-10 text-center space-y-2">
                    <Sparkles className="w-8 h-8 text-white/30 mx-auto" />
                    <div className="text-[14.5px] font-semibold text-white/85">
                      Your Lyric Vault is empty
                    </div>
                    <div className="text-[12px] text-white/50 max-w-sm mx-auto">
                      Open StandBy Poster Mode, hover any lyric line, and click the Heart icon to bookmark it here with its romanization &amp; translation.
                    </div>
                    <button
                      onClick={() => window.aura?.toggleStandby()}
                      className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0A84FF] text-white text-[12.5px] font-semibold hover:brightness-110 transition"
                    >
                      Open StandBy Mode
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {(settings.savedQuotes ?? []).map((q) => (
                      <div
                        key={q.id}
                        className="relative overflow-hidden rounded-[16px] p-4 border border-white/15 bg-black/35"
                        style={{
                          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 0 24px ${q.palette?.[0] ?? '#38BDF8'}18`
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[17px] font-bold leading-snug text-white">
                              “{q.text}”
                            </div>
                            {q.romanized && (
                              <div className="text-[12.5px] font-medium text-[#38BDF8]">
                                {q.romanized}
                              </div>
                            )}
                            {q.translation && (
                              <div className="text-[12.5px] font-medium text-[#FDE68A]">
                                {q.translation}
                              </div>
                            )}
                            <div className="pt-2 flex items-center gap-2">
                              {q.coverDataUrl && (
                                <img
                                  src={q.coverDataUrl}
                                  alt=""
                                  className="w-5 h-5 rounded-[5px] object-cover"
                                />
                              )}
                              <span className="text-[11.5px] text-white/60 truncate">
                                <strong className="text-white/85">{q.title}</strong> · {q.artist}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => {
                                const text = [q.text, q.romanized, q.translation, `— ${q.title} (${q.artist})`]
                                  .filter(Boolean)
                                  .join('\n')
                                navigator.clipboard?.writeText(text)
                              }}
                              title="Copy quote to clipboard"
                              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/75 hover:text-white transition"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                updateSettings({
                                  savedQuotes: (settings.savedQuotes ?? []).filter(
                                    (item) => item.id !== q.id
                                  )
                                })
                              }
                              title="Delete from Vault"
                              className="p-2 rounded-lg bg-white/10 hover:bg-red-500/25 text-white/60 hover:text-red-300 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'stats' && (
              <WrappedDashboard
                stats={stats}
                onClear={async () => {
                  const cleared = await window.aura?.clearStats()
                  if (cleared) setStats(cleared)
                }}
              />
            )}

            {tab === 'system' && (
              <div className="space-y-5">
                {/* Appearance Theme (Dark / Light / Auto) */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Studio Appearance"
                    description="Apple frosted Dark Mode, Light Mode, or automatic OS schedule"
                  >
                    <div className="flex items-center gap-1 bg-black/30 p-1 rounded-[10px] border border-white/10">
                      <Sun className="w-3.5 h-3.5 text-white/45 ml-1.5" />
                      {(['dark', 'light', 'auto'] as ThemeMode[]).map((tm) => (
                        <button
                          key={tm}
                          onClick={() =>
                            updateSettings({ general: { ...settings.general, theme: tm } })
                          }
                          className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium capitalize transition ${
                            settings.general.theme === tm
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white/80'
                          }`}
                        >
                          {tm}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Auto-Screensaver StandBy Mode"
                    description="Automatically enters fullscreen StandBy Poster Mode when idle while music plays (wakes on mouse move)"
                  >
                    <div className="flex items-center gap-2">
                      {settings.standby?.autoScreensaverEnabled && (
                        <select
                          value={settings.standby?.autoScreensaverMinutes ?? 3}
                          onChange={(e) =>
                            updateSettings({
                              standby: {
                                ...settings.standby,
                                autoScreensaverMinutes: Number(e.target.value)
                              }
                            })
                          }
                          className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-[11.5px] text-white outline-none"
                        >
                          <option value={1}>1 min</option>
                          <option value={2}>2 min</option>
                          <option value={3}>3 min</option>
                          <option value={5}>5 min</option>
                          <option value={10}>10 min</option>
                        </select>
                      )}
                      <AppleToggle
                        checked={Boolean(settings.standby?.autoScreensaverEnabled)}
                        onChange={(v) =>
                          updateSettings({
                            standby: { ...settings.standby, autoScreensaverEnabled: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Late-Night Wind-Down Atmosphere"
                    description="Automatically softens ambient edge glow brightness after bedtime so it's gentle on your eyes"
                  >
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-[#A78BFA]" />
                      {settings.atmosphere?.nightModeEnabled && (
                        <select
                          value={settings.atmosphere?.nightStartHour ?? 22}
                          onChange={(e) =>
                            updateSettings({
                              atmosphere: {
                                ...settings.atmosphere,
                                nightStartHour: Number(e.target.value)
                              }
                            })
                          }
                          className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-[11.5px] text-white outline-none"
                        >
                          <option value={20}>8 PM</option>
                          <option value={21}>9 PM</option>
                          <option value={22}>10 PM</option>
                          <option value={23}>11 PM</option>
                        </select>
                      )}
                      <AppleToggle
                        checked={Boolean(settings.atmosphere?.nightModeEnabled)}
                        onChange={(v) =>
                          updateSettings({
                            atmosphere: {
                              nightStartHour: settings.atmosphere?.nightStartHour ?? 22,
                              nightDimFactor: settings.atmosphere?.nightDimFactor ?? 0.55,
                              nightModeEnabled: v
                            }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                </div>

                {/* Custom Apple-Style Aura Lock Screen */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Aura Custom Lock Screen (Ctrl+Alt+L)"
                    description="Fullscreen Apple-style music lock screen with live lyrics, album glass backdrop & optional PIN"
                  >
                    <button
                      onClick={() => window.aura?.toggleLockScreen()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A84FF] hover:brightness-110 text-white text-[12px] font-semibold transition"
                    >
                      <Lock className="w-3.5 h-3.5" /> Lock Now
                    </button>
                  </SettingRow>
                  <SettingRow
                    title="Optional 4-Digit Passcode"
                    description="Leave blank for instant Space/Click unlock, or enter 4 digits for the iOS glass PIN keypad"
                  >
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={settings.lockScreen?.passcode ?? ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 6)
                        updateSettings({
                          lockScreen: {
                            showLyrics: settings.lockScreen?.showLyrics ?? true,
                            showMediaControls: settings.lockScreen?.showMediaControls ?? true,
                            clockStyle: settings.lockScreen?.clockStyle ?? 'modern',
                            passcode: digits
                          }
                        })
                      }}
                      placeholder="No PIN"
                      className="w-28 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[12.5px] font-mono text-center tracking-[0.25em] text-white outline-none focus:border-[#5AC8FA]"
                    />
                  </SettingRow>
                  <SettingRow title="Lock Screen Clock Typography">
                    <div className="flex bg-black/30 p-1 rounded-[10px] border border-white/10">
                      {(['modern', 'serif', 'mono'] as const).map((cs) => (
                        <button
                          key={cs}
                          onClick={() =>
                            updateSettings({
                              lockScreen: {
                                passcode: settings.lockScreen?.passcode ?? '',
                                showLyrics: settings.lockScreen?.showLyrics ?? true,
                                showMediaControls: settings.lockScreen?.showMediaControls ?? true,
                                clockStyle: cs
                              }
                            })
                          }
                          className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium capitalize transition ${
                            (settings.lockScreen?.clockStyle ?? 'modern') === cs
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white/80'
                          }`}
                        >
                          {cs}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                  <SettingRow title="Show Live Lyrics on Lock Screen">
                    <AppleToggle
                      checked={settings.lockScreen?.showLyrics ?? true}
                      onChange={(v) =>
                        updateSettings({
                          lockScreen: {
                            passcode: settings.lockScreen?.passcode ?? '',
                            showMediaControls: settings.lockScreen?.showMediaControls ?? true,
                            clockStyle: settings.lockScreen?.clockStyle ?? 'modern',
                            showLyrics: v
                          }
                        })
                      }
                    />
                  </SettingRow>
                </div>

                <div className="liquid-card rounded-[16px] px-4">
                </div>

                {/* Phone QR Remote Control (Wi-Fi) */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Phone QR Remote Control (Local Wi-Fi)"
                    description="Scan with your phone to control playback, presets & read synced lyrics across the room"
                  >
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#30D158]" />
                      <AppleToggle
                        checked={settings.obs.remoteEnabled}
                        onChange={(v) =>
                          updateSettings({ obs: { ...settings.obs, remoteEnabled: v } })
                        }
                      />
                    </div>
                  </SettingRow>
                  {settings.obs.remoteEnabled && localUrls && (
                    <div className="py-3.5 flex items-center gap-4 border-t border-white/[0.07]">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(localUrls.remoteUrl)}`}
                        alt="Scan for Phone Remote"
                        className="w-24 h-24 rounded-xl bg-white p-1.5 shadow"
                      />
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-[12.5px] font-semibold">Scan with Phone Camera</div>
                        <div className="text-[11.5px] text-white/55">
                          Make sure your phone is on the same Wi-Fi network as this PC:
                        </div>
                        <code className="inline-block px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-[11.5px] font-mono text-[#30D158]">
                          {localUrls.remoteUrl}
                        </code>
                      </div>
                    </div>
                  )}
                </div>

                {/* Discord Rich Presence */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Discord Rich Presence"
                    description="Displays your live playing song & active lyric line on your Discord profile"
                  >
                    <AppleToggle
                      checked={settings.discord.enabled}
                      onChange={(v) =>
                        updateSettings({ discord: { ...settings.discord, enabled: v } })
                      }
                    />
                  </SettingRow>
                  {settings.discord.enabled && (
                    <SettingRow title="Show Live Lyric Line in Discord Status">
                      <AppleToggle
                        checked={settings.discord.showLyrics}
                        onChange={(v) =>
                          updateSettings({ discord: { ...settings.discord, showLyrics: v } })
                        }
                      />
                    </SettingRow>
                  )}
                </div>

                {/* Smart App / Tab Ignore List & Audio Auto-Gain */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Ignore Non-Music / Unknown Artist"
                    description="Stops Facebook videos, Zoom calls & random browser tabs from hijacking Aura"
                  >
                    <div className="flex items-center gap-2">
                      <Filter className="w-4 h-4 text-[#5AC8FA]" />
                      <AppleToggle
                        checked={settings.general.ignoreUnknownArtist}
                        onChange={(v) =>
                          updateSettings({
                            general: { ...settings.general, ignoreUnknownArtist: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow title="Ignored Apps / Keywords">
                    <input
                      type="text"
                      value={(settings.general.ignoreKeywords ?? []).join(', ')}
                      onChange={(e) =>
                        updateSettings({
                          general: {
                            ...settings.general,
                            ignoreKeywords: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          }
                        })
                      }
                      className="w-64 px-3 py-1.5 rounded-lg bg-black/35 border border-white/15 text-[11.5px] text-white outline-none focus:border-[#5AC8FA]"
                    />
                  </SettingRow>
                  <SettingRow
                    title="Audio Auto-Gain Normalization"
                    description="Keeps beat glow evenly reactive at both quiet and loud Windows volumes"
                  >
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-[#FF9F0A]" />
                      <AppleToggle
                        checked={settings.general.audioAutoGain}
                        onChange={(v) =>
                          updateSettings({
                            general: { ...settings.general, audioAutoGain: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title={`Beat Sensitivity (${(settings.general.audioSensitivity ?? 1.1).toFixed(2)}x)`}
                  >
                    <input
                      type="range"
                      min={0.4}
                      max={2.5}
                      step={0.05}
                      value={settings.general.audioSensitivity ?? 1.1}
                      onChange={(e) =>
                        updateSettings({
                          general: {
                            ...settings.general,
                            audioSensitivity: Number(e.target.value)
                          }
                        })
                      }
                      className="aura-slider w-44"
                    />
                  </SettingRow>
                </div>

                {/* OBS Streamer Browser Source Server */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="OBS / Twitch / TikTok Live Browser Source"
                    description="Serves a transparent live Aura overlay you can paste directly into OBS Studio"
                  >
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-[#FF3B8D]" />
                      <AppleToggle
                        checked={settings.obs.enabled}
                        onChange={(v) => updateSettings({ obs: { ...settings.obs, enabled: v } })}
                      />
                    </div>
                  </SettingRow>
                  {settings.obs.enabled && (
                    <SettingRow title="OBS Browser Source URL">
                      <div className="flex items-center gap-2">
                        <code className="px-2.5 py-1 rounded-lg bg-black/45 border border-white/10 text-[12px] font-mono text-[#5AC8FA]">
                          http://localhost:{settings.obs.port}/obs
                        </code>
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `http://localhost:${settings.obs.port}/obs`
                            )
                            setCopiedObs(true)
                            setTimeout(() => setCopiedObs(false), 2000)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px]"
                        >
                          {copiedObs ? (
                            <>
                              <Check className="w-3 h-3 text-[#30D158]" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                    </SettingRow>
                  )}
                </div>

                {/* Auto-Vibe DJ, Live Karaoke Mic & Eco Mode */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Auto-Vibe DJ (Mood Auto-Switching)"
                    description="Automatically shifts Edge Glow from Vinyl Warmth (ballads) to Spectrum Edge (hype drops)"
                  >
                    <AppleToggle
                      checked={Boolean(settings.general.autoVibeDj)}
                      onChange={(v) =>
                        updateSettings({ general: { ...settings.general, autoVibeDj: v } })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Live Karaoke Microphone + Studio Reverb"
                    description="Mixes your microphone with warm procedural hall reverb while singing along"
                  >
                    <AppleToggle
                      checked={Boolean(settings.karaoke?.micEnabled)}
                      onChange={(v) =>
                        updateSettings({
                          karaoke: { ...(settings.karaoke ?? { micReverb: 0.35 }), micEnabled: v }
                        })
                      }
                    />
                  </SettingRow>
                  {settings.karaoke?.micEnabled && (
                    <SettingRow
                      title={`Karaoke Mic Reverb (${Math.round((settings.karaoke?.micReverb ?? 0.35) * 100)}%)`}
                    >
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.karaoke?.micReverb ?? 0.35}
                        onChange={(e) =>
                          updateSettings({
                            karaoke: {
                              ...settings.karaoke,
                              micReverb: Number(e.target.value)
                            }
                          })
                        }
                        className="aura-slider w-44"
                      />
                    </SettingRow>
                  )}
                  <SettingRow
                    title="Laptop Eco Mode (30 FPS Cap)"
                    description="Cuts GPU & battery usage in half while keeping smooth ambient glow"
                  >
                    <AppleToggle
                      checked={Boolean(settings.general.ecoMode)}
                      onChange={(v) =>
                        updateSettings({ general: { ...settings.general, ecoMode: v } })
                      }
                    />
                  </SettingRow>
                </div>

                {/* Listen Together Sync Room */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Listen Together Sync Room (LAN / Tailscale)"
                    description="Sync Edge Glow & Live Lyrics across two PCs in real time"
                  >
                    <AppleToggle
                      checked={Boolean(settings.syncRoom?.enabled)}
                      onChange={(v) =>
                        updateSettings({
                          syncRoom: {
                            ...(settings.syncRoom ?? {
                              role: 'host',
                              roomCode: 'AURA01',
                              hostIp: ''
                            }),
                            enabled: v
                          }
                        })
                      }
                    />
                  </SettingRow>
                  {settings.syncRoom?.enabled && (
                    <>
                      <SettingRow title="Room Role">
                        <div className="flex bg-black/30 p-1 rounded-[10px] border border-white/10">
                          {(['host', 'guest'] as const).map((r) => (
                            <button
                              key={r}
                              onClick={() =>
                                updateSettings({
                                  syncRoom: { ...settings.syncRoom, role: r }
                                })
                              }
                              className={`px-3 py-1 rounded-[7px] text-[12px] font-medium capitalize transition ${
                                settings.syncRoom.role === r
                                  ? 'bg-white/20 text-white'
                                  : 'text-white/50 hover:text-white/80'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </SettingRow>
                      {settings.syncRoom.role === 'host' && localUrls ? (
                        <SettingRow title="Share Your Host IP">
                          <code className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-[12px] font-mono text-[#5AC8FA]">
                            {localUrls.lanIp}
                          </code>
                        </SettingRow>
                      ) : (
                        <SettingRow title="Friend's Host IP">
                          <input
                            type="text"
                            value={settings.syncRoom.hostIp}
                            onChange={(e) =>
                              updateSettings({
                                syncRoom: { ...settings.syncRoom, hostIp: e.target.value }
                              })
                            }
                            placeholder="192.168.1.42"
                            className="w-40 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[12px] font-mono text-white outline-none focus:border-[#5AC8FA]"
                          />
                        </SettingRow>
                      )}
                    </>
                  )}
                </div>

                {/* WLED & Govee Room RGB Sync */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Smart Room RGB Sync (WLED Wi-Fi)"
                    description="Streams Aura's live beat-synced album colors to physical WLED LED strips over UDP"
                  >
                    <div className="flex items-center gap-2">
                      <Wifi className="w-4 h-4 text-[#5AC8FA]" />
                      <AppleToggle
                        checked={settings.rgb.enabled}
                        onChange={(v) => updateSettings({ rgb: { ...settings.rgb, enabled: v } })}
                      />
                    </div>
                  </SettingRow>
                  {settings.rgb.enabled && (
                    <>
                      <SettingRow title="WLED Device IP Address">
                        <input
                          type="text"
                          value={settings.rgb.wledIp}
                          onChange={(e) =>
                            updateSettings({ rgb: { ...settings.rgb, wledIp: e.target.value } })
                          }
                          placeholder="192.168.1.50"
                          className="w-40 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[12.5px] font-mono text-white outline-none focus:border-[#5AC8FA]"
                        />
                      </SettingRow>
                      <SettingRow title={`LED Count (${settings.rgb.ledCount} LEDs)`}>
                        <input
                          type="range"
                          min={10}
                          max={300}
                          step={5}
                          value={settings.rgb.ledCount}
                          onChange={(e) =>
                            updateSettings({
                              rgb: { ...settings.rgb, ledCount: Number(e.target.value) }
                            })
                          }
                          className="aura-slider w-40"
                        />
                      </SettingRow>
                    </>
                  )}
                  <SettingRow
                    title="Govee LAN Desk Strip Sync (UDP 4003)"
                    description="Syncs affordable Govee Wi-Fi LED strips & bulbs to Aura's live OKLCH colors"
                  >
                    <AppleToggle
                      checked={Boolean(settings.rgb.goveeEnabled)}
                      onChange={(v) =>
                        updateSettings({ rgb: { ...settings.rgb, goveeEnabled: v } })
                      }
                    />
                  </SettingRow>
                  {settings.rgb.goveeEnabled && (
                    <SettingRow title="Govee Device IP">
                      <input
                        type="text"
                        value={settings.rgb.goveeIp ?? ''}
                        onChange={(e) =>
                          updateSettings({ rgb: { ...settings.rgb, goveeIp: e.target.value } })
                        }
                        placeholder="192.168.1.60"
                        className="w-40 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[12px] font-mono text-white outline-none focus:border-[#5AC8FA]"
                      />
                    </SettingRow>
                  )}
                </div>

                {/* Sleep Timer */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Sleep Timer"
                    description={
                      sleepMinsLeft > 0
                        ? `Active: pausing music & dimming glow in ~${sleepMinsLeft} min`
                        : 'Automatically pauses music and turns off Edge Glow'
                    }
                  >
                    <div className="flex items-center gap-1.5">
                      <WeatherMoon variant="duotone" size={17} sound volume={0.25} className="text-[#BF5AF2] mr-1" />
                      {[null, 15, 30, 60].map((mins) => (
                        <button
                          key={String(mins)}
                          onClick={() => window.aura?.setSleepTimer(mins)}
                          className={`px-2.5 py-1 rounded-lg text-[12px] font-medium transition ${
                            (mins === null && !settings.general.sleepTimerEndAt) ||
                            (mins !== null && sleepMinsLeft > 0 && Math.abs(sleepMinsLeft - mins) <= 15)
                              ? 'bg-[#BF5AF2]/35 border border-[#BF5AF2]/60 text-white'
                              : 'bg-white/10 hover:bg-white/20 text-white/75'
                          }`}
                        >
                          {mins === null ? 'Off' : `${mins}m`}
                        </button>
                      ))}
                    </div>
                  </SettingRow>
                </div>

                {/* Privacy & Performance */}
                <div className="liquid-card rounded-[16px] px-4">
                  <SettingRow
                    title="Start Aura with Windows / macOS"
                    description="Automatically launches Aura quietly in the background when you sign in"
                  >
                    <AppleToggle
                      checked={settings.general.launchAtLogin}
                      onChange={(v) =>
                        updateSettings({
                          general: { ...settings.general, launchAtLogin: v }
                        })
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    title="Zero-Power Idle Mode"
                    description="Suspends FFT audio & throttles GPU when music is paused > 10 seconds"
                  >
                    <div className="flex items-center gap-2">
                      <BatteryCharging className="w-4 h-4 text-[#30D158]" />
                      <AppleToggle
                        checked={settings.general.zeroPowerIdle}
                        onChange={(v) =>
                          updateSettings({
                            general: { ...settings.general, zeroPowerIdle: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Auto-Hide in Fullscreen Games"
                    description="Pauses overlays during true fullscreen Direct3D games"
                  >
                    <div className="flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-white/45" />
                      <AppleToggle
                        checked={settings.general.autoHideFullscreen}
                        onChange={(v) =>
                          updateSettings({
                            general: { ...settings.general, autoHideFullscreen: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                  <SettingRow
                    title="Screen-Share Cloaking"
                    description="Hides Aura from Discord, Zoom & OBS captures (note: may affect DWM transparency on some GPUs)"
                  >
                    <div className="flex items-center gap-2">
                      <Eye variant="duotone" size={16} sound volume={0.25} className="text-white/55" />
                      <AppleToggle
                        checked={settings.general.hideInScreenShare}
                        onChange={(v) =>
                          updateSettings({
                            general: { ...settings.general, hideInScreenShare: v }
                          })
                        }
                      />
                    </div>
                  </SettingRow>
                </div>

                {/* Rebindable Global Keyboard Shortcuts */}
                <div className="liquid-card rounded-[16px] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[13px] font-semibold">
                      <Keyboard className="w-4 h-4 text-[#5AC8FA]" />
                      Custom Global Shortcuts (Click to Rebind)
                    </div>
                    {recordingShortcut && (
                      <span className="text-[11px] text-[#5AC8FA] animate-pulse">
                        Press new key combo… (Esc to cancel)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-[12px] text-white/75 pt-1">
                    {(
                      [
                        { key: 'toggleGlow', label: 'Toggle Ambient Edge Glow' },
                        { key: 'toggleLyricsLock', label: 'Lock / Unlock Lyrics Click-Through' },
                        { key: 'toggleCompactTab', label: 'Shrink / Restore Dynamic Island Tab' },
                        { key: 'toggleStandby', label: 'Fullscreen StandBy Poster Mode' },
                        { key: 'openStudio', label: 'Open Aura Control Center' }
                      ] as { key: keyof AuraShortcuts; label: string }[]
                    ).map((item) => {
                      const isRec = recordingShortcut === item.key
                      return (
                        <div key={item.key} className="flex items-center justify-between py-0.5">
                          <span>{item.label}</span>
                          <button
                            onClick={() => setRecordingShortcut(isRec ? null : item.key)}
                            className={`px-2.5 py-0.5 rounded font-mono text-[11px] border transition ${
                              isRec
                                ? 'bg-[#0A84FF] border-[#5AC8FA] text-white'
                                : 'bg-white/10 hover:bg-white/20 border-white/10'
                            }`}
                          >
                            {isRec ? 'Listening…' : settings.shortcuts?.[item.key] ?? ''}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={resetSettings}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[11px] bg-white/[0.08] hover:bg-red-500/25 border border-white/10 hover:border-red-400/40 text-[12.5px] font-medium transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset All Settings to Defaults
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
