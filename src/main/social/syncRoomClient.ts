import { EventEmitter } from 'events'
import { AudioMetrics, LyricsPayload, TrackInfo } from '@shared/types'

/**
 * Guest client for Aura's "Listen Together" Sync Room.
 * Connects to a friend's Aura Host over LAN / Tailscale and mirrors their
 * live track, word-by-word lyrics, and beat-reactive audio metrics in real time!
 */
export class SyncRoomClient extends EventEmitter {
  private timer: NodeJS.Timeout | null = null
  private activeUrl = ''

  public configure(enabled: boolean, role: 'host' | 'guest', hostIp: string, port: number): void {
    if (!enabled || role !== 'guest' || !hostIp.trim()) {
      this.stop()
      return
    }
    const cleanHost = hostIp.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
    const url = `http://${cleanHost}:${port || 3847}/api/state`
    if (this.activeUrl === url && this.timer) return
    this.stop()
    this.activeUrl = url

    this.timer = setInterval(async () => {
      try {
        const res = await fetch(this.activeUrl, { signal: AbortSignal.timeout(1200) })
        if (!res.ok) return
        const data = (await res.json()) as {
          track: TrackInfo | null
          lyrics: LyricsPayload | null
          audio: AudioMetrics | null
        }
        this.emit('sync', data)
      } catch {
        // Host offline or unreachable
      }
    }, 380)
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.activeUrl = ''
  }
}
