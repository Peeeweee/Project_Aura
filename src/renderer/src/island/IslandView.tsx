import React, { useEffect, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Lock } from 'lucide-react'
import {
  MusicNote2,
  Lightbulb,
  Message,
  Eye,
  Laptop,
  ToggleLeft,
  Megaphone
} from 'jiggicons-react'
import { ArtworkMode } from '@shared/types'
import {
  useActivePalette,
  useAuraAudio,
  useAuraMediaSessions,
  useAuraSettings,
  useAuraTrack
} from '../shared/useAuraState'
import { getIslandThemeStyles } from './islandThemes'

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function ArtworkBadge({
  cover,
  palette,
  mode,
  isPlaying,
  size
}: {
  cover: string | null
  palette: [string, string, string, string]
  mode: ArtworkMode
  isPlaying: boolean
  size: 'sm' | 'lg'
}) {
  const dim = size === 'lg' ? 'w-[52px] h-[52px]' : 'w-[24px] h-[24px]'

  if (mode === 'mesh') {
    return (
      <div
        className={`${dim} rounded-full shrink-0 ring-1 ring-white/25`}
        style={{
          background: `radial-gradient(circle at 30% 30%, ${palette[0]}, ${palette[1]} 55%, ${palette[2]})`,
          boxShadow: `0 0 18px ${palette[0]}99, inset 0 1px 1px rgba(255,255,255,0.4)`
        }}
      />
    )
  }

  if (mode === 'microdots') {
    return (
      <div
        className={`${dim} ${size === 'lg' ? 'rounded-[13px]' : 'rounded-[7px]'} shrink-0 relative overflow-hidden bg-black ring-1 ring-white/20`}
        style={{ boxShadow: size === 'lg' ? `0 8px 24px ${palette[0]}44` : undefined }}
      >
        {cover && <img src={cover} alt="" className="w-full h-full object-cover opacity-90" />}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(rgba(0,0,0,0.6) 1px, transparent 1px)',
            backgroundSize: size === 'lg' ? '4px 4px' : '3px 3px'
          }}
        />
      </div>
    )
  }

  if (mode === 'vinyl') {
    return (
      <div
        className={`${dim} rounded-full shrink-0 relative overflow-hidden ring-1 ring-white/25 ${
          isPlaying ? 'animate-vinyl' : ''
        }`}
        style={{ boxShadow: size === 'lg' ? `0 8px 24px ${palette[0]}44` : undefined }}
      >
        {cover ? (
          <img src={cover} alt="" className="w-full h-full object-cover" />
        ) : (
          <div
            className="w-full h-full"
            style={{ background: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }}
          />
        )}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-black ring-1 ring-white/45" />
        </div>
      </div>
    )
  }

  return cover ? (
    <div
      className={`${dim} ${size === 'lg' ? 'rounded-[13px]' : 'rounded-[7px]'} relative overflow-hidden shrink-0 ring-1 ring-white/20`}
      style={{
        boxShadow:
          size === 'lg'
            ? `0 10px 26px rgba(0,0,0,0.65), 0 0 20px ${palette[0]}45`
            : `0 2px 8px rgba(0,0,0,0.6), 0 0 10px ${palette[0]}35`
      }}
    >
      <img src={cover} alt="" className="w-full h-full object-cover" />
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]" />
    </div>
  ) : (
    <div
      className={`${dim} ${size === 'lg' ? 'rounded-[13px]' : 'rounded-[7px]'} bg-white/[0.08] ring-1 ring-white/15 flex items-center justify-center shrink-0`}
    >
      <MusicNote2
        variant="duotone"
        size={size === 'lg' ? 20 : 13}
        className="text-white/75"
      />
    </div>
  )
}

