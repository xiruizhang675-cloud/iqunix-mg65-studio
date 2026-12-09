import { spawn, execFile, type ChildProcessWithoutNullStreams } from 'node:child_process';
import type { RunningWindowInfo } from '../shared/types';

/**
 * Cross-platform lightweight foreground application watcher:
 * - Windows: single hidden PowerShell Win32 GetForegroundWindow loop (emits on change)
 * - macOS: lightweight AppleScript (osascript) polling of System Events frontmost app
 */
export class ForegroundWindowWatcher {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private macTimer: NodeJS.Timeout | null = null;
  private lastMacApp = '';
  private onChange: (processName: string) => void;

  constructor(onChange: (processName: string) => void) {
    this.onChange = onChange;
  }

  public start(): void {
    if (process.platform === 'win32') {
      this.startWindows();
    } else if (process.platform === 'darwin') {
      this.startMac();
    }
  }

  private startMac(): void {
    if (this.macTimer) return;
    this.lastMacApp = '';
    const poll = () => {
      execFile(
        'osascript',
        [
          '-e',
          'tell application "System Events" to get name of first application process whose frontmost is true',
        ],
        { timeout: 2000 },
        (err, stdout) => {
          if (err) return;
          const name = stdout.trim();
          if (name && name !== this.lastMacApp) {
            this.lastMacApp = name;
            this.onChange(name);
          }
        },
      );
    };
    poll();
    this.macTimer = setInterval(poll, 1200);
  }

  private startWindows(): void {
    if (this.proc) return;

    const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class FgWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$last = ""
while ($true) {
  try {
    $hwnd = [FgWin]::GetForegroundWindow()
    if ($hwnd -ne [IntPtr]::Zero) {
      $pidOut = 0
      [void][FgWin]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)
      if ($pidOut -gt 0) {
        $p = Get-Process -Id $pidOut -ErrorAction SilentlyContinue
        if ($p -and $p.ProcessName) {
          $name = "$($p.ProcessName).exe"
          if ($name -ne $last) {
            $last = $name
            [Console]::Out.WriteLine($name)
            [Console]::Out.Flush()
          }
        }
      }
    }
  } catch {}
  Start-Sleep -Milliseconds 900
}
`;

    this.proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', script],
      { windowsHide: true },
    );

    let buffer = '';
    this.proc.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf-8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          this.onChange(trimmed);
        }
      }
    });

    this.proc.on('exit', () => {
      this.proc = null;
    });
  }

  public stop(): void {
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }
    if (this.macTimer) {
      clearInterval(this.macTimer);
      this.macTimer = null;
      this.lastMacApp = '';
    }
  }

  public static listRunningWindows(): Promise<RunningWindowInfo[]> {
    return new Promise((resolve) => {
      if (process.platform === 'darwin') {
        execFile(
          'osascript',
          [
            '-e',
            'tell application "System Events" to get name of every application process whose background only is false',
          ],
          { timeout: 4000 },
          (err, stdout) => {
            if (err || !stdout.trim()) {
              resolve([]);
              return;
            }
            const names = stdout
              .trim()
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const unique = Array.from(new Set(names)).sort();
            resolve(unique.map((name) => ({ processName: name, title: name })));
          },
        );
        return;
      }

      if (process.platform !== 'win32') {
        resolve([]);
        return;
      }

      const cmd = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -ne '' } |
  Select-Object @{n='processName';e={"$($_.ProcessName).exe"}}, @{n='title';e={$_.MainWindowTitle}} |
  Sort-Object processName -Unique |
  ConvertTo-Json -Compress
`;
      execFile(
        'powershell.exe',
        ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', cmd],
        { windowsHide: true, timeout: 5000 },
        (err, stdout) => {
          if (err || !stdout.trim()) {
            resolve([]);
            return;
          }
          try {
            const parsed = JSON.parse(stdout.trim());
            const arr = Array.isArray(parsed) ? parsed : [parsed];
            resolve(
              arr
                .filter((x) => x && x.processName)
                .map((x) => ({
                  processName: String(x.processName),
                  title: String(x.title || ''),
                })),
            );
          } catch {
            resolve([]);
          }
        },
      );
    });
  }
}
