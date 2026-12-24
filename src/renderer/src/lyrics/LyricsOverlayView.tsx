import React, { useEffect, useRef, useState } from 'react'
import { Lock, Move } from 'lucide-react'
import { LyricLine, LyricsFont } from '@shared/types'
import { useActivePalette, useAuraLyrics, useAuraSettings, useAuraTrack } from '../shared/useAuraState'
import { VERCI_STYLES, VerciSceneRenderer } from './VerciScenes'

const FONT_STACKS: Record<LyricsFont, string> = {
  'sf-pro': "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
  'inter-display': "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
  'editorial-serif': "'Instrument Serif', 'Georgia', serif",
  'minimal-mono': "'JetBrains Mono', 'SF Mono', ui-monospace, monospace",
  'soft-rounded': "'Nunito', 'SF Pro Rounded', sans-serif",
  'poster-bold': "'Syne', 'Plus Jakarta Sans', sans-serif"
}

declare global {
  interface Window {
    __AURA_LIGHT_BG__?: boolean
  }
}

function WordSpan({
  text,
  progress,
  accentColor,
  isAppleFluid,
  isLightBg
}: {
  text: string
  progress: number
  accentColor: string
  isAppleFluid: boolean
  isLightBg: boolean
}) {
  const clamped = Math.max(0, Math.min(1, progress))
  // Front-loaded vocal attack curve so each syllable lights up crisply right on the beat
  const eased = Math.pow(clamped, 0.72)
  const isActive = clamped > 0 && clamped < 1
  const lead = Math.min(100, Math.round(eased * 100) + 12)
  const trail = Math.max(0, Math.round(eased * 100) - 8)

  const fgActive = isLightBg ? 'rgba(15,17,22,1)' : 'rgba(255,255,255,1)'
  const fgIdle = isLightBg ? 'rgba(15,17,22,0.32)' : 'rgba(255,255,255,0.34)'

  return (
    <span
      className="inline-block mr-[0.27em] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
      style={{
        transform: isAppleFluid && isActive ? 'translateY(-2.5px) scale(1.03)' : 'translateY(0)',
        backgroundImage: `linear-gradient(90deg, ${fgActive} ${trail}%, ${fgIdle} ${lead}%)`,
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        filter: isLightBg
          ? isActive && isAppleFluid
            ? `drop-shadow(0 0 10px ${accentColor}55)`
            : 'none'
          : isActive && isAppleFluid
            ? `drop-shadow(0 0 16px ${accentColor}cc) drop-shadow(0 2px 6px rgba(0,0,0,0.7))`
            : 'drop-shadow(0 2px 6px rgba(0,0,0,0.75))'
      }}
    >
      {text}
    </span>
  )
}