export function IslandView(): React.ReactElement {
  const { settings, updateSettings } = useAuraSettings()
  const track = useAuraTrack()
  const audio = useAuraAudio()
  const { sessions, preferredAppId, selectSource } = useAuraMediaSessions()
  const [expanded, setExpanded] = useState(false)
  const [showSourcePicker, setShowSourcePicker] = useState(false)
  const [livePosMs, setLivePosMs] = useState(0)
  const collapseTimerRef = React.useRef<number | null>(null)
  const windowShrinkTimerRef = React.useRef<number | null>(null)
  const isHoveredRef = React.useRef(false)

  const clearCollapseTimer = () => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current)
      collapseTimerRef.current = null
    }
    if (windowShrinkTimerRef.current !== null) {
      window.clearTimeout(windowShrinkTimerRef.current)
      windowShrinkTimerRef.current = null
    }
  }

  const collapseNow = () => {
    isHoveredRef.current = false
    clearCollapseTimer()
    setExpanded(false)
    // Wait for the silky 480ms morph-down animation before shrinking the OS window bounds
    windowShrinkTimerRef.current = window.setTimeout(() => {
      if (!isHoveredRef.current) {
        window.aura?.setIslandInteractive(false, false)
      }
    }, 520)
  }

  const scheduleCollapse = () => {
    clearCollapseTimer()
    collapseTimerRef.current = window.setTimeout(() => {
      if (!isHoveredRef.current) {
        setExpanded(false)
        windowShrinkTimerRef.current = window.setTimeout(() => {
          if (!isHoveredRef.current) {
            window.aura?.setIslandInteractive(false, false)
          }
        }, 520)
      }
    }, 340)
  }

  useEffect(() => {
    const onBlur = () => collapseNow()
    window.addEventListener('blur', onBlur)
    const unsubForce = window.aura?.onIslandForceCollapse(() => {
      isHoveredRef.current = false
      clearCollapseTimer()
      setExpanded(false)
    })
    return () => {
      window.removeEventListener('blur', onBlur)
      unsubForce?.()
      clearCollapseTimer()
    }
  }, [])

  useEffect(() => {
    if (!track) {
      setLivePosMs(0)
      return
    }
    const tick = () => {
      if (track.isPlaying) {
        const elapsed = Date.now() - track.lastUpdatedAt
        setLivePosMs(Math.min(track.durationMs || 9999999, track.positionMs + elapsed))
      } else {
        setLivePosMs(track.positionMs)
      }
    }
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [track])

  const palette = useActivePalette(settings, track)
  const theme = getIslandThemeStyles(settings.island.theme, palette, expanded)

  const hidden = settings.island.autoHideWhenPaused && (!track || !track.isPlaying) && !expanded
  const progressPct =
    track && track.durationMs > 0 ? Math.min(100, (livePosMs / track.durationMs) * 100) : 0

  const compactLabel = track
    ? settings.island.showArtistInCompact && track.artist
      ? `${track.title} — ${track.artist}`
      : track.title
    : 'Aura Ready'

  const shouldMarquee = compactLabel.length > 22

  const handleMouseEnter = () => {
    isHoveredRef.current = true
    clearCollapseTimer()
    setExpanded(true)
    window.aura?.setIslandInteractive(true, true)
  }

  const handleMouseLeave = () => {
    isHoveredRef.current = false
    scheduleCollapse()
  }

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!track || track.durationMs <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const targetMs = Math.round(ratio * track.durationMs)
    setLivePosMs(targetMs)
    window.aura?.sendMediaCommand('seek', targetMs)
  }

  // Minimized State: Jewel-like miniature Liquid Glass capsule with mini artwork + glowing bars
  if (settings.general.allMinimized) {
    return (
      <div
        className={`w-full h-full flex justify-center ${
          settings.island.position === 'bottom-center' ? 'items-end pb-2' : 'items-start pt-1.5'
        }`}
      >
        <button
          onMouseEnter={() => window.aura?.setIslandInteractive(true, false)}
          onMouseLeave={() => window.aura?.setIslandInteractive(false, false)}
          onClick={() => {
            window.aura?.toggleMinimizeAll()
            window.aura?.setIslandInteractive(true, false)
          }}
          title="Restore Dynamic Island (Ctrl+Shift+H)"
          className={`group relative overflow-hidden inline-flex items-center justify-center gap-2 h-[26px] px-2.5 ${theme.compactRadiusClass} ${theme.primaryTextClass} transition-all duration-300 hover:scale-[1.04] active:scale-95`}
          style={theme.miniStyle}
        >
          {/* Ambient color mist */}
          <span
            className="pointer-events-none absolute inset-0 opacity-20 transition-colors duration-700"
            style={{
              background: `radial-gradient(circle at 25% 50%, ${palette[0]}, transparent 70%)`
            }}
          />
          {track?.coverDataUrl ? (
            <img
              src={track.coverDataUrl}
              alt=""
              className={`relative z-10 w-[16px] h-[16px] rounded-full object-cover ring-1 ring-white/25 ${
                track.isPlaying ? 'animate-vinyl' : ''
              }`}
            />
          ) : (
            <MusicNote2
              variant="duotone"
              size={12}
              sound
              volume={0.25}
              className="relative z-10 text-white/90"
            />
          )}
          <div className="relative z-10 flex items-end gap-[2px] h-2.5">
            {[0, 3, 7, 11].map((barIdx, i) => {
              const h = track?.isPlaying
                ? Math.max(26, Math.round((audio.bars[barIdx] ?? 0.45) * 100))
                : [32, 62, 46, 28][i]
              return (
                <span
                  key={i}
                  className="w-[2px] rounded-full transition-all duration-150"
                  style={{
                    height: `${h}%`,
                    background: palette[i % palette.length],
                    boxShadow: track?.isPlaying ? `0 0 6px ${palette[i % palette.length]}` : undefined
                  }}
                />
              )
            })}
          </div>
        </button>
      </div>
    )
  }

  return (
    <div
      onPointerDown={(e) => {
        // Clicking anywhere in the transparent area around the expanded pill immediately collapses it
        if (e.target === e.currentTarget && expanded) {
          collapseNow()
        }
      }}
      className={`w-full h-full flex justify-center ${
        settings.island.position === 'bottom-center' ? 'items-end pb-2' : 'items-start pt-1.5'
      }`}
    >
      <div
        onMouseEnter={handleMouseEnter}
        onMouseMove={() => {
          if (!isHoveredRef.current) {
            handleMouseEnter()
          }
        }}
        onMouseLeave={handleMouseLeave}
        className={`relative overflow-hidden ${theme.primaryTextClass} ${theme.fontClass} transition-all duration-[540ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[width,height,border-radius,transform] ${
          hidden ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100'
        } ${
          expanded
            ? `w-[408px] h-[176px] ${theme.radiusClass} px-4 pt-3.5 pb-3.5`
            : `w-[294px] h-[38px] ${theme.compactRadiusClass} px-2.5`
        }`}
        style={theme.surfaceStyle}
      >
        {/* Luminous glass shimmer sweep on expand */}
        {expanded && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-island-shimmer z-20"
            style={{
              background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.16), ${palette[0]}35, transparent)`
            }}
          />
        )}
        {/* Blurred album-art atmosphere inside the Liquid Glass */}
        {theme.showAlbumBackdrop && track?.coverDataUrl && (
          <img
            src={track.coverDataUrl}
            alt=""
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover scale-150 blur-3xl transition-opacity duration-700 ${theme.albumBackdropOpacity}`}
          />
        )}

        {/* Sci-fi HUD subtle telemetry grid for J.A.R.V.I.S. HUD theme */}
        {theme.showHudGrid && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(56,189,248,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.25) 1px, transparent 1px)',
              backgroundSize: '14px 14px'
            }}
          />
        )}

        {/* Dual-tone ambient glass sheen */}
        {theme.showAlbumBackdrop && (
          <>
            <div
              className="pointer-events-none absolute -top-12 -left-10 w-44 h-44 rounded-full opacity-[0.22] blur-3xl transition-colors duration-700"
              style={{ background: palette[0] }}
            />
            <div
              className="pointer-events-none absolute -bottom-14 -right-10 w-44 h-44 rounded-full opacity-[0.18] blur-3xl transition-colors duration-700"
              style={{ background: palette[1] }}
            />
          </>
        )}

        {/* Subtle top-edge specular light reflection */}
        {theme.showTopSpecular && (
          <div
            className="pointer-events-none absolute top-0 left-8 right-8 h-[1px] opacity-60"
            style={{
              background: `linear-gradient(90deg, transparent, ${palette[0]}aa, rgba(255,255,255,0.75), ${palette[1]}aa, transparent)`
            }}
          />
        )}

        {!expanded ? (
          /* Compact Pill State: Refined Liquid Glass with Two-Tone Title/Artist + 5-Bar Glow Spectrum */
          <>
            <div className="relative z-10 h-full flex items-center justify-between gap-2.5 animate-island-compact">
              <ArtworkBadge
                cover={track?.coverDataUrl ?? null}
                palette={palette}
                mode={settings.island.artworkMode}
                isPlaying={Boolean(track?.isPlaying)}
                size="sm"
              />
              <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap [mask-image:linear-gradient(90deg,transparent,black_7%,black_93%,transparent)]">
                {shouldMarquee ? (
                  <div className="inline-flex items-center gap-8 animate-marquee text-[12px] tracking-[-0.01em]">
                    <span>
                      <span
                        className={`font-semibold ${theme.primaryTextClass}`}
                        style={theme.titleFontStyle ? { fontFamily: theme.titleFontStyle } : undefined}
                      >
                        {track?.title ?? 'Aura Ready'}
                      </span>
                      {settings.island.showArtistInCompact && track?.artist && (
                        <span className={`font-medium ${theme.secondaryTextClass}`}>
                          {' '}· {track.artist}
                        </span>
                      )}
                    </span>
                    <span>
                      <span
                        className={`font-semibold ${theme.primaryTextClass}`}
                        style={theme.titleFontStyle ? { fontFamily: theme.titleFontStyle } : undefined}
                      >
                        {track?.title ?? 'Aura Ready'}
                      </span>
                      {settings.island.showArtistInCompact && track?.artist && (
                        <span className={`font-medium ${theme.secondaryTextClass}`}>
                          {' '}· {track.artist}
                        </span>
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="text-[12px] tracking-[-0.01em] truncate text-center">
                    <span
                      className={`font-semibold ${theme.primaryTextClass}`}
                      style={theme.titleFontStyle ? { fontFamily: theme.titleFontStyle } : undefined}
                    >
                      {track?.title ?? 'Aura Ready'}
                    </span>
                    {settings.island.showArtistInCompact && track?.artist && (
                      <span className={`font-medium ${theme.secondaryTextClass}`}>
                        {' '}· {track.artist}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {settings.island.showWaveform && (
                <div className="flex items-end gap-[2px] h-3.5 pr-0.5 shrink-0">
                  {[0, 3, 6, 10, 14].map((barIdx, i) => {
                    const val = track?.isPlaying
                      ? Math.max(0.24, audio.bars[barIdx] ?? 0.35 + audio.bass * 0.5)
                      : 0.2
                    const barColor = palette[i % palette.length]
                    return (
                      <span
                        key={i}
                        className="w-[2.5px] rounded-full transition-all duration-100"
                        style={{
                          height: `${Math.round(val * 100)}%`,
                          background: barColor,
                          boxShadow: track?.isPlaying ? `0 0 7px ${barColor}bb` : undefined
                        }}
                      />
                    )
                  })}
                </div>
              )}
            </div>

            {/* Ultra-sleek luminous hairline progress bar along bottom bevel */}
            {settings.island.showCompactProgress && track && track.durationMs > 0 && (
              <div
                className={`pointer-events-none absolute bottom-[1px] left-5 right-5 h-[2px] rounded-full ${theme.progressTrackClass} overflow-hidden`}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    background: theme.progressFillGradient,
                    boxShadow: `0 0 10px ${theme.accentDotColor}`
                  }}
                />
              </div>
            )}
          </>
        ) : (
          /* Expanded Flagship Liquid Glass Mini-Player with 3-Layer Staggered Spring Cascade */
          <div className="relative z-10 h-full flex flex-col justify-between">
            {/* Layer 1: Album Art + Track Info + Unified Glass Action Capsule */}
            <div className="flex items-center gap-3 animate-island-layer-1">
              <ArtworkBadge
                cover={track?.coverDataUrl ?? null}
                palette={palette}
                mode={settings.island.artworkMode}
                isPlaying={Boolean(track?.isPlaying)}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <div
                  className={`text-[14.5px] font-semibold tracking-[-0.015em] truncate ${theme.primaryTextClass} leading-tight`}
                  style={theme.titleFontStyle ? { fontFamily: theme.titleFontStyle, fontSize: '16.5px' } : undefined}
                >
                  {track ? track.title : 'No Track Playing'}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                  <span className={`text-[12px] font-medium ${theme.secondaryTextClass} truncate`}>
                    {track ? track.artist : 'Play Spotify, YouTube or Apple Music'}
                  </span>
                  {track?.sourceApp && (
                    <button
                      onClick={() => setShowSourcePicker((v) => !v)}
                      title="Click to switch active streaming app (Spotify, YouTube, Apple Music…)"
                      className={`shrink-0 px-2 py-[1.5px] rounded-full text-[9.5px] font-semibold tracking-wide transition hover:scale-105 active:scale-95 ${
                        preferredAppId
                          ? 'bg-[#0A84FF]/30 border border-[#5AC8FA]/60 text-[#5AC8FA]'
                          : theme.isLight
                            ? 'bg-black/[0.08] border border-black/[0.12] text-black/70 hover:bg-black/[0.14]'
                            : 'bg-white/[0.10] border border-white/[0.14] text-white/75 hover:bg-white/[0.18] hover:text-white'
                      }`}
                    >
                      {track.sourceApp} ▾
                    </button>
                  )}
                </div>
              </div>

              {/* Unified Machined Glass Utility Dock */}
              <div className={`flex items-center gap-0.5 p-1 rounded-full ${theme.dockBgClass}`}>
                <button
                  onClick={() => {
                    isHoveredRef.current = false
                    clearCollapseTimer()
                    setExpanded(false)
                    window.aura?.setIslandInteractive(false, false)
                    window.aura?.openKaraokeSearch()
                  }}
                  title="Find YouTube Karaoke for this song"
                  className={`w-7 h-7 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <Megaphone variant="duotone" size={14} sound volume={0.25} />
                </button>
                <button
                  onClick={() => {
                    isHoveredRef.current = false
                    clearCollapseTimer()
                    setExpanded(false)
                    window.aura?.setIslandInteractive(false, false)
                    window.aura?.toggleMinimizeAll()
                  }}
                  title="Minimize Dynamic Island to compact tab (keeps Glow & Lyrics on)"
                  className={`w-7 h-7 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <Eye variant="duotone" size={14} sound volume={0.25} />
                </button>
                <button
                  onClick={() => {
                    isHoveredRef.current = false
                    clearCollapseTimer()
                    setExpanded(false)
                    window.aura?.setIslandInteractive(false, false)
                    window.aura?.toggleStandby()
                  }}
                  title="Fullscreen StandBy Poster Mode (Ctrl+Shift+S)"
                  className={`w-7 h-7 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <Laptop variant="duotone" size={14} sound volume={0.25} />
                </button>
                <button
                  onClick={() => {
                    isHoveredRef.current = false
                    clearCollapseTimer()
                    setExpanded(false)
                    window.aura?.setIslandInteractive(false, false)
                    window.aura?.toggleLockScreen()
                  }}
                  title="Aura Custom Lock Screen (Ctrl+Alt+L)"
                  className={`w-7 h-7 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    isHoveredRef.current = false
                    clearCollapseTimer()
                    setExpanded(false)
                    window.aura?.setIslandInteractive(false, false)
                    window.aura?.openStudio()
                  }}
                  title="Open Aura Settings"
                  className={`w-7 h-7 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <ToggleLeft variant="duotone" size={14} sound volume={0.25} />
                </button>
              </div>
            </div>

            {/* Inline 1-Click Streaming Source Picker (when user clicks the Source Badge) */}
            {showSourcePicker ? (
              <div className="flex-1 flex flex-col justify-center gap-1.5 overflow-y-auto no-scrollbar py-1 animate-island-layer-1">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-55 px-1">
                  <span>Choose Active Stream ({sessions.length || 1})</span>
                  <button
                    onClick={() => setShowSourcePicker(false)}
                    className="hover:opacity-100 underline"
                  >
                    Done
                  </button>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    onClick={() => {
                      selectSource('')
                      setShowSourcePicker(false)
                    }}
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
                      !preferredAppId
                        ? 'bg-[#0A84FF] border-[#5AC8FA] text-white'
                        : 'bg-white/[0.06] border-white/10 text-white/75 hover:bg-white/[0.14]'
                    }`}
                  >
                    Auto
                  </button>
                  {sessions.map((s) => {
                    const pinned = preferredAppId === s.appId
                    return (
                      <button
                        key={s.appId}
                        onClick={() => {
                          selectSource(s.appId)
                          setShowSourcePicker(false)
                        }}
                        className={`shrink-0 max-w-[165px] px-2.5 py-1.5 rounded-xl text-left border transition flex items-center gap-1.5 ${
                          pinned
                            ? 'bg-[#0A84FF] border-[#5AC8FA] text-white'
                            : 'bg-white/[0.06] border-white/10 text-white/80 hover:bg-white/[0.14]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            s.isPlaying ? 'bg-[#30D158]' : 'bg-white/35'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold leading-none truncate">
                            {s.sourceApp}
                          </div>
                          <div className="text-[9.5px] opacity-65 truncate mt-0.5">{s.title}</div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* Layer 2: Interactive Apple Music-Style Luminous Scrub Bar */}
                <div className="space-y-1 animate-island-layer-2">
              <div
                onClick={handleSeekClick}
                title="Click to seek"
                className="group/bar relative py-1.5 cursor-pointer flex items-center"
              >
                <div
                  className={`relative h-[5px] group-hover/bar:h-[7px] w-full rounded-full ${theme.progressTrackClass} overflow-visible transition-all duration-200`}
                >
                  <div
                    className="relative h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${progressPct}%`,
                      background: theme.progressFillGradient,
                      boxShadow: `0 0 12px ${theme.accentDotColor}88`
                    }}
                  >
                    {/* Glowing scrubber thumb dot */}
                    <span
                      className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white opacity-0 group-hover/bar:opacity-100 scale-75 group-hover/bar:scale-100 transition-all duration-150"
                      style={{
                        boxShadow: `0 0 10px ${theme.accentDotColor}, 0 1px 4px rgba(0,0,0,0.8)`
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className={`flex justify-between text-[10px] font-mono tabular-nums ${theme.secondaryTextClass}`}>
                <span>{formatTime(livePosMs)}</span>
                <span>{formatTime(track?.durationMs ?? 0)}</span>
              </div>
            </div>

            {/* Layer 3: Bottom Controls: Live-Status Glass Toggles + Tactile Transport */}
            <div className="flex items-center justify-between pt-0.5 animate-island-layer-3">
              <button
                onClick={() =>
                  updateSettings({ glow: { ...settings.glow, enabled: !settings.glow.enabled } })
                }
                title="Toggle Edge Glow"
                className={`h-[30px] px-3 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 transition-all duration-200 active:scale-95 ${
                  settings.glow.enabled
                    ? `${theme.primaryTextClass} border ${
                        theme.isLight ? 'border-black/15' : 'border-white/20'
                      } shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]`
                    : theme.isLight
                      ? 'bg-black/[0.05] border border-black/[0.08] text-black/45 hover:text-black/80'
                      : 'bg-white/[0.05] border border-white/[0.08] text-white/45 hover:text-white/80 hover:bg-white/[0.09]'
                }`}
                style={
                  settings.glow.enabled
                    ? {
                        background: theme.isLight
                          ? `linear-gradient(135deg, ${palette[0]}30, rgba(0,0,0,0.06))`
                          : `linear-gradient(135deg, ${palette[0]}38, rgba(255,255,255,0.12))`,
                        boxShadow: `0 0 14px ${palette[0]}30, inset 0 1px 0 rgba(255,255,255,0.22)`
                      }
                    : undefined
                }
              >
                <span
                  className="w-1.5 h-1.5 rounded-full transition-colors"
                  style={{
                    background: settings.glow.enabled ? theme.accentDotColor : 'rgba(150,150,150,0.35)',
                    boxShadow: settings.glow.enabled ? `0 0 6px ${theme.accentDotColor}` : undefined
                  }}
                />
                <Lightbulb variant="duotone" size={13} sound volume={0.25} /> Glow
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.aura?.sendMediaCommand('previous')}
                  className={`w-8 h-8 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <SkipBack className="w-4 h-4 fill-current" />
                </button>
                <button
                  onClick={() => window.aura?.sendMediaCommand('playPause')}
                  className={`w-9 h-9 rounded-full ${theme.playBtnClass} hover:scale-105 active:scale-95 flex items-center justify-center transition`}
                  style={{
                    boxShadow: `0 4px 16px rgba(0,0,0,0.38), 0 0 16px ${theme.accentDotColor}45`
                  }}
                >
                  {track?.isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  onClick={() => window.aura?.sendMediaCommand('next')}
                  className={`w-8 h-8 rounded-full active:scale-90 flex items-center justify-center transition ${theme.buttonHoverClass}`}
                >
                  <SkipForward className="w-4 h-4 fill-current" />
                </button>
              </div>

              <button
                onClick={() =>
                  updateSettings({
                    lyrics: { ...settings.lyrics, enabled: !settings.lyrics.enabled }
                  })
                }
                title="Toggle Live Lyrics"
                className={`h-[30px] px-3 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 transition-all duration-200 active:scale-95 ${
                  settings.lyrics.enabled
                    ? `${theme.primaryTextClass} border ${
                        theme.isLight ? 'border-black/15' : 'border-white/20'
                      } shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]`
                    : theme.isLight
                      ? 'bg-black/[0.05] border border-black/[0.08] text-black/45 hover:text-black/80'
                      : 'bg-white/[0.05] border border-white/[0.08] text-white/45 hover:text-white/80 hover:bg-white/[0.09]'
                }`}
                style={
                  settings.lyrics.enabled
                    ? {
                        background: theme.isLight
                          ? `linear-gradient(135deg, ${palette[1]}30, rgba(0,0,0,0.06))`
                          : `linear-gradient(135deg, ${palette[1]}38, rgba(255,255,255,0.12))`,
                        boxShadow: `0 0 14px ${palette[1]}30, inset 0 1px 0 rgba(255,255,255,0.22)`
                      }
                    : undefined
                }
              >
                <span
                  className="w-1.5 h-1.5 rounded-full transition-colors"
                  style={{
                    background: settings.lyrics.enabled ? palette[1] : 'rgba(150,150,150,0.35)',
                    boxShadow: settings.lyrics.enabled ? `0 0 6px ${palette[1]}` : undefined
                  }}
                />
                <Message variant="duotone" size={13} sound volume={0.25} /> Lyrics
              </button>
            </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
