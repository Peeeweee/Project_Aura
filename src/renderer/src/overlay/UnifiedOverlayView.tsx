import React, { useEffect, useMemo, useState } from 'react'
import { GlowOverlayView } from '../glow/GlowOverlayView'
import { LyricsOverlayView } from '../lyrics/LyricsOverlayView'
import { AudioEngineView } from '../audio/AudioEngineView'
import { VisualizerStripView } from '../visualizer/VisualizerStripView'
import { useAuraSettings } from '../shared/useAuraState'

declare global {
  interface Window {
    __AURA_STANDBY__?: boolean
  }
}

/**
 * Lightweight Unified Overlay Window:
 * Combines Edge Glow (WebGL2), Locked Lyrics, and the Background Audio FFT Engine
 * inside ONE single Chromium renderer process instead of 3 separate ~100 MB processes.
 * Zero features sacrificed — unlocked draggable lyrics still spawn their own movable window.
 */
export function UnifiedOverlayView(): React.ReactElement {
  const { settings } = useAuraSettings()

  const { isPrimary, originX, originY, initialStandby } = useMemo(() => {
    const hash = window.location.hash.replace(/^#/, '')
    const qs = hash.includes('?') ? hash.split('?')[1] : ''
    const params = new URLSearchParams(qs)
    return {
      isPrimary: params.get('primary') !== '0',
      originX: Number(params.get('ox') || 0),
      originY: Number(params.get('oy') || 0),
      initialStandby: params.get('standby') === '1'
    }
  }, [])

  const [standbyOpen, setStandbyOpen] = useState<boolean>(
    () => window.__AURA_STANDBY__ ?? initialStandby
  )

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail
      setStandbyOpen(Boolean(detail))
    }
    window.addEventListener('aura-standby', handler)
    return () => window.removeEventListener('aura-standby', handler)
  }, [])

  const showEmbeddedLyrics =
    isPrimary && settings.lyrics.enabled && settings.lyrics.locked && !standbyOpen

  const lyricsBoxStyle = useMemo<React.CSSProperties>(() => {
    const defaultW = 780
    const defaultH = 310
    const b = settings.lyrics.bounds
    if (b) {
      return {
        position: 'fixed',
        left: `${b.x - originX}px`,
        top: `${b.y - originY}px`,
        width: `${Math.max(520, b.width)}px`,
        height: `${Math.max(310, b.height)}px`,
        pointerEvents: 'none',
        zIndex: 20
      }
    }
    return {
      position: 'fixed',
      left: '50%',
      bottom: '28px',
      transform: 'translateX(-50%)',
      width: `${defaultW}px`,
      height: `${defaultH}px`,
      pointerEvents: 'none',
      zIndex: 20
    }
  }, [settings.lyrics.bounds, originX, originY])

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden pointer-events-none select-none">
      {/* 1. WebGL2 Ambient Edge Glow (only mounted when enabled) */}
      {settings.glow.enabled && <GlowOverlayView />}

      {/* 2. Embedded Audio Beat + Karaoke Mic Engine (runs on primary overlay — saves 1 full process!) */}
      {isPrimary && <AudioEngineView />}

      {/* 3. Locked Click-Through Lyrics (runs inside the same overlay — saves 1 full process!) */}
      {showEmbeddedLyrics && (
        <div style={lyricsBoxStyle}>
          <LyricsOverlayView />
        </div>
      )}

      {/* 4. Floating Beat-Reactive Desktop Visualizer Strip (0 extra processes!) */}
      {isPrimary && !standbyOpen && <VisualizerStripView />}
    </div>
  )
}
