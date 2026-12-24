import { ChildProcessWithoutNullStreams, execFile, spawn } from 'child_process'
import { EventEmitter } from 'events'
import { writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { MediaCommand, MediaSessionInfo, TrackInfo } from '@shared/types'
import { extractPaletteFromDataUrl } from '../colors/palette'

interface RawSessionSummary {
  appId: string
  title: string
  artist: string
  isPlaying: boolean
}

interface RawMediaPayload {
  title: string
  artist: string
  album: string
  sourceApp: string
  isPlaying: boolean
  positionMs: number
  durationMs: number
  capturedAtMs?: number
  coverBase64?: string | null
  coverMime?: string | null
  coverUnchanged?: boolean
  sessions?: RawSessionSummary[]
}

/**
 * Persistent PowerShell script that reads Windows SMTC (GlobalSystemMediaTransportControls)
 * every 500ms, emits compact JSON lines on stdout, and accepts media commands on stdin.
 */
const WINDOWS_SMTC_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]

function Await-WinRT($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(2000) | Out-Null
  return $netTask.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null

$manager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastTrackKey = ""
$tickCount = 0
$cachedSessions = @()

$asStreamMethod = ([System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsStream' -and $_.GetParameters().Count -eq 1
})[0]

function Get-CoverBase64($thumbRef) {
  if ($null -eq $thumbRef) { return @($null, $null) }
  try {
    $stream = Await-WinRT ($thumbRef.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -eq $stream) { return @($null, $null) }
    $netStream = $asStreamMethod.Invoke($null, @($stream))
    if ($null -eq $netStream) { return @($null, $null) }
    $ms = New-Object System.IO.MemoryStream
    $netStream.CopyTo($ms)
    $bytes = $ms.ToArray()
    $ms.Dispose()
    $netStream.Dispose()
    if ($bytes.Length -lt 16 -or $bytes.Length -gt 6000000) { return @($null, $null) }
    $mime = "image/jpeg"
    if ($bytes[0] -eq 137 -and $bytes[1] -eq 80 -and $bytes[2] -eq 78 -and $bytes[3] -eq 71) {
      $mime = "image/png"
    }
    $b64 = [Convert]::ToBase64String($bytes)
    return @($b64, $mime)
  } catch {
    return @($null, $null)
  }
}

while ($true) {
  try {
    if ($null -eq $manager) {
      $manager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    }

    $prefPath = Join-Path $env:TEMP "aura-preferred-source.txt"
    $prefAppId = ""
    if ([System.IO.File]::Exists($prefPath)) {
      $prefAppId = ([System.IO.File]::ReadAllText($prefPath)).Trim()
    }

    $allSessions = $manager.GetSessions()
    $preferredSession = $null
    $playingSession = $null

    # Fast-find preferred/playing session without expensive WinRT metadata IPC every tick
    foreach ($s in $allSessions) {
      try {
        $sApp = if ($s.SourceAppUserModelId) { $s.SourceAppUserModelId } else { "System" }
        if ($prefAppId -ne "" -and $sApp -eq $prefAppId) { $preferredSession = $s }
        $sPlay = $s.GetPlaybackInfo()
        if ($sPlay -and $sPlay.PlaybackStatus -eq [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus]::Playing -and $null -eq $playingSession) {
          $playingSession = $s
        }
      } catch {}
    }

    # Only enumerate full titles for all background sessions every 6th tick (~1.5s) for zero lag!
    $tickCount++
    if (($tickCount % 6) -eq 1 -or $cachedSessions.Count -eq 0) {
      $sessionList = @()
      foreach ($s in $allSessions) {
        try {
          $sApp = if ($s.SourceAppUserModelId) { $s.SourceAppUserModelId } else { "System" }
          $sProps = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
          $sPlay = $s.GetPlaybackInfo()
          $sTitle = if ($sProps -and $sProps.Title) { $sProps.Title } else { "" }
          $sArtist = if ($sProps -and $sProps.Artist) { $sProps.Artist } else { "" }
          $sIsPlaying = ($sPlay -and $sPlay.PlaybackStatus -eq [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus]::Playing)
          if (-not [string]::IsNullOrWhiteSpace($sTitle)) {
            $sessionList += @{
              appId = $sApp
              title = $sTitle
              artist = $sArtist
              isPlaying = $sIsPlaying
            }
          }
        } catch {}
      }
      $cachedSessions = $sessionList
    }

    $session = $null
    if ($null -ne $preferredSession) {
      $session = $preferredSession
    } else {
      $session = $manager.GetCurrentSession()
      if ($null -eq $session -and $null -ne $playingSession) { $session = $playingSession }
      if ($null -eq $session -and $allSessions.Count -gt 0) { $session = $allSessions[0] }
    }

    if ($null -ne $session) {
      $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $playback = $session.GetPlaybackInfo()
      $timeline = $session.GetTimelineProperties()
      $nowUtc = [DateTimeOffset]::UtcNow
      $capturedAtMs = $nowUtc.ToUnixTimeMilliseconds()

      $title = if ($props.Title) { $props.Title } else { "" }
      $artist = if ($props.Artist) { $props.Artist } else { "" }
      $album = if ($props.AlbumTitle) { $props.AlbumTitle } else { "" }
      $appId = if ($session.SourceAppUserModelId) { $session.SourceAppUserModelId } else { "System" }
      $isPlaying = ($playback.PlaybackStatus -eq [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus]::Playing)

      $posMs = [math]::Max(0, [int64]$timeline.Position.TotalMilliseconds)
      $durMs = [math]::Max(0, [int64]$timeline.EndTime.TotalMilliseconds)
      if ($isPlaying -and $timeline.LastUpdatedTime.Year -gt 2000) {
        $elapsed = ($nowUtc - $timeline.LastUpdatedTime).TotalMilliseconds
        if ($elapsed -gt 0 -and $elapsed -lt 300000) {
          $posMs = [int64]($posMs + $elapsed)
        }
      }
      if ($durMs -gt 0 -and $posMs -gt $durMs) { $posMs = $durMs }

      $trackKey = "$title|$artist|$album"
      $coverUnchanged = $true
      $sendCover = $null
      $sendMime = $null
      if ($trackKey -ne $lastTrackKey) {
        $lastTrackKey = $trackKey
        $coverUnchanged = $false
        $coverRes = Get-CoverBase64 $props.Thumbnail
        $sendCover = $coverRes[0]
        $sendMime = $coverRes[1]
      }

      if (-not [string]::IsNullOrWhiteSpace($title)) {
        $obj = @{
          title = $title
          artist = $artist
          album = $album
          sourceApp = $appId
          isPlaying = $isPlaying
          positionMs = $posMs
          durationMs = $durMs
          capturedAtMs = $capturedAtMs
          coverUnchanged = $coverUnchanged
          coverBase64 = $sendCover
          coverMime = $sendMime
          sessions = $cachedSessions
        }
        [Console]::Out.WriteLine(($obj | ConvertTo-Json -Depth 4 -Compress))
        [Console]::Out.Flush()
      } else {
        $obj = @{ title = ""; sessions = $cachedSessions }
        [Console]::Out.WriteLine(($obj | ConvertTo-Json -Depth 4 -Compress))
        [Console]::Out.Flush()
      }
    } else {
      [Console]::Out.WriteLine("null")
      [Console]::Out.Flush()
    }
  } catch {
    # Keep worker alive on transient WinRT errors
  }
  Start-Sleep -Milliseconds 250
}
`

export class MediaBridge extends EventEmitter {
  private currentTrack: TrackInfo | null = null
  private activeSessions: MediaSessionInfo[] = []
  private preferredSourceAppId = ''
  private lastSessionsJson = ''
  private prefFilePath = join(tmpdir(), 'aura-preferred-source.txt')
  private winProcess: ChildProcessWithoutNullStreams | null = null
  private macTimer: NodeJS.Timeout | null = null
  private lastTrackId = ''
  private cachedCoverDataUrl: string | null = null
  private cachedPalette: [string, string, string, string] = [
    '#38BDF8',
    '#818CF8',
    '#C084FC',
    '#F472B6'
  ]
  private ignoreKeywords: string[] = [
    'facebook',
    'zoom',
    'teams',
    'google meet',
    'instagram',
    'tiktok',
    'discord'
  ]
  private ignoreUnknownArtist = true

  public setFilterRules(keywords: string[], ignoreUnknownArtist: boolean): void {
    this.ignoreKeywords = keywords.map((k) => k.trim().toLowerCase()).filter(Boolean)
    this.ignoreUnknownArtist = ignoreUnknownArtist
  }

  private shouldIgnoreTrack(title: string, artist: string, sourceApp: string): boolean {
    const cleanArtist = (artist || '').trim()
    if (
      this.ignoreUnknownArtist &&
      (!cleanArtist || cleanArtist.toLowerCase() === 'unknown artist')
    ) {
      return true
    }
    const haystack = `${title} ${cleanArtist} ${sourceApp}`.toLowerCase()
    return this.ignoreKeywords.some((kw) => kw && haystack.includes(kw))
  }

  public start(): void {
    if (process.platform === 'win32') {
      this.startWindowsSmtc()
    } else if (process.platform === 'darwin') {
      this.startMacPoller()
    }
  }

  public stop(): void {
    if (this.winProcess) {
      this.winProcess.kill()
      this.winProcess = null
    }
    if (this.macTimer) {
      clearInterval(this.macTimer)
      this.macTimer = null
    }
  }

  public getCurrentTrack(): TrackInfo | null {
    return this.currentTrack
  }

  public getMediaSessions(): { sessions: MediaSessionInfo[]; preferredAppId: string } {
    return {
      sessions: this.activeSessions,
      preferredAppId: this.preferredSourceAppId
    }
  }

  public setPreferredSource(appId: string): { sessions: MediaSessionInfo[]; preferredAppId: string } {
    this.preferredSourceAppId = (appId || '').trim()
    try {
      writeFileSync(this.prefFilePath, this.preferredSourceAppId, 'utf-8')
    } catch {
      // Ignore temp write error
    }
    this.emit('sessions', this.getMediaSessions())
    return this.getMediaSessions()
  }

  private startWindowsSmtc(): void {
    const encoded = Buffer.from(WINDOWS_SMTC_SCRIPT, 'utf16le').toString('base64')
    this.winProcess = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true }
    )

    let buffer = ''
    this.winProcess.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf-8')
      let idx: number
      while ((idx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, idx).trim()
        buffer = buffer.slice(idx + 1)
        if (!line) continue
        this.handleRawLine(line)
      }
    })

    this.winProcess.on('exit', () => {
      this.winProcess = null
    })
  }

  private handleRawLine(line: string): void {
    if (line === 'null') {
      if (this.currentTrack !== null) {
        this.currentTrack = null
        this.lastTrackId = ''
        this.emit('track', null)
      }
      return
    }

    try {
      const raw = JSON.parse(line) as RawMediaPayload

      // Update active sessions list (deduped by appId)
      const rawSessions = Array.isArray(raw.sessions)
        ? raw.sessions
        : raw.sessions
          ? [raw.sessions as unknown as RawSessionSummary]
          : []
      const mappedSessions: MediaSessionInfo[] = rawSessions
        .filter((s) => s && s.title)
        .map((s) => ({
          appId: s.appId,
          sourceApp: this.prettifySourceApp(s.appId),
          title: s.title,
          artist: s.artist || '',
          isPlaying: Boolean(s.isPlaying),
          isActive: Boolean(raw.sourceApp && s.appId === raw.sourceApp)
        }))
      const sessionsJson = JSON.stringify({
        s: mappedSessions,
        p: this.preferredSourceAppId
      })
      if (sessionsJson !== this.lastSessionsJson) {
        this.lastSessionsJson = sessionsJson
        this.activeSessions = mappedSessions
        this.emit('sessions', this.getMediaSessions())
      }

      if (!raw.title) {
        if (this.currentTrack !== null) {
          this.currentTrack = null
          this.lastTrackId = ''
          this.emit('track', null)
        }
        return
      }

      const sourcePretty = this.prettifySourceApp(raw.sourceApp)
      // If user explicitly pinned a source app, bypass ignore filters for that pinned app!
      if (!this.preferredSourceAppId && this.shouldIgnoreTrack(raw.title, raw.artist, sourcePretty)) {
        if (this.currentTrack !== null) {
          this.currentTrack = null
          this.lastTrackId = ''
          this.emit('track', null)
        }
        return
      }

      const id = `${raw.title}::${raw.artist}::${raw.album}`
      if (!raw.coverUnchanged) {
        this.cachedCoverDataUrl =
          raw.coverBase64 && raw.coverMime
            ? `data:${raw.coverMime};base64,${raw.coverBase64}`
            : null
      }
      const coverDataUrl = this.cachedCoverDataUrl

      if (id !== this.lastTrackId) {
        this.lastTrackId = id
        this.cachedPalette = extractPaletteFromDataUrl(coverDataUrl)
      }

      // Use exact WinRT capture timestamp (+180ms SMTC buffer compensation) so lyrics land right on beat!
      const exactCapturedAt =
        raw.capturedAtMs && Math.abs(Date.now() - raw.capturedAtMs) < 5000
          ? raw.capturedAtMs
          : Date.now()
      const smtcLeadMs = raw.isPlaying ? 180 : 0

      const track: TrackInfo = {
        id,
        title: raw.title,
        artist: raw.artist || 'Unknown Artist',
        album: raw.album || '',
        coverDataUrl,
        durationMs: raw.durationMs || 0,
        positionMs: (raw.positionMs || 0) + smtcLeadMs,
        lastUpdatedAt: exactCapturedAt,
        isPlaying: Boolean(raw.isPlaying),
        sourceApp: this.prettifySourceApp(raw.sourceApp),
        palette: this.cachedPalette
      }

      this.currentTrack = track
      this.emit('track', track)
    } catch {
      // Ignore malformed chunk
    }
  }

  private prettifySourceApp(appId: string): string {
    const lower = (appId || '').toLowerCase()
    if (lower.includes('spotify')) return 'Spotify'
    if (lower.includes('applemusic') || lower.includes('itunes')) return 'Apple Music'
    if (lower.includes('chrome')) return 'Chrome'
    if (lower.includes('msedge') || lower.includes('edge')) return 'Edge'
    if (lower.includes('firefox')) return 'Firefox'
    if (lower.includes('brave')) return 'Brave'
    if (lower.includes('arc')) return 'Arc'
    if (lower.includes('vlc')) return 'VLC'
    if (lower.includes('tidal')) return 'TIDAL'
    return appId.split('!')[0].split('.').pop() || 'Media'
  }

  private startMacPoller(): void {
    const script = `
      if application "Spotify" is running then
        tell application "Spotify"
          if player state is playing or player state is paused then
            set sState to (player state as string)
            set tName to name of current track
            set tArtist to artist of current track
            set tAlbum to album of current track
            set tDur to (duration of current track)
            set tPos to (player position * 1000)
            return "Spotify|||" & sState & "|||" & tName & "|||" & tArtist & "|||" & tAlbum & "|||" & tDur & "|||" & tPos
          end if
        end tell
      end if
      if application "Music" is running then
        tell application "Music"
          if player state is playing or player state is paused then
            set sState to (player state as string)
            set tName to name of current track
            set tArtist to artist of current track
            set tAlbum to album of current track
            set tDur to ((duration of current track) * 1000)
            set tPos to ((player position) * 1000)
            return "Apple Music|||" & sState & "|||" & tName & "|||" & tArtist & "|||" & tAlbum & "|||" & tDur & "|||" & tPos
          end if
        end tell
      end if
      return ""
    `
    this.macTimer = setInterval(() => {
      execFile('osascript', ['-e', script], (err, stdout) => {
        if (err || !stdout.trim()) return
        const parts = stdout.trim().split('|||')
        if (parts.length < 7) return
        const [sourceApp, state, title, artist, album, durStr, posStr] = parts
        const id = `${title}::${artist}::${album}`
        const track: TrackInfo = {
          id,
          title,
          artist,
          album,
          coverDataUrl: null,
          durationMs: Math.round(Number(durStr) || 0),
          positionMs: Math.round(Number(posStr) || 0),
          lastUpdatedAt: Date.now(),
          isPlaying: state === 'playing',
          sourceApp,
          palette: this.cachedPalette
        }
        this.currentTrack = track
        this.emit('track', track)
      })
    }, 600)
  }

  public async sendCommand(command: MediaCommand, value?: number): Promise<void> {
    if (process.platform === 'win32') {
      const actionMap: Record<MediaCommand, string> = {
        playPause: '$session.TryTogglePlayPauseAsync() | Out-Null',
        next: '$session.TrySkipNextAsync() | Out-Null',
        previous: '$session.TrySkipPreviousAsync() | Out-Null',
        seek: `$session.TryChangePlaybackPositionAsync([int64](${Math.max(0, Math.round((value ?? 0) * 10000))})) | Out-Null`
      }
      const prefEscaped = this.preferredSourceAppId.replace(/'/g, "''")
      const cmdScript = `
        Add-Type -AssemblyName System.Runtime.WindowsRuntime
        [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
        $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0].MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        $task = $asTask.Invoke($null, @([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()))
        $task.Wait(1500) | Out-Null
        $mgr = $task.Result
        $session = $null
        $pref = '${prefEscaped}'
        if ($pref -ne '') {
          foreach ($s in $mgr.GetSessions()) {
            if ($s.SourceAppUserModelId -eq $pref) { $session = $s; break }
          }
        }
        if ($null -eq $session) { $session = $mgr.GetCurrentSession() }
        if ($null -ne $session) { ${actionMap[command]} }
      `
      const encoded = Buffer.from(cmdScript, 'utf16le').toString('base64')
      spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
        windowsHide: true
      })
    } else if (process.platform === 'darwin') {
      const target = this.currentTrack?.sourceApp === 'Apple Music' ? 'Music' : 'Spotify'
      const macCmd =
        command === 'playPause'
          ? `tell application "${target}" to playpause`
          : command === 'next'
            ? `tell application "${target}" to next track`
            : command === 'previous'
              ? `tell application "${target}" to previous track`
              : `tell application "${target}" to set player position to ${(value ?? 0) / 1000}`
      execFile('osascript', ['-e', macCmd])
    }
  }
}
