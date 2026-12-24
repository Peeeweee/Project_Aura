import { BrowserWindow, screen, shell } from 'electron'
import { join } from 'path'
import { AuraSettings, DisplayInfo } from '@shared/types'
import { pinWindowBehindDesktopIcons } from './system/wallpaperPin'

function loadRoute(win: BrowserWindow, hash: string): void {
  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#${hash}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
}

export class WindowManager {
  public studioWindow: BrowserWindow | null = null
  public islandWindow: BrowserWindow | null = null
  public lyricsWindow: BrowserWindow | null = null
  public audioWindow: BrowserWindow | null = null
  public standbyWindow: BrowserWindow | null = null
  public lockScreenWindow: BrowserWindow | null = null
  public vinylWindow: BrowserWindow | null = null
  public wallpaperWindow: BrowserWindow | null = null
  public glowWindows: Map<number, BrowserWindow> = new Map()
  private preloadPath: string
  private isHiddenForFullscreen = false
  private islandHoverWatchTimer: NodeJS.Timeout | null = null
  private islandOutsideTicks = 0

  constructor() {
    this.preloadPath = join(__dirname, '../preload/index.js')
  }

  public getDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id
    return screen.getAllDisplays().map((d, idx) => ({
      id: d.id,
      label: d.label || `Display ${idx + 1}`,
      width: d.bounds.width,
      height: d.bounds.height,
      x: d.bounds.x,
      y: d.bounds.y,
      isPrimary: d.id === primaryId
    }))
  }

  public onStudioVisibilityChanged?: () => void

  public openStudio(settings: AuraSettings): BrowserWindow {
    if (this.studioWindow && !this.studioWindow.isDestroyed()) {
      if (this.studioWindow.isMinimized()) this.studioWindow.restore()
      this.studioWindow.show()
      this.studioWindow.focus()
      this.onStudioVisibilityChanged?.()
      return this.studioWindow
    }

    const win = new BrowserWindow({
      width: 980,
      height: 680,
      minWidth: 820,
      minHeight: 580,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: true,
      vibrancy: process.platform === 'darwin' ? 'under-window' : undefined,
      visualEffectState: process.platform === 'darwin' ? 'active' : undefined,
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url)
      return { action: 'deny' }
    })

    win.once('ready-to-show', () => {
      win.show()
      this.onStudioVisibilityChanged?.()
    })

    win.on('minimize', () => this.onStudioVisibilityChanged?.())
    win.on('hide', () => this.onStudioVisibilityChanged?.())
    win.on('restore', () => this.onStudioVisibilityChanged?.())
    win.on('show', () => this.onStudioVisibilityChanged?.())

    win.on('closed', () => {
      this.studioWindow = null
      this.onStudioVisibilityChanged?.()
    })

    loadRoute(win, 'studio')
    this.studioWindow = win
    this.applyContentProtection(win, settings.general.hideInScreenShare)
    return win
  }

  public startAudioEngine(): void {
    if (this.audioWindow && !this.audioWindow.isDestroyed()) return
    const win = new BrowserWindow({
      width: 100,
      height: 100,
      show: false,
      skipTaskbar: true,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false
      }
    })
    loadRoute(win, 'audio')
    this.audioWindow = win
  }

  public syncOverlays(settings: AuraSettings): void {
    this.syncWallpaperWindow(settings)
    this.syncGlowWindows(settings)
    this.syncAudioEngine(settings)
    this.syncIslandWindow(settings)
    this.syncLyricsWindow(settings)
    this.syncVinylWindow(settings)
  }

  private syncAudioEngine(settings: AuraSettings): void {
    const primaryId = screen.getPrimaryDisplay().id
    const primaryOverlayActive =
      this.glowWindows.has(primaryId) && !this.glowWindows.get(primaryId)?.isDestroyed()
    const needsAudio =
      settings.glow.beatReactive ||
      settings.karaoke.micEnabled ||
      settings.rgb.enabled ||
      settings.rgb.goveeEnabled

    // When the primary Unified Overlay is active, AudioEngineView runs inside it (0 extra processes!).
    // Only spawn a standalone fallback audioWindow if no primary overlay exists AND audio is needed.
    if (primaryOverlayActive || !needsAudio) {
      if (this.audioWindow && !this.audioWindow.isDestroyed()) {
        this.audioWindow.destroy()
      }
      this.audioWindow = null
      return
    }

    this.startAudioEngine()
  }

  private getTargetGlowDisplays(settings: AuraSettings): Electron.Display[] {
    const all = screen.getAllDisplays()
    if (settings.glow.monitorMode === 'primary') {
      return [screen.getPrimaryDisplay()]
    }
    if (settings.glow.monitorMode === 'selected' && settings.glow.selectedDisplayIds.length > 0) {
      const selected = all.filter((d) => settings.glow.selectedDisplayIds.includes(d.id))
      return selected.length > 0 ? selected : [screen.getPrimaryDisplay()]
    }
    return all
  }

  private syncGlowWindows(settings: AuraSettings): void {
    const standbyOpen =
      Boolean(this.standbyWindow && !this.standbyWindow.isDestroyed()) ||
      Boolean(this.lockScreenWindow && !this.lockScreenWindow.isDestroyed())
    const primary = screen.getPrimaryDisplay()
    const needsEmbeddedLyrics = settings.lyrics.enabled && settings.lyrics.locked && !standbyOpen
    const needsVisualizer = Boolean(settings.visualizer?.enabled) && !standbyOpen

    if ((!settings.glow.enabled && !needsEmbeddedLyrics && !needsVisualizer) || this.isHiddenForFullscreen) {
      for (const [, win] of this.glowWindows) {
        if (!win.isDestroyed()) win.destroy()
      }
      this.glowWindows.clear()
      return
    }

    const targetMap = new Map<number, Electron.Display>()
    if (settings.glow.enabled) {
      for (const d of this.getTargetGlowDisplays(settings)) {
        targetMap.set(d.id, d)
      }
    }
    if (needsEmbeddedLyrics || needsVisualizer) {
      targetMap.set(primary.id, primary)
    }

    const targets = Array.from(targetMap.values())
    const targetIds = new Set(targets.map((d) => d.id))

    // Remove overlay windows for displays no longer targeted
    for (const [id, win] of this.glowWindows) {
      if (!targetIds.has(id)) {
        if (!win.isDestroyed()) win.destroy()
        this.glowWindows.delete(id)
      }
    }

    // Create or update unified overlay windows for each target display
    for (const display of targets) {
      const isPrimary = display.id === primary.id
      let win = this.glowWindows.get(display.id)
      if (!win || win.isDestroyed()) {
        win = new BrowserWindow({
          x: display.bounds.x,
          y: display.bounds.y,
          width: display.bounds.width,
          height: display.bounds.height,
          frame: false,
          transparent: true,
          backgroundColor: '#00000000',
          alwaysOnTop: true,
          skipTaskbar: true,
          focusable: false,
          hasShadow: false,
          resizable: false,
          movable: false,
          fullscreenable: false,
          show: false,
          webPreferences: {
            preload: this.preloadPath,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            backgroundThrottling: !isPrimary
          }
        })

        win.setAlwaysOnTop(true, 'screen-saver')
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
        win.setIgnoreMouseEvents(true, { forward: false })
        win.once('ready-to-show', () => {
          if (!win!.isDestroyed()) {
            win!.showInactive()
            this.applyContentProtection(win!, settings.general.hideInScreenShare)
          }
        })
        loadRoute(
          win,
          `glow?displayId=${display.id}&primary=${isPrimary ? '1' : '0'}&ox=${display.bounds.x}&oy=${display.bounds.y}&standby=${standbyOpen ? '1' : '0'}`
        )
        this.glowWindows.set(display.id, win)
      } else {
        win.setBounds(display.bounds)
        this.applyContentProtection(win, settings.general.hideInScreenShare)
        // Notify unified overlay immediately when StandBy opens/closes so embedded lyrics never overlap StandBy!
        win.webContents
          .executeJavaScript(
            `window.__AURA_STANDBY__ = ${standbyOpen}; window.dispatchEvent(new CustomEvent('aura-standby', { detail: ${standbyOpen} }));`
          )
          .catch(() => {})
      }
    }
  }

  private syncIslandWindow(settings: AuraSettings): void {
    const standbyOpen =
      Boolean(this.standbyWindow && !this.standbyWindow.isDestroyed()) ||
      Boolean(this.lockScreenWindow && !this.lockScreenWindow.isDestroyed())

    // Keep the Island window alive when allMinimized=true so it renders
    // the tiny 1-click "Aura Restore" tab at top-center (never stranding the user!)
    if (
      (!settings.island.enabled && !settings.general.allMinimized) ||
      this.isHiddenForFullscreen ||
      standbyOpen
    ) {
      if (this.islandWindow && !this.islandWindow.isDestroyed()) {
        this.islandWindow.destroy()
      }
      this.islandWindow = null
      return
    }

    const primary = screen.getPrimaryDisplay()
    const winWidth = settings.general.allMinimized ? 120 : 328
    const winHeight = settings.general.allMinimized ? 50 : 62
    const x = Math.round(primary.bounds.x + (primary.bounds.width - winWidth) / 2)
    const y =
      settings.island.position === 'bottom-center'
        ? primary.workArea.y + primary.workArea.height - winHeight - 6
        : primary.bounds.y + 6

    if (!this.islandWindow || this.islandWindow.isDestroyed()) {
      const win = new BrowserWindow({
        x,
        y,
        width: winWidth,
        height: winHeight,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        focusable: false,
        hasShadow: false,
        resizable: false,
        movable: false,
        fullscreenable: false,
        show: false,
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false
        }
      })

      win.setAlwaysOnTop(true, 'pop-up-menu')
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      // Always clickable — window bounds match the exact pill size!
      win.setIgnoreMouseEvents(false)
      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) {
          win.showInactive()
          this.applyContentProtection(win, settings.general.hideInScreenShare)
        }
      })
      loadRoute(win, 'island')
      this.islandWindow = win
    } else {
      this.islandWindow.setIgnoreMouseEvents(false)
      this.islandWindow.setBounds({ x, y, width: winWidth, height: winHeight })
      this.applyContentProtection(this.islandWindow, settings.general.hideInScreenShare)
    }
  }

  public onLyricsBoundsChanged?: (bounds: {
    x: number
    y: number
    width: number
    height: number
  }) => void

  private syncLyricsWindow(settings: AuraSettings): void {
    const standbyOpen =
      Boolean(this.standbyWindow && !this.standbyWindow.isDestroyed()) ||
      Boolean(this.lockScreenWindow && !this.lockScreenWindow.isDestroyed())

    // When lyrics are locked (click-through), they render inside the Unified Overlay (saves 1 full process / ~100 MB!).
    // Only spawn the separate draggable lyricsWindow when unlocked so the user can drag & resize freely.
    if (!settings.lyrics.enabled || settings.lyrics.locked || this.isHiddenForFullscreen || standbyOpen) {
      if (this.lyricsWindow && !this.lyricsWindow.isDestroyed()) {
        this.lyricsWindow.destroy()
      }
      this.lyricsWindow = null
      return
    }

    const primary = screen.getPrimaryDisplay()
    const defaultWidth = 780
    const defaultHeight = 310
    const bounds = settings.lyrics.bounds ?? {
      x: Math.round(primary.workArea.x + (primary.workArea.width - defaultWidth) / 2),
      y: Math.round(primary.workArea.y + primary.workArea.height - defaultHeight - 28),
      width: defaultWidth,
      height: defaultHeight
    }

    const winWidth = Math.max(520, bounds.width)
    const winHeight = Math.max(310, bounds.height)

    if (!this.lyricsWindow || this.lyricsWindow.isDestroyed()) {
      const win = new BrowserWindow({
        x: bounds.x,
        y: bounds.y,
        width: winWidth,
        height: winHeight,
        minWidth: 420,
        minHeight: 260,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        focusable: !settings.lyrics.locked,
        hasShadow: false,
        resizable: !settings.lyrics.locked,
        fullscreenable: false,
        show: false,
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false
        }
      })

      win.setAlwaysOnTop(true, 'pop-up-menu')
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) {
          win.showInactive()
          this.applyContentProtection(win, settings.general.hideInScreenShare)
        }
      })

      let saveTimer: NodeJS.Timeout | null = null
      const persistBounds = () => {
        if (saveTimer) clearTimeout(saveTimer)
        saveTimer = setTimeout(() => {
          if (!win.isDestroyed()) {
            this.onLyricsBoundsChanged?.(win.getBounds())
          }
        }, 350)
      }
      win.on('moved', persistBounds)
      win.on('resized', persistBounds)

      loadRoute(win, 'lyrics')
      this.lyricsWindow = win
    }

    const win = this.lyricsWindow
    win.setIgnoreMouseEvents(settings.lyrics.locked, { forward: true })
    win.setResizable(!settings.lyrics.locked)
    win.setFocusable(!settings.lyrics.locked)
    this.applyContentProtection(win, settings.general.hideInScreenShare)
  }

  public setIslandInteractive(_interactive: boolean, expanded = false, settings?: AuraSettings): void {
    if (!this.islandWindow || this.islandWindow.isDestroyed()) return
    // Always keep Island 100% clickable — resize its tight bounds for expanded vs compact!
    this.islandWindow.setIgnoreMouseEvents(false)

    const primary = screen.getPrimaryDisplay()
    const isMin = Boolean(settings?.general.allMinimized)
    const posBottom = settings?.island.position === 'bottom-center'
    const winWidth = expanded ? 452 : isMin ? 120 : 328
    const winHeight = expanded ? 224 : isMin ? 50 : 62
    const x = Math.round(primary.bounds.x + (primary.bounds.width - winWidth) / 2)
    const y = posBottom
      ? primary.workArea.y + primary.workArea.height - winHeight - 6
      : primary.bounds.y + 6
    this.islandWindow.setBounds({ x, y, width: winWidth, height: winHeight })

    if (this.islandHoverWatchTimer) {
      clearInterval(this.islandHoverWatchTimer)
      this.islandHoverWatchTimer = null
    }
    this.islandOutsideTicks = 0

    // OS-level cursor watcher: cleanly shrinks expanded Island when cursor leaves its bounds
    if (expanded) {
      this.islandHoverWatchTimer = setInterval(() => {
        if (!this.islandWindow || this.islandWindow.isDestroyed()) {
          if (this.islandHoverWatchTimer) clearInterval(this.islandHoverWatchTimer)
          this.islandHoverWatchTimer = null
          return
        }
        const pt = screen.getCursorScreenPoint()
        const b = this.islandWindow.getBounds()
        const inside = pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height
        if (inside) {
          this.islandOutsideTicks = 0
        } else {
          this.islandOutsideTicks += 1
          if (this.islandOutsideTicks >= 3) {
            this.islandWindow.webContents.send('aura:island-force-collapse')
            if (this.islandHoverWatchTimer) clearInterval(this.islandHoverWatchTimer)
            this.islandHoverWatchTimer = null
            // Wait for the silky 540ms morph-down animation to finish before shrinking OS bounds
            setTimeout(() => {
              if (!this.islandWindow || this.islandWindow.isDestroyed() || this.islandHoverWatchTimer) {
                return
              }
              const cW = isMin ? 120 : 328
              const cH = isMin ? 50 : 62
              const cX = Math.round(primary.bounds.x + (primary.bounds.width - cW) / 2)
              const cY = posBottom
                ? primary.workArea.y + primary.workArea.height - cH - 6
                : primary.bounds.y + 6
              this.islandWindow.setBounds({ x: cX, y: cY, width: cW, height: cH })
            }, 540)
          }
        }
      }, 120)
    }
  }

  public setFullscreenHidden(hidden: boolean, settings: AuraSettings): void {
    if (this.isHiddenForFullscreen === hidden) return
    this.isHiddenForFullscreen = hidden
    this.syncOverlays(settings)
  }

  public broadcast(channel: string, payload: unknown): void {
    const all = this.getAllWindows()
    for (const win of all) {
      if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
        win.webContents.send(channel, payload)
      }
    }
  }

  public hideStudio(): void {
    if (this.studioWindow && !this.studioWindow.isDestroyed()) {
      // Destroy instead of hiding to immediately reclaim ~100 MB of Chromium RAM
      this.studioWindow.destroy()
      this.studioWindow = null
    }
  }

  public toggleStandby(settings: AuraSettings): boolean {
    if (this.standbyWindow && !this.standbyWindow.isDestroyed()) {
      this.standbyWindow.close()
      this.standbyWindow = null
      this.syncOverlays(settings)
      return false
    }

    const displays = screen.getAllDisplays()
    const target =
      displays.find((d) => d.id === settings.standby.targetDisplayId) ?? screen.getPrimaryDisplay()

    const win = new BrowserWindow({
      x: target.bounds.x,
      y: target.bounds.y,
      width: target.bounds.width,
      height: target.bounds.height,
      frame: false,
      fullscreen: true,
      backgroundColor: '#060609',
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.once('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.standbyWindow = null
      this.syncOverlays(settings)
    })
    loadRoute(win, 'standby')
    this.standbyWindow = win
    // Hide redundant floating lyrics & Dynamic Island while StandBy is active
    this.syncOverlays(settings)
    return true
  }

  public toggleLockScreen(settings: AuraSettings): boolean {
    if (this.lockScreenWindow && !this.lockScreenWindow.isDestroyed()) {
      this.unlockLockScreen(settings)
      return false
    }

    const primary = screen.getPrimaryDisplay()
    const win = new BrowserWindow({
      x: primary.bounds.x,
      y: primary.bounds.y,
      width: primary.bounds.width,
      height: primary.bounds.height,
      frame: false,
      fullscreen: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      backgroundColor: '#050508',
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.setAlwaysOnTop(true, 'screen-saver')
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.show()
        win.focus()
      }
    })
    win.on('closed', () => {
      this.lockScreenWindow = null
      this.syncOverlays(settings)
    })

    loadRoute(win, 'lockscreen')
    this.lockScreenWindow = win
    this.syncOverlays(settings)
    return true
  }

  public unlockLockScreen(settings: AuraSettings): void {
    if (this.lockScreenWindow && !this.lockScreenWindow.isDestroyed()) {
      this.lockScreenWindow.destroy()
    }
    this.lockScreenWindow = null
    this.syncOverlays(settings)
  }

  public onVinylBoundsChanged?: (bounds: { x: number; y: number }) => void

  private syncVinylWindow(settings: AuraSettings): void {
    const standbyOpen =
      Boolean(this.standbyWindow && !this.standbyWindow.isDestroyed()) ||
      Boolean(this.lockScreenWindow && !this.lockScreenWindow.isDestroyed())
    if (!settings.vinylWidget.enabled || this.isHiddenForFullscreen || standbyOpen) {
      if (this.vinylWindow && !this.vinylWindow.isDestroyed()) {
        this.vinylWindow.destroy()
      }
      this.vinylWindow = null
      return
    }

    const primary = screen.getPrimaryDisplay()
    const dim = Math.max(150, Math.min(300, settings.vinylWidget.size + 32))
    const pos = settings.vinylWidget.bounds ?? {
      x: primary.workArea.x + primary.workArea.width - dim - 28,
      y: primary.workArea.y + primary.workArea.height - dim - 28
    }

    if (!this.vinylWindow || this.vinylWindow.isDestroyed()) {
      const win = new BrowserWindow({
        x: pos.x,
        y: pos.y,
        width: dim,
        height: dim,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        focusable: !settings.vinylWidget.locked,
        hasShadow: false,
        resizable: false,
        fullscreenable: false,
        show: false,
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false
        }
      })

      win.setAlwaysOnTop(true, 'floating')
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) win.showInactive()
      })

      let saveTimer: NodeJS.Timeout | null = null
      win.on('moved', () => {
        if (saveTimer) clearTimeout(saveTimer)
        saveTimer = setTimeout(() => {
          if (!win.isDestroyed()) {
            const b = win.getBounds()
            this.onVinylBoundsChanged?.({ x: b.x, y: b.y })
          }
        }, 300)
      })

      loadRoute(win, 'vinyl')
      this.vinylWindow = win
    } else {
      this.vinylWindow.setSize(dim, dim)
    }

    this.vinylWindow.setIgnoreMouseEvents(settings.vinylWidget.locked, { forward: true })
    this.vinylWindow.setFocusable(!settings.vinylWidget.locked)
    this.applyContentProtection(this.vinylWindow, settings.general.hideInScreenShare)
  }

  private syncWallpaperWindow(settings: AuraSettings): void {
    if (!settings.wallpaper.enabled || this.isHiddenForFullscreen) {
      if (this.wallpaperWindow && !this.wallpaperWindow.isDestroyed()) {
        this.wallpaperWindow.destroy()
      }
      this.wallpaperWindow = null
      return
    }

    const primary = screen.getPrimaryDisplay()
    if (!this.wallpaperWindow || this.wallpaperWindow.isDestroyed()) {
      const win = new BrowserWindow({
        x: primary.bounds.x,
        y: primary.bounds.y,
        width: primary.bounds.width,
        height: primary.bounds.height,
        frame: false,
        skipTaskbar: true,
        focusable: false,
        resizable: false,
        movable: false,
        fullscreenable: false,
        type: process.platform === 'darwin' ? 'desktop' : undefined,
        backgroundColor: '#06060A',
        show: false,
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false
        }
      })
      win.setIgnoreMouseEvents(true, { forward: false })
      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) {
          win.showInactive()
          pinWindowBehindDesktopIcons(win)
          win.blur()
        }
      })
      loadRoute(win, 'wallpaper')
      this.wallpaperWindow = win
    }
  }

  public getAllWindows(): BrowserWindow[] {
    const list: BrowserWindow[] = []
    if (this.studioWindow && !this.studioWindow.isDestroyed()) list.push(this.studioWindow)
    if (this.islandWindow && !this.islandWindow.isDestroyed()) list.push(this.islandWindow)
    if (this.lyricsWindow && !this.lyricsWindow.isDestroyed()) list.push(this.lyricsWindow)
    if (this.standbyWindow && !this.standbyWindow.isDestroyed()) list.push(this.standbyWindow)
    if (this.lockScreenWindow && !this.lockScreenWindow.isDestroyed()) list.push(this.lockScreenWindow)
    if (this.vinylWindow && !this.vinylWindow.isDestroyed()) list.push(this.vinylWindow)
    if (this.wallpaperWindow && !this.wallpaperWindow.isDestroyed()) list.push(this.wallpaperWindow)
    for (const [, win] of this.glowWindows) {
      if (!win.isDestroyed()) list.push(win)
    }
    return list
  }

  private applyContentProtection(win: BrowserWindow, enabled: boolean): void {
    try {
      win.setContentProtection(enabled)
    } catch {
      // Ignore on unsupported platforms
    }
  }
}
