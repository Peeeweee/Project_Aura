import dgram from 'dgram'
import { AudioMetrics, AuraSettings } from '@shared/types'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  if (Number.isNaN(num)) return [56, 189, 248]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

/**
 * Streams Aura's live OKLCH beat-reactive color to Govee smart LED strips & bulbs
 * over local Wi-Fi using the official Govee LAN API (UDP port 4003).
 */
export class GoveeSync {
  private socket: dgram.Socket | null = null
  private lastSentAt = 0

  public sendFrame(
    settings: AuraSettings,
    palette: [string, string, string, string],
    audio: AudioMetrics
  ): void {
    const cfg = settings.rgb
    if (!cfg.goveeEnabled || !cfg.goveeIp?.trim()) return

    const now = Date.now()
    if (now - this.lastSentAt < 65) return // ~15 FPS sweet spot for Govee LAN UDP
    this.lastSentAt = now

    if (!this.socket) {
      this.socket = dgram.createSocket('udp4')
      this.socket.on('error', () => {
        // Ignore transient LAN errors
      })
    }

    const colorHex = audio.drop ? palette[1] : palette[0]
    const [r, g, b] = hexToRgb(colorHex)
    const scale = Math.min(1, cfg.brightness * (0.65 + audio.bass * 0.35))

    const payload = JSON.stringify({
      msg: {
        cmd: 'colorwc',
        data: {
          color: {
            r: Math.round(r * scale),
            g: Math.round(g * scale),
            b: Math.round(b * scale)
          },
          colorTemInKelvin: 0
        }
      }
    })

    this.socket.send(Buffer.from(payload, 'utf-8'), 4003, cfg.goveeIp.trim())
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
