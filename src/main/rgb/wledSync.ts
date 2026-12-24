import dgram from 'dgram'
import { AudioMetrics, AuraSettings } from '@shared/types'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  if (Number.isNaN(num)) return [56, 189, 248]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

/**
 * Streams Aura's live beat-reactive 4-color album palette over local Wi-Fi
 * to WLED LED strips using the official WLED DRGB UDP protocol (port 21324).
 */
export class WledSync {
  private socket: dgram.Socket | null = null
  private phase = 0
  private lastSentAt = 0

  public sendFrame(
    settings: AuraSettings,
    palette: [string, string, string, string],
    audio: AudioMetrics
  ): void {
    const cfg = settings.rgb
    if (!cfg.enabled || !cfg.wledIp.trim()) return

    const now = Date.now()
    if (now - this.lastSentAt < 33) return // Cap at ~30 FPS
    this.lastSentAt = now

    if (!this.socket) {
      this.socket = dgram.createSocket('udp4')
      this.socket.on('error', () => {
        // Ignore transient UDP network errors
      })
    }

    const ledCount = Math.max(1, Math.min(480, Math.round(cfg.ledCount || 60)))
    const colors = palette.map(hexToRgb)
    this.phase = (this.phase + 0.012 + audio.bass * 0.03) % 1

    const boost = Math.min(1, cfg.brightness * (0.55 + audio.bass * 0.45 + (audio.drop ? 0.2 : 0)))

    // WLED DRGB packet header: [2 (DRGB), 2 (timeout seconds)] + 3 bytes per LED
    const packet = Buffer.alloc(2 + ledCount * 3)
    packet[0] = 2
    packet[1] = 2

    for (let i = 0; i < ledCount; i++) {
      const t = (i / ledCount + this.phase) % 1
      const scaled = t * 4
      const idx = Math.floor(scaled) % 4
      const nextIdx = (idx + 1) % 4
      const frac = scaled - Math.floor(scaled)

      const cA = colors[idx]
      const cB = colors[nextIdx]
      const r = Math.round((cA[0] + (cB[0] - cA[0]) * frac) * boost)
      const g = Math.round((cA[1] + (cB[1] - cA[1]) * frac) * boost)
      const b = Math.round((cA[2] + (cB[2] - cA[2]) * frac) * boost)

      const offset = 2 + i * 3
      packet[offset] = Math.min(255, Math.max(0, r))
      packet[offset + 1] = Math.min(255, Math.max(0, g))
      packet[offset + 2] = Math.min(255, Math.max(0, b))
    }

    this.socket.send(packet, cfg.wledPort || 21324, cfg.wledIp.trim())
  }

  public close(): void {
    if (this.socket) {
      try {
        this.socket.close()
      } catch {
        // Ignore
      }
      this.socket = null
    }
  }
}
