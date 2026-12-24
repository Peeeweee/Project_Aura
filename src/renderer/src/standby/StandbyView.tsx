import React, { useEffect, useRef, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, X, Check, Heart, Film } from 'lucide-react'
import { Camera, Clock, MusicNote2 } from 'jiggicons-react'
import { LyricLine, SavedLyricQuote } from '@shared/types'
import { useAuraAudio, useAuraLyrics, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

async function generateLyricCardPng(
  title: string,
  artist: string,
  coverDataUrl: string | null,
  palette: [string, string, string, string],
  excerptLines: string[]
): Promise<string> {
  const w = 1080
  const h = 1350
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Rich mesh gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, '#09090F')
  grad.addColorStop(0.5, palette[0])
  grad.addColorStop(1, palette[1])
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // Soft dark scrim for Apple Music elegance
  ctx.fillStyle = 'rgba(8, 8, 14, 0.62)'
  ctx.fillRect(0, 0, w, h)

  // Load album cover if present
  let img: HTMLImageElement | null = null
  if (coverDataUrl) {
    img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => resolve(null)
      el.src = coverDataUrl
    })
  }

  // Top Header: Album Art + Song Info
  const pad = 88
  const artSize = 132
  if (img) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(pad, pad, artSize, artSize, 24)
    ctx.clip()
    ctx.drawImage(img, pad, pad, artSize, artSize)
    ctx.restore()
  }

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '700 44px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(title.slice(0, 26), pad + artSize + 36, pad + 58)

  ctx.fillStyle = 'rgba(255,255,255,0.68)'
  ctx.font = '500 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText(artist.slice(0, 34), pad + artSize + 36, pad + 108)

  // Main Lyric Quote Lines (wrapped cleanly)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 62px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  let y = 410
  const maxWidth = w - pad * 2

  for (const line of excerptLines.slice(0, 4)) {
    const words = line.split(' ')
    let current = ''
    for (const word of words) {
      const test = current ? `${current} ${word}` : word
      if (ctx.measureText(test).width > maxWidth && current) {
        ctx.fillText(current, pad, y)
        y += 84
        current = word
      } else {
        current = test
      }
    }
    if (current) {
      ctx.fillText(current, pad, y)
      y += 102
    }
  }

  // Subtle Aura signature footer
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.fillText('AURA · LIVE LYRICS', pad, h - 76)

  return canvas.toDataURL('image/png')
}

