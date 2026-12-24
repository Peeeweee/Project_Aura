import React, { useEffect, useRef, useState } from 'react'
import { useAuraAudio, useAuraLyrics, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

/**
 * Live Desktop Wallpaper Mode:
 * Runs as a serene, bottom-layer ambient music canvas with blurred OKLCH liquid mesh,
 * minimalist Apple clock, and optional giant floating lyrics.
 */
export function WallpaperView(): React.ReactElement {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const lyrics = useAuraLyrics()
  const audio = useAuraAudio()
  const [clockText, setClockText] = useState('')
  const [dateText, setDateText] = useState('')
  const [nowMs, setNowMs] = useState(0)
  const rafRef = useRef(0)

  useEffect(() => {
    const tickClock = () => {
      const d = new Date()
      setClockText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }))
      setDateText(d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }))
    }
    tickClock()
    const t = setInterval(tickClock, 5000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const update = () => {
      if (track) {
        const base = track.isPlaying
          ? track.positionMs + (Date.now() - track.lastUpdatedAt)
          : track.positionMs
        setNowMs(base + settings.lyrics.offsetMs)
      }
      rafRef.current = requestAnimationFrame(update)
    }
    rafRef.current = requestAnimationFrame(update)
    return () => cancelAnimationFrame(rafRef.current)
  }, [track, settings.lyrics.offsetMs])

  const palette =
    settings.glow.colorMode === 'album' && track?.palette
      ? track.palette
      : settings.glow.customColors

  const lines = lyrics?.lines ?? []
  let activeLine = ''
  for (const l of lines) {
    if (nowMs >= l.startMs) activeLine = l.text
    else break
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06060A] text-white select-none pointer-events-none">
      {track?.coverDataUrl && (
        <img
          src={track.coverDataUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-[110px] opacity-45 saturate-150 transition-all duration-1000"
        />
      )}
      <div
        className="absolute -top-40 -left-40 w-[720px] h-[720px] rounded-full opacity-35 blur-[160px] transition-all duration-700"
        style={{
          background: palette[0],
          transform: `scale(${1 + audio.bass * 0.28})`
        }}
      />
      <div
        className="absolute -bottom-40 -right-40 w-[760px] h-[760px] rounded-full opacity-30 blur-[170px] transition-all duration-700"
        style={{
          background: palette[1],
          transform: `scale(${1 + audio.mid * 0.24})`
        }}
      />
      <div className="absolute inset-0 bg-black/35" />

      <div className="relative z-10 w-full h-full flex flex-col items-center justify-between py-20 px-16 text-center">
        {settings.wallpaper.showClock ? (
          <div>
            <div className="text-[116px] font-extralight tracking-tight leading-none text-white/85 tabular-nums drop-shadow-2xl">
              {clockText}
            </div>
            <div className="text-[20px] font-medium text-white/55 mt-2 tracking-wide">
              {dateText}
            </div>
          </div>
        ) : (
          <div />
        )}

        {settings.wallpaper.showLyrics && activeLine && (
          <div
            className="max-w-[960px] text-[42px] font-bold tracking-tight text-white/90 leading-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]"
            style={{ filter: `drop-shadow(0 0 24px ${palette[0]}66)` }}
          >
            {activeLine}
          </div>
        )}

        <div className="text-[14px] font-medium text-white/45 tracking-wide">
          {track ? `${track.title} — ${track.artist}` : 'Aura Live Wallpaper'}
        </div>
      </div>
    </div>
  )
}
