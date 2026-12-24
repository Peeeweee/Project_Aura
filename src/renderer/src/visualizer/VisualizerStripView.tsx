import React from 'react'
import { useActivePalette, useAuraAudio, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

/**
 * Zero-Overhead Floating Desktop Audio Visualizer Strip.
 * Runs inside the Unified Overlay (0 extra Electron processes / 0 MB extra RAM!)
 * and hovers cleanly above the Windows taskbar with 3 selectable styles: Bars, Wave, Mirror.
 */
export function VisualizerStripView(): React.ReactElement | null {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const audio = useAuraAudio()
  const palette = useActivePalette(settings, track)

  if (!settings.visualizer?.enabled) return null

  const style = settings.visualizer.style ?? 'bars'
  const isPlaying = Boolean(track?.isPlaying)

  // Build 32 smooth bars from the 24 FFT bands
  const bars: number[] = []
  for (let i = 0; i < 32; i++) {
    const srcIdx = Math.min(23, Math.floor((i / 32) * 24))
    const raw = audio.bars[srcIdx] ?? 0
    const idleWave = 0.1 + 0.06 * Math.sin(i * 0.45)
    bars.push(isPlaying ? Math.max(0.08, Math.min(1, raw * 1.15 + audio.bass * 0.18)) : idleWave)
  }

  return (
    <div className="pointer-events-none fixed bottom-1.5 left-1/2 -translate-x-1/2 z-30 flex items-end justify-center">
      <div
        className="px-4 py-2 rounded-full flex items-end justify-center gap-[3.5px] transition-opacity duration-500"
        style={{
          height: '46px',
          background: 'linear-gradient(180deg, rgba(16,16,22,0.58) 0%, rgba(6,6,10,0.72) 100%)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
          opacity: isPlaying ? 0.96 : 0.45
        }}
      >
        {style === 'bars' &&
          bars.map((val, i) => {
            const pct = Math.round(val * 100)
            const c = i < 11 ? palette[0] : i < 22 ? palette[1] : palette[2]
            return (
              <span
                key={i}
                className="w-[4px] rounded-full transition-all duration-75"
                style={{
                  height: `${Math.max(12, pct)}%`,
                  background: `linear-gradient(180deg, #ffffffcc 0%, ${c} 55%, ${c}88 100%)`,
                  boxShadow: isPlaying && val > 0.45 ? `0 0 8px ${c}aa` : undefined
                }}
              />
            )
          })}

        {style === 'mirror' &&
          bars.map((val, i) => {
            const pct = Math.round(val * 100)
            const c = palette[i % 3]
            return (
              <div key={i} className="h-full flex items-center">
                <span
                  className="w-[4px] rounded-full transition-all duration-75"
                  style={{
                    height: `${Math.max(14, pct)}%`,
                    background: c,
                    boxShadow: isPlaying && val > 0.45 ? `0 0 8px ${c}aa` : undefined
                  }}
                />
              </div>
            )
          })}

        {style === 'wave' && (
          <svg width="248" height="30" viewBox="0 0 248 30" className="overflow-visible">
            <defs>
              <linearGradient id="aura-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={palette[0]} />
                <stop offset="50%" stopColor={palette[1]} />
                <stop offset="100%" stopColor={palette[2]} />
              </linearGradient>
            </defs>
            <path
              d={
                bars
                  .map((val, i) => {
                    const x = (i / 31) * 248
                    const y = 27 - val * 24
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
                  })
                  .join(' ')
              }
              fill="none"
              stroke="url(#aura-wave-grad)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                filter: isPlaying ? `drop-shadow(0 0 6px ${palette[0]})` : undefined
              }}
            />
          </svg>
        )}
      </div>
    </div>
  )
}
