import { ipcMain, globalShortcut, BrowserWindow } from 'electron';
import { spawn } from 'node:child_process';

const SHELL = process.platform === 'win32' ? 'powershell.exe' : '/bin/sh';

function runShell(command, timeoutMs = 15000) {
  return new Promise((resolve) => {
    const args = process.platform === 'win32'
      ? ['-NoProfile', '-NonInteractive', '-Command', command]
      : ['-c', command];
    const child = spawn(SHELL, args, { windowsHide: true });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { try { child.kill(); } catch {} }, timeoutMs);
    child.stdout.on('data', d => { stdout += d.toString(); });
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    child.on('error', err => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: String(err?.message || err) });
    });
  });
}

const handlers = {
  'larpcode:input-move': async (_e, { x, y }) => {
    const cmd = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${Number(x)|0}, ${Number(y)|0})`;
    return runShell(cmd);
  },
  'larpcode:input-click': async (_e, { button = 'left', count = 1 } = {}) => {
    const down = button === 'right' ? '0x0008' : button === 'middle' ? '0x0020' : '0x0002';
    const up   = button === 'right' ? '0x0010' : button === 'middle' ? '0x0040' : '0x0004';
    const n = Math.max(1, Math.min(10, Number(count)|0));
    const cmd = `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);' -Name U -Namespace W; for($i=0;$i -lt ${n};$i++){ [W.U]::mouse_event(${down},0,0,0,[UIntPtr]::Zero); [W.U]::mouse_event(${up},0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 40 }`;
    return runShell(cmd);
  },
  'larpcode:input-scroll': async (_e, { delta = 0 } = {}) => {
    const d = Number(delta)|0;
    const cmd = `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, int dwData, UIntPtr dwExtraInfo);' -Name U -Namespace W; [W.U]::mouse_event(0x0800,0,0,${d},[UIntPtr]::Zero)`;
    return runShell(cmd);
  },
  'larpcode:input-key': async (_e, { key, down = false } = {}) => {
    const vk = keyToVk(key);
    if (vk === null) return { code: -1, stdout: '', stderr: 'unknown key: ' + key };
    const flag = down ? '0' : '2';
    const cmd = `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);' -Name K -Namespace W; [W.K]::keybd_event(${vk},0,${flag},[UIntPtr]::Zero)`;
    return runShell(cmd);
  },
  'larpcode:input-type': async (_e, { text = '' } = {}) => {
    const safe = String(text).replace(/'/g, "''");
    const cmd = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${safe}')`;
    return runShell(cmd);
  },
  'larpcode:input-shell': async (_e, { command = '' } = {}) => {
    if (typeof command !== 'string' || !command.trim()) return { code: -1, stdout: '', stderr: 'empty command' };
    return runShell(command);
  },
};

const keyMap = {
  'enter': 0x0D, 'return': 0x0D, 'tab': 0x09, 'esc': 0x1B, 'escape': 0x1B,
  'space': 0x20, 'backspace': 0x08, 'delete': 0x2E, 'insert': 0x2D,
  'up': 0x26, 'down': 0x28, 'left': 0x25, 'right': 0x27,
  'home': 0x24, 'end': 0x23, 'pageup': 0x21, 'pagedown': 0x22,
  'shift': 0x10, 'ctrl': 0x11, 'control': 0x11, 'alt': 0x12,
  'win': 0x5B, 'capslock': 0x14,
  'f1': 0x70, 'f2': 0x71, 'f3': 0x72, 'f4': 0x73, 'f5': 0x74, 'f6': 0x75,
  'f7': 0x76, 'f8': 0x77, 'f9': 0x78, 'f10': 0x79, 'f11': 0x7A, 'f12': 0x7B,
};
function keyToVk(key) {
  const k = String(key || '').toLowerCase();
  if (keyMap[k] !== undefined) return keyMap[k];
  if (/^[a-z]$/.test(k)) return k.toUpperCase().charCodeAt(0);
  if (/^[0-9]$/.test(k)) return k.charCodeAt(0);
  return null;
}

let active = true;
let registered = false;

function registerAll() {
  if (registered) return;
  for (const [channel, handler] of Object.entries(handlers)) {
    try { ipcMain.removeHandler(channel); } catch {}
    ipcMain.handle(channel, async (e, payload) => {
      if (!active) return { code: -1, stdout: '', stderr: 'input disabled by F8' };
      return handler(e, payload);
    });
  }
  registered = true;
}

function unregisterAll() {
  if (!registered) return;
  for (const channel of Object.keys(handlers)) {
    try { ipcMain.removeHandler(channel); } catch {}
  }
  registered = false;
}

export function registerInputBridge() {
  registerAll();

  const toggle = () => {
    active = !active;
    if (active) registerAll(); else unregisterAll();
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        try { win.webContents.send('larpcode:input-state', { active }); } catch {}
      }
    }
  };

  const ok = globalShortcut.register('F8', toggle);
  if (!ok) {
    console.error('[larpcode] globalShortcut F8 register failed');
  }
}