export function StandbyView(): React.ReactElement {
  const { settings, updateSettings } = useAuraSettings()
  const track = useAuraTrack()
  const lyrics = useAuraLyrics()
  const audio = useAuraAudio()
  const [nowMs, setNowMs] = useState(0)
  const [clockText, setClockText] = useState('')
  const [savedPath, setSavedPath] = useState<string | null>(null)
  const [recordingReel, setRecordingReel] = useState(false)
  const [reelProgress, setReelProgress] = useState(0)
  const [reelSaved, setReelSaved] = useState(false)
  const nowMsRef = useRef(0)
  const linesRef = useRef<LyricLine[]>([])
  const activeLineRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef(0)

  const songOffset =
    track && settings.lyrics.perSongOffsets?.[track.id] !== undefined
      ? settings.lyrics.perSongOffsets[track.id]
      : settings.lyrics.offsetMs

  // Esc key exits StandBy mode cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') window.aura?.toggleStandby()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Live minimalist clock
  useEffect(() => {
    const updateClock = () => {
      const d = new Date()
      setClockText(
        d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
      )
    }
    updateClock()
    const t = setInterval(updateClock, 5000)
    return () => clearInterval(t)
  }, [])

  // High-precision playback clock
  useEffect(() => {
    const update = () => {
      if (track) {
        const base = track.isPlaying
          ? track.positionMs + (Date.now() - track.lastUpdatedAt)
          : track.positionMs
        setNowMs(base + songOffset)
      }
      rafRef.current = requestAnimationFrame(update)
    }
    rafRef.current = requestAnimationFrame(update)
    return () => cancelAnimationFrame(rafRef.current)
  }, [track, songOffset])

  const lines = lyrics?.lines ?? []
  nowMsRef.current = nowMs
  linesRef.current = lines
  let activeIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (nowMs >= lines[i].startMs) activeIdx = i
    else break
  }

  // Auto-scroll active lyric into center
  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [activeIdx])

  const palette =
    settings.glow.colorMode === 'album' && track?.palette
      ? track.palette
      : settings.glow.customColors

  const progressPct =
    track && track.durationMs > 0 ? Math.min(100, (nowMs / track.durationMs) * 100) : 0

  const handleExportCard = async () => {
    if (!track) return
    const start = Math.max(0, activeIdx)
    const excerpt =
      lines.length > 0
        ? lines.slice(start, start + 3).map((l) => l.text)
        : [`Listening to ${track.title}`, `by ${track.artist}`]
    const dataUrl = await generateLyricCardPng(
      track.title,
      track.artist,
      track.coverDataUrl,
      palette,
      excerpt
    )
    const safeName = `${track.title}-${track.artist}`.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 48)
    const outPath = await window.aura?.exportLyricCard(dataUrl, `${safeName}.png`)
    if (outPath) {
      setSavedPath(outPath)
      setTimeout(() => setSavedPath(null), 3200)
    }
  }

  const toggleSaveQuote = (line: LyricLine) => {
    if (!track) return
    const existing = settings.savedQuotes ?? []
    const qId = `${track.id}::${line.startMs}`
    const already = existing.some((q) => q.id === qId)
    const next: SavedLyricQuote[] = already
      ? existing.filter((q) => q.id !== qId)
      : [
          {
            id: qId,
            text: line.text,
            romanized: line.romanized ?? null,
            translation: line.translation ?? null,
            title: track.title,
            artist: track.artist,
            coverDataUrl: track.coverDataUrl,
            palette,
            timestampMs: line.startMs,
            savedAt: Date.now()
          },
          ...existing
        ].slice(0, 120)
    updateSettings({ savedQuotes: next })
  }

  const handleRecordReel = async () => {
    if (!track || recordingReel) return
    setRecordingReel(true)
    setReelProgress(0)

    try {
      const w = 720
      const h = 1280
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!

      let coverImg: HTMLImageElement | null = null
      if (track.coverDataUrl) {
        coverImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => resolve(null)
          el.src = track.coverDataUrl!
        })
      }

      const stream = canvas.captureStream(30)
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm'
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      const durationMs = 8000
      const startAt = performance.now()
      recorder.start(250)

      const wrapText = (text: string, maxW: number): string[] => {
        const words = text.split(/\s+/)
        const out: string[] = []
        let cur = ''
        for (const wd of words) {
          const test = cur ? `${cur} ${wd}` : wd
          if (ctx.measureText(test).width > maxW && cur) {
            out.push(cur)
            cur = wd
          } else {
            cur = test
          }
        }
        if (cur) out.push(cur)
        return out
      }

      await new Promise<void>((resolve) => {
        const drawFrame = (now: number) => {
          const elapsed = now - startAt
          const pct = Math.min(1, elapsed / durationMs)
          setReelProgress(Math.round(pct * 100))

          // Animated liquid mesh backdrop
          const grad = ctx.createLinearGradient(0, 0, w, h)
          grad.addColorStop(0, '#07070C')
          grad.addColorStop(0.48 + Math.sin(elapsed * 0.0012) * 0.12, palette[0])
          grad.addColorStop(1, palette[1])
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = 'rgba(7,7,12,0.60)'
          ctx.fillRect(0, 0, w, h)

          // Spinning Album Vinyl at top-center
          const cx = w / 2
          const cy = 320
          const r = 150
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate((elapsed / 1000) * 0.45)
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.clip()
          if (coverImg) {
            ctx.drawImage(coverImg, -r, -r, r * 2, r * 2)
          } else {
            ctx.fillStyle = palette[0]
            ctx.fillRect(-r, -r, r * 2, r * 2)
          }
          ctx.restore()
          ctx.beginPath()
          ctx.arc(cx, cy, 24, 0, Math.PI * 2)
          ctx.fillStyle = '#09090D'
          ctx.fill()
          ctx.lineWidth = 3
          ctx.strokeStyle = 'rgba(255,255,255,0.28)'
          ctx.stroke()

          // Track Title + Artist
          ctx.textAlign = 'center'
          ctx.fillStyle = '#FFFFFF'
          ctx.font = '700 34px "Plus Jakarta Sans", sans-serif'
          ctx.fillText(track.title.slice(0, 32), cx, 530)
          ctx.fillStyle = 'rgba(255,255,255,0.65)'
          ctx.font = '500 22px "Plus Jakarta Sans", sans-serif'
          ctx.fillText(track.artist.slice(0, 36), cx, 566)

          // Live synced lyrics
          const curMs = nowMsRef.current
          const allL = linesRef.current
          let idx = -1
          for (let i = 0; i < allL.length; i++) {
            if (curMs >= allL[i].startMs) idx = i
            else break
          }
          const curLine = idx >= 0 ? allL[idx] : null
          const nextL = idx >= 0 && idx < allL.length - 1 ? allL[idx + 1] : null

          let y = 700
          if (curLine) {
            ctx.fillStyle = '#FFFFFF'
            ctx.font = '800 44px "Plus Jakarta Sans", sans-serif'
            for (const row of wrapText(curLine.text, w - 110).slice(0, 3)) {
              ctx.fillText(row, cx, y)
              y += 56
            }
            if (settings.lyrics.showRomanized && curLine.romanized) {
              ctx.fillStyle = settings.lyrics.romanizedColor || '#38BDF8'
              ctx.font = '600 24px "Plus Jakarta Sans", sans-serif'
              for (const row of wrapText(curLine.romanized, w - 120).slice(0, 2)) {
                ctx.fillText(row, cx, y + 6)
                y += 34
              }
            }
            if (settings.lyrics.showTranslation && curLine.translation) {
              ctx.fillStyle = settings.lyrics.translationColor || '#FDE68A'
              ctx.font = '600 24px "Plus Jakarta Sans", sans-serif'
              for (const row of wrapText(curLine.translation, w - 120).slice(0, 2)) {
                ctx.fillText(row, cx, y + 10)
                y += 34
              }
            }
            if (nextL) {
              ctx.fillStyle = 'rgba(255,255,255,0.38)'
              ctx.font = '600 28px "Plus Jakarta Sans", sans-serif'
              ctx.fillText(nextL.text.slice(0, 38), cx, y + 48)
            }
          }

          // Footer badge
          ctx.fillStyle = 'rgba(255,255,255,0.35)'
          ctx.font = '600 18px "Plus Jakarta Sans", sans-serif'
          ctx.fillText('AURA · LIVE LYRIC REEL', cx, h - 56)

          if (elapsed < durationMs) {
            requestAnimationFrame(drawFrame)
          } else {
            recorder.onstop = () => resolve()
            recorder.stop()
          }
        }
        requestAnimationFrame(drawFrame)
      })

      const blob = new Blob(chunks, { type: 'video/webm' })
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          const s = String(reader.result || '')
          resolve(s.includes(',') ? s.split(',')[1] : s)
        }
        reader.readAsDataURL(blob)
      })
      const safeName = `${track.title}-${track.artist}-reel`
        .replace(/[^a-z0-9-_]+/gi, '_')
        .slice(0, 52)
      const saved = await window.aura?.exportReelVideo(base64, `${safeName}.webm`)
      if (saved) {
        setReelSaved(true)
        setTimeout(() => setReelSaved(false), 3500)
      }
    } finally {
      setRecordingReel(false)
      setReelProgress(0)
    }
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06060A] text-white select-none">
      {/* Liquid Mesh Blurred Album Backdrop */}
      {track?.coverDataUrl && (
        <img
          src={track.coverDataUrl}
          alt=""
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-[90px] opacity-45 saturate-150 transition-all duration-1000"
        />
      )}
      <div
        className="pointer-events-none absolute -top-40 -left-40 w-[620px] h-[620px] rounded-full opacity-30 blur-[140px] transition-all duration-700"
        style={{
          background: palette[0],
          transform: `scale(${1 + audio.bass * 0.25})`
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-40 -right-40 w-[680px] h-[680px] rounded-full opacity-25 blur-[150px] transition-all duration-700"
        style={{
          background: palette[1],
          transform: `scale(${1 + audio.mid * 0.2})`
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-black/45" />

      {/* Top Bar: Minimal Clock + Hover Actions */}
      <div className="relative z-20 flex items-center justify-between px-10 pt-8">
        <div>
          {settings.standby.showClock && (
            <div className="text-[28px] font-light tracking-tight text-white/75 tabular-nums">
              {clockText}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Romanization Toggle */}
          <button
            onClick={() =>
              updateSettings({
                lyrics: { ...settings.lyrics, showRomanized: !settings.lyrics.showRomanized }
              })
            }
            title="Toggle Romanized Lyrics (Romaji / Romaja / Pinyin)"
            className={`px-3 py-1.5 rounded-full border text-[12px] font-semibold backdrop-blur-xl transition ${
              settings.lyrics.showRomanized
                ? 'bg-white text-black border-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
            }`}
          >
            Romaji / ABC
          </button>

          {/* Quick Translation Toggle + Target Language Selector */}
          <div className="inline-flex items-center rounded-full bg-white/10 border border-white/15 backdrop-blur-xl overflow-hidden">
            <button
              onClick={() =>
                updateSettings({
                  lyrics: { ...settings.lyrics, showTranslation: !settings.lyrics.showTranslation }
                })
              }
              className={`px-3 py-1.5 text-[12px] font-semibold transition ${
                settings.lyrics.showTranslation
                  ? 'bg-[#0A84FF] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              Translate
            </button>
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
              className="bg-black/40 text-white text-[11.5px] font-semibold px-2 py-1.5 outline-none cursor-pointer border-l border-white/15"
            >
              <option value="en">EN</option>
              <option value="tl">TL</option>
              <option value="es">ES</option>
              <option value="it">IT</option>
              <option value="de">DE</option>
              <option value="fr">FR</option>
              <option value="ko">KO</option>
              <option value="ja">JA</option>
              <option value="zh-CN">ZH</option>
            </select>
          </div>

          <button
            onClick={handleRecordReel}
            disabled={recordingReel || !track}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-[12.5px] font-medium backdrop-blur-xl transition ${
              recordingReel
                ? 'bg-[#FF375F]/30 border-[#FF375F]/70 text-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15'
            }`}
            title="Record an 8-second 9:16 vertical animated Lyric Reel (.webm) for TikTok / IG Stories"
          >
            {recordingReel ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#FF375F] animate-pulse" /> Recording{' '}
                {reelProgress}%
              </>
            ) : reelSaved ? (
              <>
                <Check className="w-4 h-4 text-[#30D158]" /> Reel Saved!
              </>
            ) : (
              <>
                <Film className="w-4 h-4" /> Record 8s Reel
              </>
            )}
          </button>

          <button
            onClick={handleExportCard}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[12.5px] font-medium backdrop-blur-xl transition"
          >
            {savedPath ? (
              <>
                <Check className="w-4 h-4 text-[#30D158]" /> Saved & Copied!
              </>
            ) : (
              <>
                <Camera variant="duotone" size={16} sound volume={0.25} /> Export Lyric Card
              </>
            )}
          </button>
          <button
            onClick={() =>
              updateSettings({
                standby: { ...settings.standby, vinylSpin: !settings.standby.vinylSpin }
              })
            }
            title="Toggle Vinyl Mode"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition"
          >
            <MusicNote2 variant="duotone" size={16} sound volume={0.25} />
          </button>
          <button
            onClick={() =>
              updateSettings({
                standby: { ...settings.standby, showClock: !settings.standby.showClock }
              })
            }
            title="Toggle Clock"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition"
          >
            <Clock variant="duotone" size={16} sound volume={0.25} />
          </button>
          <button
            onClick={() => window.aura?.toggleStandby()}
            title="Exit StandBy (Esc)"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 border border-white/15 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="relative z-10 h-[calc(100%-88px)] grid grid-cols-12 items-center gap-12 px-16 pb-12">
        {/* Left: Artwork & Playback Controls */}
        <div className="col-span-5 flex flex-col items-center text-center">
          <div
            className={`relative w-[340px] h-[340px] shadow-[0_36px_90px_rgba(0,0,0,0.75)] transition-transform duration-300 ${
              settings.standby.vinylSpin ? 'rounded-full' : 'rounded-[28px]'
            } overflow-hidden border border-white/15 ${
              settings.standby.vinylSpin && track?.isPlaying ? 'animate-vinyl' : ''
            }`}
            style={{
              transform: `scale(${1 + audio.bass * 0.035})`
            }}
          >
            {track?.coverDataUrl ? (
              <img src={track.coverDataUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-white/10 flex items-center justify-center">
                <MusicNote2 variant="duotone" size={64} className="text-white/35" />
              </div>
            )}
            {settings.standby.vinylSpin && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#09090D] border-4 border-white/25 shadow-inner" />
              </div>
            )}
          </div>

          <div className="mt-8 w-full max-w-[360px]">
            <div className="text-[26px] font-bold tracking-tight truncate">
              {track ? track.title : 'Waiting for Music'}
            </div>
            <div className="text-[16px] text-white/60 truncate mt-1">
              {track ? track.artist : 'Play Spotify, Apple Music, or YouTube Music'}
            </div>

            {/* Progress Bar */}
            <div className="mt-6 space-y-1.5">
              <div
                onClick={(e) => {
                  if (!track || track.durationMs <= 0) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                  window.aura?.sendMediaCommand('seek', Math.round(ratio * track.durationMs))
                }}
                className="h-2 w-full rounded-full bg-white/15 overflow-hidden cursor-pointer"
              >
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${progressPct}%`,
                    background: `linear-gradient(90deg, ${palette[0]}, ${palette[1]})`
                  }}
                />
              </div>
              <div className="flex justify-between text-[11.5px] font-mono text-white/45">
                <span>{formatTime(nowMs)}</span>
                <span>{formatTime(track?.durationMs ?? 0)}</span>
              </div>
            </div>

            {/* Playback Buttons */}
            <div className="mt-5 flex items-center justify-center gap-7">
              <button
                onClick={() => window.aura?.sendMediaCommand('previous')}
                className="text-white/75 hover:text-white transition"
              >
                <SkipBack className="w-6 h-6" />
              </button>
              <button
                onClick={() => window.aura?.sendMediaCommand('playPause')}
                className="w-14 h-14 rounded-full bg-white text-black hover:scale-105 flex items-center justify-center transition shadow-2xl"
              >
                {track?.isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </button>
              <button
                onClick={() => window.aura?.sendMediaCommand('next')}
                className="text-white/75 hover:text-white transition"
              >
                <SkipForward className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Giant Scrollable Apple Music Word-by-Word Lyrics */}
        <div className="col-span-7 h-[78vh] overflow-y-auto no-scrollbar pr-6 space-y-6 [mask-image:linear-gradient(180deg,transparent,black_14%,black_86%,transparent)]">
          {lines.length === 0 ? (
            <div className="h-full flex items-center justify-center text-white/40 text-[22px] font-medium">
              {track ? 'No synced lyrics available for this track' : 'Start playing a track…'}
            </div>
          ) : (
            <div className="py-[28vh] space-y-6">
              {lines.map((line, i) => {
                const isActive = i === activeIdx
                const isPast = i < activeIdx
                const isBookmarked = Boolean(
                  track && (settings.savedQuotes ?? []).some((q) => q.id === `${track.id}::${line.startMs}`)
                )
                return (
                  <div
                    key={`${line.startMs}-${i}`}
                    ref={isActive ? activeLineRef : undefined}
                    onClick={() => window.aura?.sendMediaCommand('seek', line.startMs)}
                    className={`group/line relative cursor-pointer transition-all duration-500 origin-left pr-10 ${
                      isActive
                        ? 'scale-[1.03] opacity-100'
                        : isPast
                          ? 'text-white/30 hover:text-white/60'
                          : 'text-white/40 hover:text-white/70'
                    }`}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleSaveQuote(line)
                      }}
                      title={isBookmarked ? 'Remove from Lyric Vault' : 'Save line to Lyric Vault'}
                      className={`absolute right-0 top-2 p-2 rounded-full transition ${
                        isBookmarked
                          ? 'text-[#FF375F] opacity-100 bg-white/10'
                          : 'text-white/50 opacity-0 group-hover/line:opacity-100 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                    <div className="text-[36px] font-bold leading-tight tracking-tight">
                      {isActive ? (
                        line.words.map((w, wIdx) => {
                          const prog =
                            nowMs <= w.startMs
                              ? 0
                              : nowMs >= w.endMs
                                ? 1
                                : (nowMs - w.startMs) / Math.max(1, w.endMs - w.startMs)
                          const eased = Math.pow(Math.max(0, Math.min(1, prog)), 0.72)
                          const lead = Math.min(100, Math.round(eased * 100) + 12)
                          const trail = Math.max(0, Math.round(eased * 100) - 8)
                          const isSinging = prog > 0 && prog < 1
                          return (
                            <span
                              key={wIdx}
                              className="inline-block mr-[0.26em] transition-transform duration-150"
                              style={{
                                transform: isSinging ? 'translateY(-2.5px) scale(1.03)' : 'translateY(0)',
                                backgroundImage: `linear-gradient(90deg, #ffffff ${trail}%, rgba(255,255,255,0.36) ${lead}%)`,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                filter: isSinging
                                  ? `drop-shadow(0 0 20px ${palette[0]}dd)`
                                  : 'none'
                              }}
                            >
                              {w.text}
                            </span>
                          )
                        })
                      ) : (
                        line.text
                      )}
                    </div>
                    {settings.lyrics.showRomanized && line.romanized && (
                      <div
                        className="text-[19px] font-medium mt-1 tracking-normal"
                        style={{
                          color: settings.lyrics.romanizedColor || '#38BDF8',
                          opacity: isActive ? 0.96 : 0.55
                        }}
                      >
                        {line.romanized}
                      </div>
                    )}
                    {settings.lyrics.showBackgroundVocals && line.bgVocal && (
                      <div
                        className="text-[18px] italic mt-0.5"
                        style={{ color: palette[1], opacity: isActive ? 0.9 : 0.45 }}
                      >
                        ({line.bgVocal})
                      </div>
                    )}
                    {settings.lyrics.showTranslation && line.translation && (
                      <div
                        className="text-[18px] mt-1 font-medium"
                        style={{
                          color: settings.lyrics.translationColor || '#FDE68A',
                          opacity: isActive ? 0.94 : 0.52
                        }}
                      >
                        {line.translation}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
