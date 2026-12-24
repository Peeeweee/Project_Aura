import React, { useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Lock, Unlock } from 'lucide-react'
import { MusicNote2 } from 'jiggicons-react'
import { useAuraAudio, useAuraSettings, useAuraTrack } from '../shared/useAuraState'

/**
 * Standalone Draggable Desktop Widget:
 * Supports 3 physical-inspired modes: Spinning Vinyl, Clear CD Jewel Case, and Retro Cassette Tape.
 */
export function VinylWidgetView(): React.ReactElement {
  const { settings } = useAuraSettings()
  const track = useAuraTrack()
  const audio = useAuraAudio()
  const [hovered, setHovered] = useState(false)

  const palette =
    settings.glow.colorMode === 'album' && track?.palette
      ? track.palette
      : settings.glow.customColors

  const style = settings.vinylWidget.style
  const isPlaying = Boolean(track?.isPlaying)
  const locked = settings.vinylWidget.locked

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative w-full h-full flex items-center justify-center p-4 select-none ${
        !locked ? 'drag-region' : ''
      }`}
    >
      {/* Spinning Vinyl Mode */}
      {style === 'vinyl' && (
        <div
          className="relative w-full h-full rounded-full flex items-center justify-center transition-transform duration-200"
          style={{
            boxShadow: `0 18px 46px rgba(0,0,0,0.75), 0 0 36px ${palette[0]}55`,
            transform: `scale(${1 + audio.bass * 0.04})`
          }}
        >
          {/* Outer Vinyl Grooves */}
          <div
            className={`w-full h-full rounded-full relative overflow-hidden border border-white/15 ${
              isPlaying ? 'animate-vinyl' : ''
            }`}
            style={{
              background:
                'repeating-radial-gradient(circle at center, #0e0e12 0px, #0e0e12 2px, #1a1a22 3px, #0e0e12 4px)'
            }}
          >
            {/* Center Album Art Label */}
            <div className="absolute inset-[18%] rounded-full overflow-hidden border-2 border-black/80 shadow-inner">
              {track?.coverDataUrl ? (
                <img src={track.coverDataUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{
                    background: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})`
                  }}
                >
                  <MusicNote2 variant="duotone" size={32} className="text-white/80" />
                </div>
              )}
            </div>
            {/* Metallic Spindle */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-[#09090D] border-2 border-white/30 shadow-inner" />
            </div>
          </div>
        </div>
      )}

      {/* Clear CD Jewel Case Mode */}
      {style === 'cd-case' && (
        <div
          className="relative w-full h-full rounded-[14px] overflow-hidden border border-white/25 bg-black/80 flex transition-transform duration-200"
          style={{
            boxShadow: `0 20px 50px rgba(0,0,0,0.78), 0 0 32px ${palette[0]}44`,
            transform: `scale(${1 + audio.bass * 0.025})`
          }}
        >
          {/* Translucent acrylic left spine */}
          <div className="w-4 h-full bg-white/10 border-r border-white/20 flex flex-col items-center justify-center gap-1 shrink-0">
            <span className="w-1 h-8 rounded-full bg-white/25" />
          </div>
          <div className="relative flex-1 h-full overflow-hidden">
            {track?.coverDataUrl ? (
              <img src={track.coverDataUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center"
                style={{ background: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }}
              >
                <MusicNote2 variant="duotone" size={40} className="text-white/80" />
              </div>
            )}
            {/* Diagonal Acrylic Specular Glare */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 38%, transparent 50%)'
              }}
            />
          </div>
        </div>
      )}

      {/* Retro Cassette Tape Mode */}
      {style === 'cassette' && (
        <div
          className="relative w-full h-[72%] rounded-[16px] p-3 bg-[#14141A] border border-white/20 flex flex-col justify-between overflow-hidden"
          style={{
            boxShadow: `0 18px 46px rgba(0,0,0,0.8), 0 0 28px ${palette[0]}44`
          }}
        >
          {/* Cassette Label Strip */}
          <div
            className="rounded-[8px] px-2.5 py-1.5 text-black font-semibold truncate text-[11px]"
            style={{
              background: `linear-gradient(90deg, ${palette[0]}, ${palette[1]})`
            }}
          >
            {track ? `${track.title} — ${track.artist}` : 'AURA MIXTAPE · SIDE A'}
          </div>
          {/* Dual Spinning Reels */}
          <div className="flex items-center justify-around py-2 bg-black/55 rounded-[10px] border border-white/10">
            {[0, 1].map((reel) => (
              <div
                key={reel}
                className={`w-10 h-10 rounded-full border-2 border-white/30 flex items-center justify-center ${
                  isPlaying ? 'animate-vinyl' : ''
                }`}
              >
                <div className="w-3.5 h-3.5 rounded-full bg-white/80 border-2 border-black" />
              </div>
            ))}
          </div>
          <div className="text-[9px] font-mono text-white/40 text-center tracking-widest">
            HI-FI CHROME · 60 MIN
          </div>
        </div>
      )}

      {/* Hover Quick Playback & Lock Controls */}
      {hovered && !locked && (
        <div className="no-drag absolute inset-x-6 bottom-5 flex items-center justify-between px-3 py-1.5 rounded-full bg-black/85 border border-white/15 shadow-2xl text-white">
          <button
            onClick={() => window.aura?.sendMediaCommand('previous')}
            className="text-white/75 hover:text-white transition"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.aura?.sendMediaCommand('playPause')}
            className="w-6 h-6 rounded-full bg-white text-black flex items-center justify-center"
          >
            {isPlaying ? <Pause className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
          </button>
          <button
            onClick={() => window.aura?.sendMediaCommand('next')}
            className="text-white/75 hover:text-white transition"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.aura?.setVinylLocked(true)}
            title="Lock Click-Through"
            className="text-white/65 hover:text-[#5AC8FA] transition"
          >
            <Lock className="w-3 h-3" />
          </button>
        </div>
      )}
      {hovered && locked && (
        <div className="pointer-events-none absolute bottom-5 px-2.5 py-1 rounded-full bg-black/70 text-[10px] text-white/70 flex items-center gap-1">
          <Unlock className="w-2.5 h-2.5" /> Unlock in Studio
        </div>
      )}
    </div>
  )
}
