import React, { useEffect, useRef, useState } from 'react'
import { Lock, Unlock, Play, Pause, SkipBack, SkipForward, Delete } from 'lucide-react'
import { MusicNote2 } from 'jiggicons-react'
import { useActivePalette, useAuraAudio, useAuraLyrics, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function LockScreenView(): React.ReactElement {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const lyrics = useAuraLyrics()
  const audio = useAuraAudio()
  const palette = useActivePalette(settings, track)

  const [now, setNow] = useState(() => new Date())
  const [livePosMs, setLivePosMs] = useState(0)
  const [showPinPad, setShowPinPad] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const rafRef = useRef(0)

  const requiredPin = (settings.lockScreen?.passcode || '').trim()
  const hasPin = requiredPin.length >= 4

  // Live clock (updates every second)
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // High-precision playback clock for synced lyrics & scrub bar
  useEffect(() => {
    const songOffset =
      (track && settings.lyrics.perSongOffsets?.[track.id]) ?? settings.lyrics.offsetMs ?? 0
    const tick = () => {
      if (track) {
        const base = track.isPlaying
          ? track.positionMs + (Date.now() - track.lastUpdatedAt)
          : track.positionMs
        setLivePosMs(base + songOffset)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [track, settings.lyrics.offsetMs, settings.lyrics.perSongOffsets])

  const triggerUnlock = () => {
    setUnlocking(true)
    setTimeout(() => {
      window.aura?.unlockLockScreen()
    }, 260)
  }

  const handleDigit = (digit: string) => {
    if (pinError || unlocking) return
    const next = (pinInput + digit).slice(0, requiredPin.length)
    setPinInput(next)
    if (next.length === requiredPin.length) {
      if (next === requiredPin) {
        triggerUnlock()
      } else {
        setPinError(true)
        setTimeout(() => {
          setPinInput('')
          setPinError(false)
        }, 520)
      }
    }
  }

  // Keyboard support: type PIN digits, Backspace, or Space/Enter to open PIN / unlock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hasPin) {
        if (/^[0-9]$/.test(e.key)) {
          setShowPinPad(true)
          handleDigit(e.key)
        } else if (e.key === 'Backspace') {
          setPinInput((p) => p.slice(0, -1))
        } else if (e.key === 'Escape') {
          setShowPinPad(false)
          setPinInput('')
        } else if (e.key === ' ' || e.key === 'Enter') {
          setShowPinPad(true)
        }
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        triggerUnlock()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const timeHours = now.getHours() % 12 || 12
  const timeMinutes = now.getMinutes().toString().padStart(2, '0')
  const dateLabel = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })

  const lines = lyrics?.lines ?? []
  let activeLine = null as (typeof lines)[number] | null
  for (let i = 0; i < lines.length; i++) {
    if (livePosMs >= lines[i].startMs) activeLine = lines[i]
    else break
  }

  const progressPct =
    track && track.durationMs > 0 ? Math.min(100, (livePosMs / track.durationMs) * 100) : 0

  const clockStyle = settings.lockScreen?.clockStyle ?? 'modern'
  const clockFont =
    clockStyle === 'serif'
      ? "'Instrument Serif', Georgia, serif"
      : clockStyle === 'mono'
        ? "'JetBrains Mono', ui-monospace, monospace"
        : "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif"

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-[#050508] text-white select-none flex flex-col items-center justify-between py-12 px-8 transition-all duration-300 ${
        unlocking ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
    >
      {/* Full-Bleed Blurred Album Artwork + Breathing Liquid Mesh */}
      {track?.coverDataUrl && (
        <img
          src={track.coverDataUrl}
          alt=""
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-[95px] opacity-45 saturate-150 transition-all duration-1000"
        />
      )}
      <div
        className="pointer-events-none absolute -top-44 -left-44 w-[680px] h-[680px] rounded-full opacity-30 blur-[150px] transition-all duration-700"
        style={{
          background: palette[0],
          transform: `scale(${1 + audio.bass * 0.22})`
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-44 -right-44 w-[700px] h-[700px] rounded-full opacity-28 blur-[160px] transition-all duration-700"
        style={{
          background: palette[1],
          transform: `scale(${1 + audio.mid * 0.18})`
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-black/25 to-black/65" />

      {/* Top Section: Lock Status + Giant Apple Lock Screen Date & Clock */}
      <div className="relative z-10 flex flex-col items-center text-center mt-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.08] border border-white/[0.14] backdrop-blur-xl text-[11px] font-medium text-white/75 mb-4">
          <Lock className="w-3 h-3 text-white/80" />
          <span>Aura Lock Screen</span>
        </div>

        <div className="text-[20px] font-medium tracking-tight text-white/80 drop-shadow-md">
          {dateLabel}
        </div>
        <div
          className="text-[116px] leading-[1.02] font-bold tracking-[-0.04em] text-white/95 tabular-nums mt-1"
          style={{
            fontFamily: clockFont,
            textShadow: `0 10px 40px rgba(0,0,0,0.45), 0 0 40px ${palette[0]}35`
          }}
        >
          {timeHours}:{timeMinutes}
        </div>
      </div>

      {/* Middle Section: Either iOS Frosted Glass PIN Pad OR Live Synced Lyric Line */}
      <div className="relative z-10 w-full max-w-2xl flex flex-col items-center justify-center my-auto">
        {showPinPad && hasPin ? (
          <div
            className={`flex flex-col items-center p-7 rounded-[32px] bg-black/45 border border-white/[0.16] backdrop-blur-2xl shadow-2xl transition-transform ${
              pinError ? 'animate-bounce border-red-400/70' : ''
            }`}
          >
            <div className="text-[14px] font-semibold text-white/85 mb-4">
              {pinError ? 'Incorrect Passcode' : 'Enter Aura Passcode'}
            </div>

            {/* PIN Dots */}
            <div className="flex items-center gap-3.5 mb-6">
              {Array.from({ length: requiredPin.length }).map((_, i) => (
                <span
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                    i < pinInput.length
                      ? 'bg-white border-white scale-110'
                      : 'border-white/45 bg-transparent'
                  }`}
                />
              ))}
            </div>

            {/* iOS Circular Glass Keypad */}
            <div className="grid grid-cols-3 gap-3.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  onClick={() => handleDigit(d)}
                  className="w-16 h-16 rounded-full bg-white/[0.11] hover:bg-white/[0.22] active:scale-95 border border-white/[0.15] text-[24px] font-medium text-white flex items-center justify-center transition"
                >
                  {d}
                </button>
              ))}
              <button
                onClick={() => {
                  setShowPinPad(false)
                  setPinInput('')
                }}
                className="w-16 h-16 rounded-full hover:bg-white/[0.08] text-[12px] font-medium text-white/65 hover:text-white flex items-center justify-center transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDigit('0')}
                className="w-16 h-16 rounded-full bg-white/[0.11] hover:bg-white/[0.22] active:scale-95 border border-white/[0.15] text-[24px] font-medium text-white flex items-center justify-center transition"
              >
                0
              </button>
              <button
                onClick={() => setPinInput((p) => p.slice(0, -1))}
                className="w-16 h-16 rounded-full hover:bg-white/[0.08] text-white/70 hover:text-white flex items-center justify-center transition"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          settings.lockScreen?.showLyrics &&
          activeLine && (
            <div className="text-center space-y-1.5 px-6 max-w-xl animate-lyric-enter">
              <div
                className="text-[28px] font-bold leading-snug tracking-tight text-white"
                style={{ textShadow: `0 4px 20px rgba(0,0,0,0.65), 0 0 24px ${palette[0]}66` }}
              >
                {activeLine.text}
              </div>
              {settings.lyrics.showRomanized && activeLine.romanized && (
                <div
                  className="text-[15px] font-semibold"
                  style={{ color: settings.lyrics.romanizedColor || '#38BDF8' }}
                >
                  {activeLine.romanized}
                </div>
              )}
              {settings.lyrics.showTranslation && activeLine.translation && (
                <div
                  className="text-[15px] font-medium"
                  style={{ color: settings.lyrics.translationColor || '#FDE68A' }}
                >
                  {activeLine.translation}
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* Bottom Section: Liquid Glass Music Widget + Unlock Pill */}
      <div className="relative z-10 w-full max-w-[440px] flex flex-col items-center gap-5">
        {settings.lockScreen?.showMediaControls && track && (
          <div
            className="w-full rounded-[26px] p-4 backdrop-blur-2xl"
            style={{
              background: 'linear-gradient(175deg, rgba(24,24,32,0.72) 0%, rgba(10,10,15,0.82) 100%)',
              border: '1px solid rgba(255,255,255,0.16)',
              boxShadow: `0 20px 50px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.22)`
            }}
          >
            <div className="flex items-center gap-3.5">
              {track.coverDataUrl ? (
                <img
                  src={track.coverDataUrl}
                  alt=""
                  className="w-12 h-12 rounded-[12px] object-cover ring-1 ring-white/20 shadow-lg"
                />
              ) : (
                <div className="w-12 h-12 rounded-[12px] bg-white/10 flex items-center justify-center">
                  <MusicNote2 variant="duotone" size={20} className="text-white/70" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold truncate text-white">{track.title}</div>
                <div className="text-[12.5px] text-white/60 truncate">{track.artist}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => window.aura?.sendMediaCommand('previous')}
                  className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white/80 hover:text-white transition"
                >
                  <SkipBack className="w-4 h-4 fill-current" />
                </button>
                <button
                  onClick={() => window.aura?.sendMediaCommand('playPause')}
                  className="w-9 h-9 rounded-full bg-white text-black hover:scale-105 active:scale-95 flex items-center justify-center transition shadow-lg"
                >
                  {track.isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  onClick={() => window.aura?.sendMediaCommand('next')}
                  className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white/80 hover:text-white transition"
                >
                  <SkipForward className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>

            {/* Interactive Scrub Bar */}
            <div className="mt-3 space-y-1">
              <div
                onClick={(e) => {
                  if (track.durationMs <= 0) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                  window.aura?.sendMediaCommand('seek', Math.round(ratio * track.durationMs))
                }}
                className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden cursor-pointer"
              >
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${progressPct}%`,
                    background: `linear-gradient(90deg, ${palette[0]}, ${palette[1]})`
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono tabular-nums text-white/45">
                <span>{formatTime(livePosMs)}</span>
                <span>{formatTime(track.durationMs)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Unlock Button / Hint Pill */}
        {!showPinPad && (
          <button
            onClick={() => {
              if (hasPin) setShowPinPad(true)
              else triggerUnlock()
            }}
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.10] hover:bg-white/[0.18] active:scale-95 border border-white/[0.18] backdrop-blur-xl text-[12.5px] font-semibold text-white/90 transition shadow-lg"
          >
            <Unlock className="w-3.5 h-3.5 text-white/80 group-hover:scale-110 transition-transform" />
            <span>{hasPin ? 'Unlock with Passcode' : 'Click or Press Space to Unlock'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
