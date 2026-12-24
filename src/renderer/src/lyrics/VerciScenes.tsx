import React, { useEffect, useRef } from 'react'
import { LyricLine, LyricsStyle, TrackInfo } from '@shared/types'

interface VerciSceneProps {
  style: LyricsStyle
  lines: LyricLine[]
  activeIdx: number
  nowMs: number
  fontSize: number
  palette: [string, string, string, string]
  track: TrackInfo | null
}

function getWordProgress(nowMs: number, startMs: number, endMs: number): number {
  if (nowMs <= startMs) return 0
  if (nowMs >= endMs) return 1
  return (nowMs - startMs) / Math.max(1, endMs - startMs)
}

/**
 * 1. Verci Native iMessage Thread:
 * Alternating Apple Blue (#0A84FF) and Dark Gray (#262629) chat bubbles
 * with live word-by-word highlight inside the active bubble.
 */
function IMessageScene({ lines, activeIdx, nowMs, fontSize }: VerciSceneProps) {
  const start = Math.max(0, activeIdx - 2)
  const visible = lines.slice(start, Math.max(start + 1, activeIdx + 1))

  return (
    <div className="w-full max-w-[540px] mx-auto h-full flex flex-col justify-end gap-2 px-3 pt-8 pb-3 [mask-image:linear-gradient(180deg,transparent_0%,black_24%,black_100%)]">
      {visible.map((line, i) => {
        const realIdx = start + i
        const isMe = realIdx % 2 === 1
        const isCurrent = realIdx === activeIdx
        return (
          <div
            key={`${line.startMs}-${realIdx}`}
            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-lyric-enter`}
          >
            <div
              className={`max-w-[85%] px-4 py-2.5 rounded-[20px] leading-snug shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-all duration-300 ${
                isMe
                  ? 'bg-[#0A84FF] text-white rounded-br-[6px]'
                  : 'bg-[#262629]/[0.96] text-white rounded-bl-[6px] border border-white/10'
              } ${isCurrent ? 'opacity-100 scale-100' : 'opacity-65 scale-[0.97]'}`}
              style={{ fontSize: `${Math.max(15, Math.round(fontSize * 0.56))}px` }}
            >
              {isCurrent
                ? line.words.map((w, wIdx) => {
                    const p = getWordProgress(nowMs, w.startMs, w.endMs)
                    return (
                      <span
                        key={wIdx}
                        className="inline-block mr-[0.25em] transition-opacity duration-100 font-medium will-change-[opacity]"
                        style={{ opacity: 0.42 + Math.min(1, p * 2.2) * 0.58 }}
                      >
                        {w.text}
                      </span>
                    )
                  })
                : line.text}
            </div>
            {isCurrent && isMe && (
              <span className="text-[10px] text-white/45 mt-0.5 mr-1 font-medium">Delivered</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * 2. Verci iOS Lock-Screen Notifications Stack:
 * Frosted Apple notification banners with album art icon, artist sender, "now" tag,
 * and live word-by-word body.
 */
function IosNotificationsScene({ lines, activeIdx, nowMs, track, fontSize }: VerciSceneProps) {
  const start = Math.max(0, activeIdx - 1)
  const visible = lines.slice(start, Math.max(start + 1, activeIdx + 1))

  return (
    <div className="w-full max-w-[460px] mx-auto h-full flex flex-col justify-end gap-2 pt-6 pb-3 [mask-image:linear-gradient(180deg,transparent_0%,black_20%,black_100%)]">
      {visible.map((line, i) => {
        const realIdx = start + i
        const isCurrent = realIdx === activeIdx
        return (
          <div
            key={`${line.startMs}-${realIdx}`}
            className={`animate-lyric-enter rounded-[22px] px-4 py-3 bg-[#141418]/[0.92] border border-white/[0.14] shadow-[0_14px_38px_rgba(0,0,0,0.65)] transition-all duration-300 ${
              isCurrent ? 'opacity-100 scale-100' : 'opacity-55 scale-[0.96]'
            }`}
          >
            <div className="flex items-center gap-3">
              {track?.coverDataUrl ? (
                <img
                  src={track.coverDataUrl}
                  alt=""
                  className="w-9 h-9 rounded-[9px] object-cover shrink-0 shadow"
                />
              ) : (
                <div className="w-9 h-9 rounded-[9px] bg-white/15 shrink-0" />
              )}
              <div className="min-w-0 flex-1 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-white/90 truncate">
                    {track?.artist || 'Now Playing'}
                  </span>
                  <span className="text-[11px] text-white/40 shrink-0">
                    {isCurrent ? 'now' : '1s ago'}
                  </span>
                </div>
                <div
                  className="text-white/95 leading-snug mt-0.5"
                  style={{ fontSize: `${Math.max(14, Math.round(fontSize * 0.48))}px` }}
                >
                  {isCurrent
                    ? line.words.map((w, wIdx) => {
                        const p = getWordProgress(nowMs, w.startMs, w.endMs)
                        return (
                          <span
                            key={wIdx}
                            className="inline-block mr-[0.24em] transition-opacity duration-100 will-change-[opacity]"
                            style={{ opacity: 0.38 + Math.min(1, p * 2.2) * 0.62 }}
                          >
                            {w.text}
                          </span>
                        )
                      })
                    : line.text}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * 3. Verci Codestyle:
 * Types out lyrics character-by-character like live code in a macOS editor
 * with syntax coloring and a blinking crimson cursor.
 */
function CodestyleScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line) return null

  const lineProg = getWordProgress(nowMs, line.startMs, line.endMs)
  const visibleChars = Math.max(1, Math.ceil(line.text.length * Math.min(1, lineProg * 1.15)))
  const typed = line.text.slice(0, visibleChars)

  return (
    <div className="w-full max-w-[640px] mx-auto rounded-[16px] bg-[#0B0C10]/[0.94] border border-white/[0.13] shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden text-left">
      <div className="flex items-center justify-between px-3.5 py-2 bg-white/[0.04] border-b border-white/[0.07]">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
        </div>
        <span className="font-mono text-[10.5px] text-white/40">
          lyrics.ts · line {activeIdx + 1}
        </span>
      </div>
      <div
        className="px-4 py-3.5 font-mono leading-relaxed"
        style={{ fontSize: `${Math.max(15, Math.round(fontSize * 0.56))}px` }}
      >
        <span className="text-[#C084FC]">const</span>{' '}
        <span className="text-[#38BDF8]">verse</span>{' '}
        <span className="text-white/50">=</span>{' '}
        <span style={{ color: palette[0] }}>"{typed}</span>
        <span className="inline-block w-[2.5px] h-[1.05em] align-middle bg-[#FF3B5C] ml-0.5 animate-pulse" />
        <span style={{ color: palette[0] }}>"</span>
        <span className="text-white/40">;</span>
      </div>
    </div>
  )
}

/**
 * 4. Verci Silk Focus:
 * Each word starts softly blurred and snaps into razor-sharp focus right when sung.
 */
function SilkFocusScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line) return null

  return (
    <div
      key={`silk-${line.startMs}`}
      className="text-center font-semibold tracking-tight leading-tight px-6 py-3"
      style={{ fontSize: `${fontSize}px` }}
    >
      {line.words.map((w, idx) => {
        const p = getWordProgress(nowMs, w.startMs, w.endMs)
        const isSinging = p > 0 && p < 1
        const isSung = p >= 1
        const focusAmt = isSinging ? Math.min(1, p * 2.8) : isSung ? 0.85 : 0
        const blurPx = isSinging ? (1 - focusAmt) * 5.0 : isSung ? 0.8 : 5.5
        const opacity = isSinging ? 0.55 + focusAmt * 0.45 : isSung ? 0.78 : 0.26
        return (
          <span
            key={idx}
            className="inline-block mr-[0.28em] transition-transform duration-150 ease-out will-change-transform"
            style={{
              color: '#FFFFFF',
              opacity,
              transform: isSinging ? `scale(${1 + focusAmt * 0.06})` : 'scale(1)',
              filter: `blur(${blurPx.toFixed(2)}px) ${
                isSinging
                  ? `drop-shadow(0 0 18px ${palette[0]}dd)`
                  : 'drop-shadow(0 2px 8px rgba(0,0,0,0.9))'
              }`
            }}
          >
            {w.text}
          </span>
        )
      })}
    </div>
  )
}

/**
 * 5. Verci Slot Machine:
 * Drops 3 words at a time in a crisp mechanical vertical slot-reel.
 */
function SlotMachineScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line || line.words.length === 0) return null

  let currentWordIdx = 0
  for (let i = 0; i < line.words.length; i++) {
    if (nowMs >= line.words[i].startMs) currentWordIdx = i
  }

  const chunkStart = Math.floor(currentWordIdx / 3) * 3
  const trio = line.words.slice(chunkStart, chunkStart + 3)

  return (
    <div className="inline-flex items-center gap-3 px-6 py-3.5 rounded-[22px] bg-[#0A0A0E]/[0.88] border border-white/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      {trio.map((w, idx) => {
        const globalIdx = chunkStart + idx
        const active = globalIdx === currentWordIdx
        return (
          <span
            key={`${line.startMs}-${globalIdx}`}
            className="animate-lyric-enter font-extrabold tracking-tight transition-all duration-200"
            style={{
              fontSize: `${Math.round(fontSize * (active ? 1.08 : 0.86))}px`,
              color: active ? '#FFFFFF' : 'rgba(255,255,255,0.42)',
              filter: active ? `drop-shadow(0 0 16px ${palette[0]}cc)` : 'none'
            }}
          >
            {w.text}
          </span>
        )
      })}
    </div>
  )
}

/**
 * 6. Verci Constellation Canvas:
 * Draws glowing star nodes for each word and traces shimmering constellation lines
 * across the canvas as each word is sung.
 */
function ConstellationScene({ lines, activeIdx, nowMs, palette }: VerciSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const propsRef = useRef({ lines, activeIdx, nowMs, palette })
  propsRef.current = { lines, activeIdx, nowMs, palette }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    let rafId = 0

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const { lines: curLines, activeIdx: idx, nowMs: curMs, palette: pal } = propsRef.current
      const line = idx >= 0 ? curLines[idx] : null
      if (line && line.words.length > 0) {
        const count = line.words.length
        const padX = 56
        const spanX = Math.max(100, w - padX * 2)

        const nodes = line.words.map((word, i) => {
          const t = count === 1 ? 0.5 : i / (count - 1)
          const x = padX + t * spanX
          // Deterministic gentle constellation wave
          const seed = Math.sin((line.startMs + i * 73) * 0.017)
          const y = h * 0.5 + seed * (h * 0.24)
          const prog = getWordProgress(curMs, word.startMs, word.endMs)
          return { x, y, word: word.text, prog }
        })

        // Draw smoothly-traced constellation lines
        for (let i = 0; i < nodes.length - 1; i++) {
          const a = nodes[i]
          const b = nodes[i + 1]
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.strokeStyle = 'rgba(255,255,255,0.14)'
          ctx.lineWidth = 1
          ctx.stroke()

          if (a.prog > 0) {
            const trace = Math.min(1, a.prog * 1.25)
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(a.x + (b.x - a.x) * trace, a.y + (b.y - a.y) * trace)
            ctx.strokeStyle = `${pal[0]}dd`
            ctx.lineWidth = 2.2
            ctx.stroke()
          }
        }

        // Draw stars + word labels
        for (const n of nodes) {
          const isLit = n.prog > 0
          const isActive = n.prog > 0 && n.prog < 1
          ctx.beginPath()
          ctx.arc(n.x, n.y, isActive ? 5.5 : isLit ? 3.5 : 2.5, 0, Math.PI * 2)
          ctx.fillStyle = isLit ? '#FFFFFF' : 'rgba(255,255,255,0.35)'
          ctx.shadowColor = isLit ? pal[0] : 'transparent'
          ctx.shadowBlur = isActive ? 16 : isLit ? 8 : 0
          ctx.fill()
          ctx.shadowBlur = 0

          ctx.font = `${isActive ? '700 17px' : '600 14px'} -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
          ctx.textAlign = 'center'
          ctx.fillStyle = isActive
            ? '#FFFFFF'
            : isLit
              ? 'rgba(255,255,255,0.88)'
              : 'rgba(255,255,255,0.34)'
          ctx.fillText(n.word, n.x, n.y - 14)
        }
      }

      rafId = requestAnimationFrame(draw)
    }

    rafId = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return <canvas ref={canvasRef} className="w-full h-full block" />
}

/**
 * 7. Verci Magnetic Particles Canvas:
 * Samples the active lyric word into hundreds of glowing micro-dots
 * that smoothly snap and morph into letter shapes as each word hits!
 */
function MagneticDotsScene({ lines, activeIdx, nowMs, palette }: VerciSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wordRef = useRef('')
  const paletteRef = useRef(palette)
  paletteRef.current = palette

  const line = activeIdx >= 0 ? lines[activeIdx] : null
  let activeWord = ''
  if (line && line.words.length > 0) {
    for (const w of line.words) {
      if (nowMs >= w.startMs) activeWord = w.text
    }
    if (!activeWord) activeWord = line.words[0].text
  }
  wordRef.current = activeWord

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const offscreen = document.createElement('canvas')
    const offCtx = offscreen.getContext('2d')!

    interface Particle {
      x: number
      y: number
      tx: number
      ty: number
      vx: number
      vy: number
      colorIdx: number
    }

    const PARTICLE_COUNT = 420
    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      x: Math.random() * 600,
      y: Math.random() * 180,
      tx: 300,
      ty: 90,
      vx: 0,
      vy: 0,
      colorIdx: i % 4
    }))

    let lastSampledWord = ''
    let rafId = 0

    const sampleWordTargets = (text: string, w: number, h: number) => {
      offscreen.width = w
      offscreen.height = h
      offCtx.clearRect(0, 0, w, h)
      if (!text) return

      const size = Math.min(92, Math.max(44, Math.floor((w * 0.78) / Math.max(3, text.length * 0.62))))
      offCtx.fillStyle = '#FFFFFF'
      offCtx.font = `900 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
      offCtx.textAlign = 'center'
      offCtx.textBaseline = 'middle'
      offCtx.fillText(text, w / 2, h / 2)

      const img = offCtx.getImageData(0, 0, w, h).data
      const pts: [number, number][] = []
      const step = 4
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          if (img[(y * w + x) * 4 + 3] > 140) {
            pts.push([x, y])
          }
        }
      }

      if (pts.length === 0) return
      for (let i = 0; i < particles.length; i++) {
        const [tx, ty] = pts[Math.floor((i / particles.length) * pts.length)]
        particles[i].tx = tx
        particles[i].ty = ty
      }
    }

    const render = () => {
      const w = Math.max(200, canvas.clientWidth)
      const h = Math.max(100, canvas.clientHeight)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        lastSampledWord = ''
      }

      if (wordRef.current !== lastSampledWord) {
        lastSampledWord = wordRef.current
        sampleWordTargets(lastSampledWord, w, h)
      }

      ctx.clearRect(0, 0, w, h)
      const pal = paletteRef.current

      for (const p of particles) {
        // Snappy high-tension spring physics so words lock in cleanly even on fast verses
        p.vx = (p.vx + (p.tx - p.x) * 0.28) * 0.66
        p.vy = (p.vy + (p.ty - p.y) * 0.28) * 0.66
        p.x += p.vx
        p.y += p.vy

        ctx.fillStyle = p.colorIdx === 0 ? '#FFFFFF' : pal[p.colorIdx % pal.length]
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return <canvas ref={canvasRef} className="w-full h-full block" />
}

/**
 * 8. Verci Apple Cash / Payment Alert:
 * Each lyric arrives as a sleek titanium Apple Cash transfer card.
 */
function AppleCashScene({ lines, activeIdx, nowMs, track, fontSize }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line) return null
  const amount = ((activeIdx + 1) * 1.25).toFixed(2)

  return (
    <div
      key={`cash-${line.startMs}`}
      className="animate-lyric-enter w-full max-w-[440px] mx-auto rounded-[24px] p-4 bg-gradient-to-br from-[#1C1C22] to-[#0D0D11] border border-white/[0.16] shadow-[0_22px_54px_rgba(0,0,0,0.75)] text-left"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-white text-black text-[10.5px] font-bold tracking-tight">
             Cash
          </span>
          <span className="text-[11.5px] text-white/55 truncate max-w-[180px]">
            {track?.artist || 'Artist'}
          </span>
        </div>
        <span className="text-[14px] font-bold text-[#30D158] font-mono">+${amount}</span>
      </div>
      <div
        className="font-semibold text-white leading-snug"
        style={{ fontSize: `${Math.max(16, Math.round(fontSize * 0.56))}px` }}
      >
        {line.words.map((w, idx) => {
          const p = getWordProgress(nowMs, w.startMs, w.endMs)
          return (
            <span
              key={idx}
              className="inline-block mr-[0.25em] transition-opacity duration-100"
              style={{ opacity: 0.38 + Math.min(1, p * 2.2) * 0.62 }}
            >
              {w.text}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/**
 * 9. Verci 3D Perspective Wall:
 * Words land one by one on a sleek angled 3D-drifting typographic wall.
 */
function Wall3DScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line) return null

  return (
    <div className="w-full flex items-center justify-center" style={{ perspective: '760px' }}>
      <div
        key={`wall-${line.startMs}`}
        className="animate-lyric-enter max-w-[660px] text-center font-black leading-[1.12] tracking-tight px-6"
        style={{
          fontSize: `${Math.round(fontSize * 1.06)}px`,
          transform: 'rotateY(-12deg) rotateX(6deg)',
          transformStyle: 'preserve-3d'
        }}
      >
        {line.words.map((w, idx) => {
          const p = getWordProgress(nowMs, w.startMs, w.endMs)
          const visible = p > 0
          return (
            <span
              key={idx}
              className="inline-block mr-[0.26em] transition-all duration-200 ease-out"
              style={{
                opacity: visible ? 1 : 0.14,
                color: visible ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
                transform: visible ? 'translateZ(24px) scale(1)' : 'translateZ(-30px) scale(0.9)',
                filter:
                  p > 0 && p < 1
                    ? `drop-shadow(0 0 18px ${palette[0]}dd)`
                    : 'drop-shadow(0 6px 14px rgba(0,0,0,0.85))'
              }}
            >
              {w.text}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/**
 * 10. Verci Fisheye Lens:
 * Tight 5-line lyric stack curved & magnified through a center glass lens.
 */
function FisheyeScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const offsets = [-2, -1, 0, 1, 2]
  return (
    <div className="w-full flex flex-col items-center justify-center gap-0.5">
      {offsets.map((off) => {
        const idx = activeIdx + off
        const line = idx >= 0 && idx < lines.length ? lines[idx] : null
        if (!line) return null
        const abs = Math.abs(off)
        const scale = abs === 0 ? 1.14 : abs === 1 ? 0.8 : 0.58
        const opacity = abs === 0 ? 1 : abs === 1 ? 0.52 : 0.24
        return (
          <div
            key={`${line.startMs}-${idx}`}
            className="font-bold tracking-tight transition-all duration-250 leading-tight text-center max-w-[680px] truncate"
            style={{
              fontSize: `${Math.round(fontSize * 0.85)}px`,
              transform: `scale(${scale})`,
              opacity,
              color: '#FFFFFF',
              filter:
                abs === 0
                  ? `drop-shadow(0 0 18px ${palette[0]}cc) drop-shadow(0 3px 10px rgba(0,0,0,0.9))`
                  : `blur(${abs * 0.6}px)`
            }}
          >
            {abs === 0
              ? line.words.map((w, wIdx) => {
                  const p = getWordProgress(nowMs, w.startMs, w.endMs)
                  return (
                    <span
                      key={wIdx}
                      className="inline-block mr-[0.25em]"
                      style={{ opacity: 0.45 + Math.min(1, p * 2.2) * 0.55 }}
                    >
                      {w.text}
                    </span>
                  )
                })
              : line.text}
          </div>
        )
      })}
    </div>
  )
}

/**
 * 11. Verci Visual Keyword Icons:
 * Pops contextual glowing symbols beside emotional/visual keywords as they are sung.
 */
const KEYWORD_VISUALS: [RegExp, string][] = [
  [/^(love|heart|mahal|puso|affection|kiss)$/i, '❤️'],
  [/^(fire|burn|flame|hot|apoy)$/i, '🔥'],
  [/^(star|stars|sky|heaven|langit|tala)$/i, '✨'],
  [/^(moon|night|midnight|gabi|buwan|dark)$/i, '🌙'],
  [/^(sun|light|shine|ilaw|araw|bright|glow)$/i, '☀️'],
  [/^(rain|cry|tears|ulan|luha|water|ocean|sea)$/i, '💧'],
  [/^(music|song|dance|rhythm|beat|melody|sing)$/i, '🎵'],
  [/^(time|clock|forever|minutes|seconds|oras)$/i, '⏳'],
  [/^(eyes|see|look|mata|tingin)$/i, '👀'],
  [/^(home|house|bahay|world|mundo)$/i, '🌍']
]

function getKeywordVisual(word: string): string | null {
  const clean = word.replace(/[^\p{L}]/gu, '')
  for (const [rx, icon] of KEYWORD_VISUALS) {
    if (rx.test(clean)) return icon
  }
  return null
}

function VisualIconsScene({ lines, activeIdx, nowMs, fontSize, palette }: VerciSceneProps) {
  const line = activeIdx >= 0 ? lines[activeIdx] : null
  if (!line) return null

  return (
    <div
      key={`vis-${line.startMs}`}
      className="animate-lyric-enter text-center font-bold tracking-tight leading-snug px-6"
      style={{ fontSize: `${fontSize}px` }}
    >
      {line.words.map((w, idx) => {
        const p = getWordProgress(nowMs, w.startMs, w.endMs)
        const icon = getKeywordVisual(w.text)
        const active = p > 0
        return (
          <span
            key={idx}
            className="inline-flex items-center gap-1 mr-[0.28em] transition-all duration-150"
            style={{
              color: '#FFFFFF',
              opacity: 0.38 + Math.min(1, p * 2.2) * 0.62,
              transform: p > 0 && p < 1 ? 'translateY(-3px) scale(1.04)' : 'translateY(0)',
              filter:
                p > 0 && p < 1
                  ? `drop-shadow(0 0 16px ${palette[0]}dd)`
                  : 'drop-shadow(0 2px 8px rgba(0,0,0,0.9))'
            }}
          >
            {icon && (
              <span
                className="inline-block transition-transform duration-200"
                style={{
                  fontSize: `${Math.round(fontSize * 0.85)}px`,
                  transform: active ? 'scale(1.15) rotate(-6deg)' : 'scale(0.6)',
                  opacity: active ? 1 : 0.2
                }}
              >
                {icon}
              </span>
            )}
            <span>{w.text}</span>
          </span>
        )
      })}
    </div>
  )
}

export const VERCI_STYLES: LyricsStyle[] = [
  'imessage',
  'ios-notifications',
  'codestyle',
  'silk-focus',
  'slot-machine',
  'constellation',
  'magnetic-dots',
  'apple-cash',
  'wall-3d',
  'fisheye',
  'visual-icons'
]

export function VerciSceneRenderer(props: VerciSceneProps): React.ReactElement | null {
  switch (props.style) {
    case 'imessage':
      return <IMessageScene {...props} />
    case 'ios-notifications':
      return <IosNotificationsScene {...props} />
    case 'codestyle':
      return <CodestyleScene {...props} />
    case 'silk-focus':
      return <SilkFocusScene {...props} />
    case 'slot-machine':
      return <SlotMachineScene {...props} />
    case 'constellation':
      return <ConstellationScene {...props} />
    case 'magnetic-dots':
      return <MagneticDotsScene {...props} />
    case 'apple-cash':
      return <AppleCashScene {...props} />
    case 'wall-3d':
      return <Wall3DScene {...props} />
    case 'fisheye':
      return <FisheyeScene {...props} />
    case 'visual-icons':
      return <VisualIconsScene {...props} />
    default:
      return null
  }
}
