import { execFile } from 'child_process'
import { EventEmitter } from 'events'

/**
 * Detects when a *different* application (e.g. a fullscreen game or fullscreen video)
 * is running in true borderless/exclusive fullscreen, while ignoring Aura's own overlays,
 * the Windows desktop/shell, and normal maximized apps like Spotify or Chrome.
 */
export class FullscreenWatcher extends EventEmitter {
  private timer: NodeJS.Timeout | null = null
  private lastFullscreen = false
  private enabled = true

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled && this.lastFullscreen) {
      this.lastFullscreen = false
      this.emit('change', false)
    }
  }

  public start(): void {
    if (this.timer) return
    this.timer = setInterval(() => {
      if (!this.enabled) return
      this.checkOnce()
    }, 3000)
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  private checkOnce(): void {
    if (process.platform === 'win32') {
      const ownPid = process.pid
      const ps = `
        $code = @'
        using System;
        using System.Runtime.InteropServices;
        public class RealFsCheck {
          [StructLayout(LayoutKind.Sequential)]
          public struct RECT { public int Left, Top, Right, Bottom; }
          [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
          [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
          [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
          [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
          [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
          public static bool IsRealFullscreen(uint ignorePid) {
            IntPtr h = GetForegroundWindow();
            if (h == IntPtr.Zero) return false;
            uint pid = 0;
            GetWindowThreadProcessId(h, out pid);
            if (pid == 0 || pid == ignorePid) return false;
            try {
              var proc = System.Diagnostics.Process.GetProcessById((int)pid);
              string name = proc.ProcessName.ToLowerInvariant();
              if (name == "explorer" || name == "electron" || name == "aura" || name == "searchhost" || name == "shellexperiencehost") return false;
            } catch {}
            int style = GetWindowLong(h, -16); // GWL_STYLE
            const int WS_CAPTION = 0x00C00000;
            const int WS_THICKFRAME = 0x00040000;
            // Normal maximized apps (Spotify, Chrome, VS Code) have WS_CAPTION or WS_THICKFRAME
            if ((style & WS_CAPTION) != 0 || (style & WS_THICKFRAME) != 0) return false;
            RECT r;
            if (!GetWindowRect(h, out r)) return false;
            int sw = GetSystemMetrics(0);
            int sh = GetSystemMetrics(1);
            return (r.Left <= 0 && r.Top <= 0 && r.Right >= sw && r.Bottom >= sh);
          }
        }
'@
        Add-Type -TypeDefinition $code
        [RealFsCheck]::IsRealFullscreen(${ownPid})
      `
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 2500 },
        (err, stdout) => {
          if (err) return
          const isFs = stdout.trim().toLowerCase() === 'true'
          if (isFs !== this.lastFullscreen) {
            this.lastFullscreen = isFs
            this.emit('change', isFs)
          }
        }
      )
    } else if (process.platform === 'darwin') {
      const script = `
        tell application "System Events"
          set frontApp to first application process whose frontmost is true
          try
            return value of attribute "AXFullScreen" of window 1 of frontApp
          on error
            return false
          end try
        end tell
      `
      execFile('osascript', ['-e', script], { timeout: 2000 }, (err, stdout) => {
        if (err) return
        const isFs = stdout.trim() === 'true'
        if (isFs !== this.lastFullscreen) {
          this.lastFullscreen = isFs
          this.emit('change', isFs)
        }
      })
    }
  }
}