export function LyricsOverlayView(): React.ReactElement {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const lyrics = useAuraLyrics()
  const [nowMs, setNowMs] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [isLightBg, setIsLightBg] = useState<boolean>(() => Boolean(window.__AURA_LIGHT_BG__))
  const rafRef = useRef(0)

  useEffect(() => {
    const onLightBg = (e: Event) => {
      setIsLightBg(Boolean((e as CustomEvent<boolean>).detail))
    }
    window.addEventListener('aura-light-bg', onLightBg)
    return () => window.removeEventListener('aura-light-bg', onLightBg)
  }, [])

  const songOffset =
    track && settings.lyrics.perSongOffsets?.[track.id] !== undefined
      ? settings.lyrics.perSongOffsets[track.id]
      : settings.lyrics.offsetMs

  const trackRef = useRef(track)
  trackRef.current = track
  const offsetRef = useRef(songOffset)
  offsetRef.current = songOffset

  // Drift-free phase-locked 60 FPS lyric clock (never restarts 4x/sec, zero backward jitter!)
  useEffect(() => {
    let lastFrame = performance.now()
    let smoothMs = 0
    let lastTrackId = ''

    const update = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastFrame))
      lastFrame = now
      const t = trackRef.current
      const off = offsetRef.current

      if (t) {
        const targetMs =
          (t.isPlaying ? t.positionMs + (Date.now() - t.lastUpdatedAt) : t.positionMs) + off

        if (t.id !== lastTrackId || !t.isPlaying) {
          lastTrackId = t.id
          smoothMs = targetMs
        } else {
          smoothMs += dt
          const err = targetMs - smoothMs
          // Snap immediately on manual seek (>450ms jump), otherwise gently phase-lock
          if (Math.abs(err) > 450) {
            smoothMs = targetMs
          } else {
            smoothMs += err * 0.18
          }
        }
        setNowMs(smoothMs)
      } else {
        lastTrackId = ''
        smoothMs = 0
        setNowMs(0)
      }
      rafRef.current = requestAnimationFrame(update)
    }
    rafRef.current = requestAnimationFrame(update)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const activePalette = useActivePalette(settings, track)
  const palette =
    settings.lyrics.colorMode === 'white'
      ? (['#FFFFFF', '#5AC8FA', '#BF5AF2', '#FFFFFF'] as [string, string, string, string])
      : activePalette

  const lines = lyrics?.lines ?? []

  let activeIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (nowMs >= lines[i].startMs) {
      activeIdx = i
    } else {
      break
    }
  }

  const prevLine: LyricLine | null = activeIdx > 0 ? lines[activeIdx - 1] : null
  const activeLine: LyricLine | null = activeIdx >= 0 ? lines[activeIdx] : null
  const nextLine: LyricLine | null =
    activeIdx >= 0 && activeIdx < lines.length - 1 ? lines[activeIdx + 1] : lines[0] ?? null

  const alignClass =
    settings.lyrics.alignment === 'left'
      ? 'text-left items-start'
      : settings.lyrics.alignment === 'right'
        ? 'text-right items-end'
        : 'text-center items-center'

  const style = settings.lyrics.style
  const isPill = style === 'karaoke-pill'
  const isEditorial = style === 'editorial'
  const isAppleFluid = style === 'apple-fluid'
  const isCinema = style === 'cinema-subtitle'
  const isCard = style === 'floating-card'
  const isVerciScene = VERCI_STYLES.includes(style)
  const effectiveLightInk = isLightBg && !isPill && !isCard && !isCinema
  const showDragChrome = !settings.lyrics.locked && hovered

  const renderActiveWords = (line: LyricLine) => {
    if (!settings.lyrics.smartWordTiming && lyrics?.isEstimated) {
      return (
        <span
          className={effectiveLightInk ? 'text-[#0F1116]' : 'text-white'}
          style={{
            filter: effectiveLightInk ? 'none' : `drop-shadow(0 0 14px ${palette[0]}cc)`
          }}
        >
          {line.text}
        </span>
      )
    }

    return line.words.map((w, idx) => {
      const progress =
        nowMs <= w.startMs
          ? 0
          : nowMs >= w.endMs
            ? 1
            : (nowMs - w.startMs) / Math.max(1, w.endMs - w.startMs)
      return (
        <WordSpan
          key={`${line.startMs}-${idx}`}
          text={w.text}
          progress={progress}
          accentColor={palette[0]}
          isAppleFluid={isAppleFluid || isEditorial || isCard}
          isLightBg={effectiveLightInk}
        />
      )
    })
  }

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative w-full h-full flex flex-col justify-center px-6 py-4 transition-all duration-300 ${alignClass} ${
        showDragChrome ? 'rounded-[22px] bg-black/35 ring-1 ring-white/20' : ''
      }`}
      style={{ fontFamily: FONT_STACKS[settings.lyrics.fontFamily] ?? FONT_STACKS['sf-pro'] }}
    >
      {/* Floating drag bar — only visible when unlocked AND hovered */}
      {showDragChrome && (
        <div className="drag-region absolute top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-black/85 border border-white/15 text-[11px] text-white/85 shadow-xl z-20">
          <Move className="w-3 h-3 text-[#5AC8FA]" />
          <span>Drag to move</span>
          <button
            onClick={() => window.aura?.setLyricsLocked(true)}
            className="no-drag ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-black font-semibold hover:opacity-90 transition"
          >
            <Lock className="w-2.5 h-2.5" /> Lock
          </button>
        </div>
      )}

      {/* Main Lyrics Stage — zero muddy gray oval smudge; text ink adapts reactively to bright vs dark backgrounds! */}
      <div
        className={`relative w-full flex flex-col justify-center gap-1.5 transition-all duration-500 ${alignClass} ${
          isPill
            ? 'px-7 py-4 rounded-[26px] bg-[#08080C]/[0.88] border border-white/15'
            : isCard
              ? 'px-6 py-4 rounded-[22px] bg-[#09090F]/[0.90] border border-white/15'
              : isCinema
                ? 'px-6 py-2.5 rounded-[12px] bg-black/[0.78]'
                : ''
        }`}
      >
        {/* Floating Card mini track header */}
        {isCard && track && (
          <div className="flex items-center gap-2.5 mb-1.5 opacity-85">
            {track.coverDataUrl && (
              <img
                src={track.coverDataUrl}
                alt=""
                className="w-5 h-5 rounded-[5px] object-cover shadow"
              />
            )}
            <span className="text-[11.5px] font-medium text-white/70 truncate">
              {track.title} · {track.artist}
            </span>
          </div>
        )}

        {!track || !lyrics || lines.length === 0 ? (
          showDragChrome ? (
            <div className="text-white/60 text-[14px] font-medium">
              {track ? `No synced lyrics for “${track.title}”` : 'Play any song to see live lyrics'}
            </div>
          ) : null
        ) : isVerciScene ? (
          <div className="w-full h-full min-h-[240px] flex items-center justify-center py-2">
            <VerciSceneRenderer
              style={style}
              lines={lines}
              activeIdx={activeIdx}
              nowMs={nowMs}
              fontSize={settings.lyrics.fontSize}
              palette={palette as [string, string, string, string]}
              track={track}
            />
          </div>
        ) : (
          <>
            {/* Previous Line */}
            {(isAppleFluid || isCard) && prevLine && (
              <div
                key={`prev-${prevLine.startMs}`}
                className="font-semibold transition-all duration-500 leading-snug tracking-tight"
                style={{
                  color: effectiveLightInk ? 'rgba(15, 17, 22, 0.42)' : 'rgba(255, 255, 255, 0.4)',
                  fontSize: `${Math.round(settings.lyrics.fontSize * 0.56)}px`,
                  filter: effectiveLightInk
                    ? 'none'
                    : 'blur(0.4px) drop-shadow(0 2px 6px rgba(0,0,0,0.75))'
                }}
              >
                {prevLine.text}
              </div>
            )}

            {/* Active Word-by-Word Line */}
            {activeLine ? (
              <div
                key={`active-${activeLine.startMs}`}
                className={`animate-lyric-enter leading-[1.18] tracking-[-0.025em] ${
                  isEditorial ? 'font-black uppercase tracking-[0.02em]' : 'font-bold'
                }`}
                style={{ fontSize: `${settings.lyrics.fontSize}px` }}
              >
                {renderActiveWords(activeLine)}
              </div>
            ) : (
              <div className="flex items-center gap-2 py-2">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{
                      background: palette[dot % palette.length],
                      animationDelay: `${dot * 180}ms`
                    }}
                  />
                ))}
              </div>
            )}

            {/* Romanized Pronunciation Layer (Romaji / Romaja / Pinyin) */}
            {settings.lyrics.showRomanized && activeLine?.romanized && (
              <div
                className="font-semibold leading-snug tracking-normal"
                style={{
                  color: effectiveLightInk ? '#0369A1' : settings.lyrics.romanizedColor || '#38BDF8',
                  opacity: 0.96,
                  fontSize: `${Math.round(settings.lyrics.fontSize * 0.5)}px`,
                  filter: effectiveLightInk ? 'none' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.8))'
                }}
              >
                {activeLine.romanized}
              </div>
            )}

            {/* Background Vocal Layer (Apple Music style) */}
            {settings.lyrics.showBackgroundVocals && activeLine?.bgVocal && (
              <div
                className="italic font-medium leading-tight tracking-tight"
                style={{
                  color: effectiveLightInk ? 'rgba(15, 17, 22, 0.65)' : palette[0],
                  opacity: 0.88,
                  fontSize: `${Math.round(settings.lyrics.fontSize * 0.52)}px`,
                  filter: effectiveLightInk ? 'none' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.8))'
                }}
              >
                ({activeLine.bgVocal})
              </div>
            )}

            {/* Live Translation Layer */}
            {settings.lyrics.showTranslation && activeLine?.translation && (
              <div
                className="font-semibold leading-snug"
                style={{
                  color: effectiveLightInk ? '#92400E' : settings.lyrics.translationColor || '#FDE68A',
                  opacity: 0.95,
                  fontSize: `${Math.round(settings.lyrics.fontSize * 0.5)}px`,
                  filter: effectiveLightInk ? 'none' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.8))'
                }}
              >
                {activeLine.translation}
              </div>
            )}

            {/* Upcoming Line */}
            {!isCinema && nextLine && nextLine !== activeLine && (
              <div
                key={`next-${nextLine.startMs}`}
                className="font-semibold transition-all duration-500 leading-snug tracking-tight"
                style={{
                  color: effectiveLightInk ? 'rgba(15, 17, 22, 0.55)' : 'rgba(255, 255, 255, 0.54)',
                  fontSize: `${Math.round(settings.lyrics.fontSize * 0.62)}px`,
                  filter: effectiveLightInk
                    ? 'none'
                    : isAppleFluid
                      ? 'blur(0.25px) drop-shadow(0 2px 6px rgba(0,0,0,0.75))'
                      : 'drop-shadow(0 2px 6px rgba(0,0,0,0.75))'
                }}
              >
                {nextLine.text}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
