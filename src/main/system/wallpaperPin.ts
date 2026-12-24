import { BrowserWindow } from 'electron'
import { execFile } from 'child_process'

/**
 * Pins an Electron BrowserWindow behind Windows Desktop icons using the official
 * Win32 Progman -> WorkerW parenting technique (same approach as Wallpaper Engine).
 */
export function pinWindowBehindDesktopIcons(win: BrowserWindow): void {
  if (process.platform !== 'win32' || win.isDestroyed()) return
  try {
    const buf = win.getNativeWindowHandle()
    const hwnd = buf.length >= 8 ? buf.readBigInt64LE(0).toString() : buf.readInt32LE(0).toString()

    const ps = `
      $code = @'
      using System;
      using System.Runtime.InteropServices;
      public class WallpaperPin {
        public delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lParam);
        [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
        [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string className, string windowTitle);
        [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint flags, uint timeout, out IntPtr result);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc enumProc, IntPtr lParam);
        [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

        public static void Attach(long targetHwnd) {
          IntPtr progman = FindWindow("Progman", null);
          IntPtr res = IntPtr.Zero;
          SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out res);
          IntPtr workerw = IntPtr.Zero;
          EnumWindows((tophandle, topparamhandle) => {
            IntPtr p = FindWindowEx(tophandle, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (p != IntPtr.Zero) {
              workerw = FindWindowEx(IntPtr.Zero, tophandle, "WorkerW", null);
            }
            return true;
          }, IntPtr.Zero);
          if (workerw != IntPtr.Zero) {
            SetParent(new IntPtr(targetHwnd), workerw);
          }
        }
      }
'@
      Add-Type -TypeDefinition $code
      [WallpaperPin]::Attach(${hwnd})
    `
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { windowsHide: true, timeout: 3000 },
      () => {
        // Ignore if shell does not expose WorkerW (gracefully stays bottom-most)
      }
    )
  } catch {
    // Graceful no-op
  }
}
