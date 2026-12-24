import net from 'net'
import { TrackInfo } from '@shared/types'

/**
 * Zero-dependency Discord Rich Presence client over local Discord IPC pipe
 * (\\.\pipe\discord-ipc-0 on Windows, Unix socket on macOS/Linux).
 * Gracefully stays silent when Discord is not running.
 */
export class DiscordRpc {
  private socket: net.Socket | null = null
  private connected = false
  private enabled = false
  private clientId = ''
  private lastPayloadKey = ''

  public configure(enabled: boolean, clientId: string): void {
    this.enabled = enabled
    const nextId = clientId.trim()
    if (!enabled || !nextId) {
      this.disconnect()
      return
    }
    if (this.clientId !== nextId) {
      this.clientId = nextId
      this.disconnect()
    }
    if (!this.connected && !this.socket) {
      this.connect()
    }
  }

  private getPipePath(): string {
    if (process.platform === 'win32') {
      return '\\\\?\\pipe\\discord-ipc-0'
    }
    const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp'
    return `${base.replace(/\/$/, '')}/discord-ipc-0`
  }

  private encodeFrame(opcode: number, payload: object): Buffer {
    const json = Buffer.from(JSON.stringify(payload), 'utf-8')
    const header = Buffer.alloc(8)
    header.writeInt32LE(opcode, 0)
    header.writeInt32LE(json.length, 4)
    return Buffer.concat([header, json])
  }

  private connect(): void {
    try {
      const sock = net.createConnection(this.getPipePath())
      this.socket = sock

      sock.on('connect', () => {
        this.connected = true
        sock.write(this.encodeFrame(0, { v: 1, client_id: this.clientId }))
      })

      sock.on('error', () => {
        this.disconnect()
      })

      sock.on('close', () => {
        this.connected = false
        this.socket = null
      })
    } catch {
      this.disconnect()
    }
  }

  public updatePresence(track: TrackInfo | null, activeLyric?: string, showLyrics = true): void {
    if (!this.enabled) return
    if (!this.connected || !this.socket) {
      if (!this.socket && this.clientId) this.connect()
      return
    }

    const details = track ? `${track.title}` : 'Idle'
    const state = track
      ? showLyrics && activeLyric
        ? `♪ ${activeLyric.slice(0, 110)}`
        : `by ${track.artist} · ${track.sourceApp}`
      : 'Waiting for music'

    const key = `${details}|${state}|${track?.isPlaying}`
    if (key === this.lastPayloadKey) return
    this.lastPayloadKey = key

    const activity =
      track && track.isPlaying
        ? {
            details: details.slice(0, 128),
            state: state.slice(0, 128),
            type: 2 // Listening
          }
        : null

    try {
      this.socket.write(
        this.encodeFrame(1, {
          cmd: 'SET_ACTIVITY',
          args: { pid: process.pid, activity },
          nonce: String(Date.now())
        })
      )
    } catch {
      this.disconnect()
    }
  }

  public disconnect(): void {
    this.connected = false
    this.lastPayloadKey = ''
    if (this.socket) {
      try {
        this.socket.destroy()
      } catch {
        // Ignore
      }
      this.socket = null
    }
  }
}
