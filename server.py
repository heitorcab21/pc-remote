"""
PC Remote - controle seu PC Windows pelo celular.
Servidor: roda no PC, serve o app web para o celular e executa os comandos.
"""
import asyncio
import ctypes
import datetime
import io
import ipaddress
import json
import os
import re
import secrets
import socket
import ssl
import subprocess
import sys
import threading
import time
import unicodedata
import urllib.parse
import webbrowser
from ctypes import wintypes
from pathlib import Path

from aiohttp import web, WSMsgType

try:
    import mss
    from PIL import Image, ImageDraw
except ImportError:  # espelhamento fica desativado
    mss = None

try:
    import psutil
except ImportError:
    psutil = None

if getattr(sys, "frozen", False):  # rodando como PCRemote.exe (PyInstaller)
    BASE = Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    DATA = Path(sys.executable).resolve().parent / "PCRemote-dados"
else:
    BASE = Path(__file__).resolve().parent
    DATA = BASE / "data"
STATIC = BASE / "static"
DATA.mkdir(exist_ok=True)
CONFIG_FILE = DATA / "config.json"
CUSTOM_FILE = DATA / "custom_remotes.json"
QUICK_FILE = DATA / "quick_actions.json"

# ---------------------------------------------------------------- config
def load_config():
    cfg = {}
    if CONFIG_FILE.exists():
        try:
            cfg = json.loads(CONFIG_FILE.read_text("utf-8-sig"))
        except Exception:
            cfg = {}
    cfg.setdefault("token", secrets.token_urlsafe(12))
    cfg.setdefault("http_port", 8000)
    cfg.setdefault("https_port", 8443)
    # endereço do app instalável (GitHub Pages)
    cfg.setdefault("pages_url", "https://heitorcab21.github.io/pc-remote/")
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2), "utf-8")
    return cfg

CFG = load_config()
TOKEN = CFG["token"]

# ---------------------------------------------------------------- Win32
user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

try:  # coordenadas em pixels reais (iguais às do mss)
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    try:
        user32.SetProcessDPIAware()
    except Exception:
        pass

ULONG_PTR = ctypes.c_size_t

class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]

class HARDWAREINPUT(ctypes.Structure):
    _fields_ = [("uMsg", wintypes.DWORD), ("wParamL", wintypes.WORD), ("wParamH", wintypes.WORD)]

class _INPUTUNION(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("hi", HARDWAREINPUT)]

class INPUT(ctypes.Structure):
    _fields_ = [("type", wintypes.DWORD), ("u", _INPUTUNION)]

user32.SendInput.argtypes = (wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
user32.SendInput.restype = wintypes.UINT
user32.GetClipboardData.restype = ctypes.c_void_p
user32.SetClipboardData.argtypes = (wintypes.UINT, ctypes.c_void_p)
user32.SetClipboardData.restype = ctypes.c_void_p
kernel32.GlobalLock.argtypes = (ctypes.c_void_p,)
kernel32.GlobalLock.restype = ctypes.c_void_p
kernel32.GlobalUnlock.argtypes = (ctypes.c_void_p,)
kernel32.GlobalAlloc.argtypes = (wintypes.UINT, ctypes.c_size_t)
kernel32.GlobalAlloc.restype = ctypes.c_void_p
user32.PostMessageW.argtypes = (wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)

INPUT_MOUSE, INPUT_KEYBOARD = 0, 1
M_MOVE, M_LDOWN, M_LUP, M_RDOWN, M_RUP, M_MDOWN, M_MUP = 0x1, 0x2, 0x4, 0x8, 0x10, 0x20, 0x40
M_XDOWN, M_XUP, M_WHEEL, M_HWHEEL = 0x80, 0x100, 0x800, 0x1000
K_EXT, K_UP, K_UNICODE = 0x1, 0x2, 0x4

def _send(inputs):
    arr = (INPUT * len(inputs))(*inputs)
    user32.SendInput(len(inputs), arr, ctypes.sizeof(INPUT))

def _mouse(flags, dx=0, dy=0, data=0):
    i = INPUT(type=INPUT_MOUSE)
    i.u.mi = MOUSEINPUT(dx, dy, data & 0xFFFFFFFF, flags, 0, 0)
    return i

def _key(vk, up=False, scan=0, unicode=False):
    i = INPUT(type=INPUT_KEYBOARD)
    flags = (K_UP if up else 0)
    if unicode:
        flags |= K_UNICODE
        vk = 0
    elif vk in EXTENDED:
        flags |= K_EXT
    i.u.ki = KEYBDINPUT(vk, scan, flags, 0, 0)
    return i

def mouse_move(dx, dy):
    _send([_mouse(M_MOVE, int(dx), int(dy))])

BTN = {"left": (M_LDOWN, M_LUP), "right": (M_RDOWN, M_RUP), "middle": (M_MDOWN, M_MUP)}

def mouse_click(b="left", n=1):
    d, u = BTN.get(b, BTN["left"])
    seq = []
    for _ in range(max(1, min(int(n), 3))):
        seq += [_mouse(d), _mouse(u)]
    _send(seq)

def mouse_button(b, down):
    d, u = BTN.get(b, BTN["left"])
    _send([_mouse(d if down else u)])

def mouse_scroll(dy=0, dx=0):
    seq = []
    if dy:
        seq.append(_mouse(M_WHEEL, data=int(dy)))
    if dx:
        seq.append(_mouse(M_HWHEEL, data=int(dx)))
    if seq:
        _send(seq)

VK = {
    "enter": 0x0D, "return": 0x0D, "esc": 0x1B, "escape": 0x1B, "tab": 0x09, "space": 0x20,
    "backspace": 0x08, "bksp": 0x08, "delete": 0x2E, "del": 0x2E, "insert": 0x2D, "ins": 0x2D,
    "home": 0x24, "end": 0x23, "pgup": 0x21, "pageup": 0x21, "pgdn": 0x22, "pagedown": 0x22,
    "left": 0x25, "up": 0x26, "right": 0x27, "down": 0x28,
    "ctrl": 0x11, "control": 0x11, "shift": 0x10, "alt": 0x12, "win": 0x5B, "lwin": 0x5B, "rwin": 0x5C,
    "rctrl": 0xA3, "ralt": 0xA5, "altgr": 0xA5, "apps": 0x5D, "menu": 0x5D,
    "capslock": 0x14, "numlock": 0x90, "scrolllock": 0x91, "printscreen": 0x2C, "prtsc": 0x2C,
    "pause": 0x13, "break": 0x13,
    "volup": 0xAF, "voldown": 0xAE, "mute": 0xAD, "next": 0xB0, "prev": 0xB1, "stop": 0xB2,
    "playpause": 0xB3, "browserback": 0xA6, "browserforward": 0xA7, "browserrefresh": 0xA8,
    "browserstop": 0xA9, "browsersearch": 0xAA, "browserfav": 0xAB, "browserhome": 0xAC,
    "mail": 0xB4, "mediaselect": 0xB5, "app1": 0xB6, "app2": 0xB7, "sleepkey": 0x5F,
    "multiply": 0x6A, "add": 0x6B, "separator": 0x6C, "subtract": 0x6D, "decimal": 0x6E, "divide": 0x6F,
    "semicolon": 0xBA, ";": 0xBA, "plus": 0xBB, "=": 0xBB, "equal": 0xBB, "comma": 0xBC, ",": 0xBC,
    "minus": 0xBD, "-": 0xBD, "period": 0xBE, ".": 0xBE, "slash": 0xBF, "/": 0xBF,
    "backquote": 0xC0, "`": 0xC0, "[": 0xDB, "backslash": 0xDC, "\\": 0xDC, "]": 0xDD, "quote": 0xDE, "'": 0xDE,
}
for c in "abcdefghijklmnopqrstuvwxyz":
    VK[c] = ord(c.upper())
for d in range(10):
    VK[str(d)] = 0x30 + d
    VK[f"num{d}"] = 0x60 + d
for f in range(1, 25):
    VK[f"f{f}"] = 0x6F + f

EXTENDED = {0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E, 0x5B, 0x5C, 0x5D, 0x6F,
            0x90, 0xA3, 0xA5, 0x2C, 0xAD, 0xAE, 0xAF, 0xB0, 0xB1, 0xB2, 0xB3, 0xA6, 0xA7, 0xA8,
            0xA9, 0xAA, 0xAB, 0xAC, 0xB4, 0xB5, 0xB6, 0xB7}

def vk_of(name):
    name = name.strip().lower()
    if name in VK:
        return VK[name]
    if name.startswith("vk") and len(name) > 2:
        return int(name[2:], 16)
    raise ValueError(f"tecla desconhecida: {name}")

def key_combo(combo):
    """'ctrl+shift+t' -> pressiona e solta. Aceita várias combinações separadas por espaço."""
    for part in combo.split():
        keys = [vk_of(k) for k in part.split("+") if k]
        seq = [_key(k) for k in keys] + [_key(k, up=True) for k in reversed(keys)]
        _send(seq)
        if len(combo.split()) > 1:
            time.sleep(0.03)

def key_state(name, down):
    _send([_key(vk_of(name), up=not down)])

def type_text(text):
    seq = []
    for ch in text:
        if ch == "\n":
            seq += [_key(0x0D), _key(0x0D, up=True)]
            continue
        if ch == "\t":
            seq += [_key(0x09), _key(0x09, up=True)]
            continue
        data = ch.encode("utf-16-le")
        for j in range(0, len(data), 2):
            unit = int.from_bytes(data[j:j + 2], "little")
            seq += [_key(0, scan=unit, unicode=True), _key(0, up=True, scan=unit, unicode=True)]
    for j in range(0, len(seq), 200):
        _send(seq[j:j + 200])

# ---------------------------------------------------------------- clipboard
def clip_get():
    for _ in range(5):
        if user32.OpenClipboard(None):
            break
        time.sleep(0.05)
    else:
        return ""
    try:
        h = user32.GetClipboardData(13)  # CF_UNICODETEXT
        if not h:
            return ""
        p = kernel32.GlobalLock(h)
        try:
            return ctypes.wstring_at(p)
        finally:
            kernel32.GlobalUnlock(h)
    finally:
        user32.CloseClipboard()

def clip_set(text):
    data = (text + "\0").encode("utf-16-le")
    for _ in range(5):
        if user32.OpenClipboard(None):
            break
        time.sleep(0.05)
    else:
        raise RuntimeError("área de transferência ocupada")
    try:
        user32.EmptyClipboard()
        h = kernel32.GlobalAlloc(0x0002, len(data))
        p = kernel32.GlobalLock(h)
        ctypes.memmove(p, data, len(data))
        kernel32.GlobalUnlock(h)
        user32.SetClipboardData(13, h)
    finally:
        user32.CloseClipboard()

# ---------------------------------------------------------------- monitores
def monitors():
    if mss is None:
        return []
    with (mss.MSS() if hasattr(mss, 'MSS') else mss.mss()) as s:
        return [dict(m) for m in s.monitors]

def abs_click(fx, fy, mon=1, button=None):
    mons = monitors()
    m = mons[mon] if 0 < mon < len(mons) else mons[1]
    x = int(m["left"] + max(0.0, min(1.0, fx)) * (m["width"] - 1))
    y = int(m["top"] + max(0.0, min(1.0, fy)) * (m["height"] - 1))
    user32.SetCursorPos(x, y)
    if button:
        time.sleep(0.02)
        mouse_click(button)

_tl = threading.local()

def grab_jpeg(mon=1, width=1000, quality=60, last_key=None):
    """Foto da tela em JPEG. Com last_key: devolve (None, key) se nada mudou desde a última (economiza Wi-Fi)."""
    sct = getattr(_tl, "sct", None)
    if sct is None:
        sct = _tl.sct = (mss.MSS() if hasattr(mss, 'MSS') else mss.mss())
    mons = sct.monitors
    m = mons[mon] if 0 < mon < len(mons) else mons[1]
    shot = sct.grab(m)
    pt = wintypes.POINT()
    user32.GetCursorPos(ctypes.byref(pt))
    key = None
    if last_key is not None:
        raw = shot.raw
        key = (hash(bytes(raw[::4093])), pt.x, pt.y, width, quality)
        if key == last_key:
            return None, key
    img = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")
    scale = 1.0
    if width and width < img.width:
        f = img.width // width                     # reduzir por inteiro é bem mais rápido que redimensionar
        if f >= 2:
            img = img.reduce(f)
        if width < img.width * 0.95:
            img = img.resize((width, max(1, int(img.height * width / img.width))), Image.BILINEAR)
        scale = img.width / shot.size[0]
    cx, cy = (pt.x - m["left"]) * scale, (pt.y - m["top"]) * scale
    if 0 <= cx < img.width and 0 <= cy < img.height:
        d = ImageDraw.Draw(img)
        r = max(4, int(7 * scale + 3))
        d.polygon([(cx, cy), (cx, cy + r * 2.2), (cx + r * 0.6, cy + r * 1.6), (cx + r * 1.5, cy + r * 1.5)],
                  fill=(255, 255, 255), outline=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=int(quality))
    if last_key is not None:
        return buf.getvalue(), key
    return buf.getvalue()

# ---------------------------------------------------------------- janelas
EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

def list_windows():
    out = []
    def cb(hwnd, _):
        if not user32.IsWindowVisible(hwnd):
            return True
        n = user32.GetWindowTextLengthW(hwnd)
        if n == 0:
            return True
        if user32.GetWindow(hwnd, 4):  # GW_OWNER -> janelas auxiliares
            return True
        buf = ctypes.create_unicode_buffer(n + 1)
        user32.GetWindowTextW(hwnd, buf, n + 1)
        title = buf.value
        cloaked = wintypes.DWORD()
        try:
            ctypes.windll.dwmapi.DwmGetWindowAttribute(hwnd, 14, ctypes.byref(cloaked), 4)
        except Exception:
            pass
        if cloaked.value:
            return True
        pid = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        exe = ""
        if psutil:
            try:
                exe = psutil.Process(pid.value).name()
            except Exception:
                pass
        if title == "Program Manager":
            return True
        out.append({"hwnd": int(hwnd), "title": title, "exe": exe,
                    "min": bool(user32.IsIconic(hwnd))})
        return True
    user32.EnumWindows(EnumWindowsProc(cb), 0)
    return out

def window_op(hwnd, op):
    hwnd = wintypes.HWND(int(hwnd))
    if op == "focus":
        if user32.IsIconic(hwnd):
            user32.ShowWindow(hwnd, 9)
        _send([_key(0x12), _key(0x12, up=True)])  # libera o SetForegroundWindow
        user32.SetForegroundWindow(hwnd)
    elif op == "close":
        user32.PostMessageW(hwnd, 0x0010, 0, 0)
    elif op == "min":
        user32.ShowWindow(hwnd, 6)
    elif op == "max":
        user32.ShowWindow(hwnd, 3)
    elif op == "restore":
        user32.ShowWindow(hwnd, 9)

# ---------------------------------------------------------------- ações
def run_ps(cmd):
    subprocess.Popen(["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", cmd],
                     creationflags=0x08000000)

def set_brightness(arg):
    if arg in ("up", "down"):
        delta = 10 if arg == "up" else -10
        cmd = ("$b=(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness).CurrentBrightness;"
               f"$n=[Math]::Max(0,[Math]::Min(100,$b+({delta})));"
               "(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1,$n)")
    else:
        n = max(0, min(100, int(arg)))
        cmd = f"(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1,{n})"
    run_ps(cmd)

def power(arg):
    if arg == "shutdown":
        subprocess.Popen("shutdown /s /t 10", shell=True)
        return "Desligando em 10 s (use 'Cancelar' para abortar)"
    if arg == "restart":
        subprocess.Popen("shutdown /r /t 10", shell=True)
        return "Reiniciando em 10 s"
    if arg == "cancel":
        subprocess.Popen("shutdown /a", shell=True)
        return "Desligamento cancelado"
    if arg == "logoff":
        subprocess.Popen("shutdown /l", shell=True)
        return "Saindo da conta"
    if arg == "lock":
        user32.LockWorkStation()
        return "PC bloqueado"
    if arg == "sleep":
        ctypes.windll.powrprof.SetSuspendState(False, True, False)
        return "Suspendendo"
    if arg == "hibernate":
        ctypes.windll.powrprof.SetSuspendState(True, True, False)
        return "Hibernando"
    if arg == "monitoroff":
        user32.PostMessageW(wintypes.HWND(0xFFFF), 0x0112, 0xF170, 2)
        return "Tela desligada"
    if arg == "monitoron":
        mouse_move(1, 0); mouse_move(-1, 0)
        return "Tela ligada"
    raise ValueError(f"energia: {arg}")

MEDIA = {"playpause": "playpause", "play": "playpause", "pause": "playpause", "next": "next",
         "prev": "prev", "previous": "prev", "stop": "stop", "volup": "volup", "voldown": "voldown",
         "mute": "mute"}

def set_volume(n):
    n = max(0, min(100, int(n)))
    seq = []
    for _ in range(50):
        seq += [_key(0xAE), _key(0xAE, up=True)]
    _send(seq)
    seq = []
    for _ in range(round(n / 2)):
        seq += [_key(0xAF), _key(0xAF, up=True)]
    if seq:
        _send(seq)

def open_target(target):
    target = target.strip()
    if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I) and not re.match(r"^[a-z]:\\", target, re.I):
        os.startfile(target)  # URL / URI (https:, spotify:, ms-settings:, steam:)
    elif os.path.exists(os.path.expandvars(target)):
        os.startfile(os.path.expandvars(target))
    else:
        subprocess.Popen(f'start "" {target}', shell=True)

def do_action(a):
    """Executa uma ação. Formato 'tipo:argumento'. Também aceita uma lista (sequência)."""
    if isinstance(a, list):
        msg = None
        for item in a:
            msg = do_action(item) or msg
        return msg
    a = str(a)
    typ, _, arg = a.partition(":")
    typ = typ.strip().lower()
    if typ == "key":
        key_combo(arg)
    elif typ == "text":
        type_text(arg)
    elif typ == "media":
        key_combo(MEDIA.get(arg, arg))
    elif typ == "vol":
        if arg.startswith("set:"):
            set_volume(arg[4:])
        else:
            key_combo({"up": "volup", "down": "voldown", "mute": "mute"}[arg])
    elif typ == "mouse":
        if arg == "double":
            mouse_click("left", 2)
        else:
            mouse_click(arg)
    elif typ == "power":
        return power(arg)
    elif typ == "bright":
        set_brightness(arg)
    elif typ == "run":
        subprocess.Popen(arg, shell=True)
    elif typ in ("open", "url"):
        open_target(arg)
    elif typ == "wait":
        time.sleep(min(int(arg), 5000) / 1000)
    elif typ == "clip":
        clip_set(arg)
    elif typ == "voice":
        return voice_command(arg)
    else:
        raise ValueError(f"ação desconhecida: {a}")
    return None

# ---------------------------------------------------------------- voz
def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn").strip(" .!?")

SITES = {
    "youtube": "https://www.youtube.com", "netflix": "https://www.netflix.com", "google": "https://www.google.com",
    "gmail": "https://mail.google.com", "whatsapp": "https://web.whatsapp.com", "twitch": "https://www.twitch.tv",
    "prime video": "https://www.primevideo.com", "disney": "https://www.disneyplus.com", "max": "https://play.max.com",
    "globoplay": "https://globoplay.globo.com", "instagram": "https://www.instagram.com", "x": "https://x.com",
    "twitter": "https://x.com", "facebook": "https://www.facebook.com", "github": "https://github.com",
    "chatgpt": "https://chatgpt.com", "claude": "https://claude.ai", "mapas": "https://maps.google.com",
    "maps": "https://maps.google.com", "drive": "https://drive.google.com", "tradutor": "https://translate.google.com",
}
APPS = {
    "bloco de notas": "notepad", "notepad": "notepad", "calculadora": "calc", "paint": "mspaint",
    "explorador": "explorer", "explorador de arquivos": "explorer", "arquivos": "explorer",
    "gerenciador de tarefas": "taskmgr", "cmd": "cmd", "prompt de comando": "cmd", "terminal": "wt",
    "powershell": "powershell", "configuracoes": "ms-settings:", "spotify": "spotify:", "chrome": "chrome",
    "firefox": "firefox", "edge": "msedge", "word": "winword", "excel": "excel", "powerpoint": "powerpnt",
    "steam": "steam://open/main", "discord": "discord:", "vlc": "vlc", "obs": "obs64",
    "vs code": "code", "vscode": "code", "camera": "microsoft.windows.camera:", "loja": "ms-windows-store:",
    "painel de controle": "control", "fotos": "ms-photos:", "relogio": "ms-clock:", "email": "outlookmail:",
}
SIMPLE = [
    (r"(cancelar|cancela) (o )?desligamento", "power:cancel", "Desligamento cancelado"),
    (r"desliga(r)? (a )?(tela|monitor)", "power:monitoroff", "Tela desligada"),
    (r"(desligar|desliga)( o)?( pc| computador)?$", "power:shutdown", None),
    (r"reinicia(r)?( o)?( pc| computador)?$", "power:restart", None),
    (r"(suspender|suspende|dormir|modo de suspensao)", "power:sleep", None),
    (r"hibernar", "power:hibernate", None),
    (r"bloquea(r)?|bloqueia", "power:lock", None),
    (r"(aumentar|aumenta|subir|sobe) (o )?volume|volume (acima|mais alto)|mais alto", ["vol:up"] * 5, "Volume +10"),
    (r"(diminuir|diminui|abaixar|abaixa|baixar|baixa) (o )?volume|volume (abaixo|mais baixo)|mais baixo", ["vol:down"] * 5, "Volume -10"),
    (r"(mudo|silenciar|silencia|mutar|muta|desmutar|tirar (o )?mudo)", "vol:mute", "Mudo alternado"),
    (r"(pausar|pausa|pause|play|tocar|toca|continuar|continua|reproduzir|dar play)$", "media:playpause", "Play/Pause"),
    (r"(proxima|proximo|avancar|pular)( musica| faixa| video)?$", "media:next", "Próxima"),
    (r"(anterior|voltar musica|musica anterior|faixa anterior)", "media:prev", "Anterior"),
    (r"(parar musica|parar)$", "media:stop", "Parar"),
    (r"(fechar janela|fecha (a )?janela|fechar programa)", "key:alt+f4", "Janela fechada"),
    (r"(fechar aba|fecha (a )?aba)", "key:ctrl+w", "Aba fechada"),
    (r"(nova aba|abrir aba|abre (uma )?aba)", "key:ctrl+t", "Nova aba"),
    (r"(reabrir aba)", "key:ctrl+shift+t", "Aba reaberta"),
    (r"(minimizar tudo|area de trabalho|mostrar area de trabalho)", "key:win+d", "Área de trabalho"),
    (r"(minimizar|minimiza)( janela)?$", "key:win+down", "Minimizado"),
    (r"(maximizar|maximiza)( janela)?$", "key:win+up", "Maximizado"),
    (r"(trocar|alternar|mudar) (de )?janela|proxima janela", "key:alt+tab", "Janela alternada"),
    (r"tela cheia", "key:f11", "Tela cheia"),
    (r"(print|captura de tela|tirar print|screenshot)", "key:win+printscreen", "Captura salva em Imagens"),
    (r"(copiar|copia)$", "key:ctrl+c", "Copiado"),
    (r"(colar|cola)$", "key:ctrl+v", "Colado"),
    (r"(recortar)$", "key:ctrl+x", "Recortado"),
    (r"(desfazer)$", "key:ctrl+z", "Desfeito"),
    (r"(refazer)$", "key:ctrl+y", "Refeito"),
    (r"(selecionar tudo)$", "key:ctrl+a", "Tudo selecionado"),
    (r"(salvar)$", "key:ctrl+s", "Salvo"),
    (r"(atualizar|recarregar)( pagina)?$", "key:f5", "Atualizado"),
    (r"(voltar|volta)( pagina)?$", "key:alt+left", "Voltar"),
    (r"(enter|confirmar|ok)$", "key:enter", "Enter"),
    (r"(apagar|apaga|backspace)$", "key:backspace", "Apagado"),
    (r"(esc|escape|sair)$", "key:esc", "Esc"),
    (r"(espaco)$", "key:space", "Espaço"),
    (r"(rolar|descer|desce)( para)?( baixo)?$", "key:pgdn", "Rolando"),
    (r"(subir|sobe|rolar para cima)$", "key:pgup", "Rolando"),
    (r"(clicar|clique|clica)$", "mouse:left", "Clique"),
    (r"(clique direito|botao direito)$", "mouse:right", "Clique direito"),
    (r"(aumentar|aumenta) (o )?brilho", "bright:up", "Brilho +"),
    (r"(diminuir|diminui|abaixar) (o )?brilho", "bright:down", "Brilho -"),
    (r"(proximo slide)$", "key:right", "Próximo slide"),
    (r"(slide anterior)$", "key:left", "Slide anterior"),
    (r"(menu iniciar|iniciar)$", "key:win", "Menu Iniciar"),
]

def voice_command(text):
    raw = text.strip()
    t = norm(raw)
    rawn = unicodedata.normalize("NFC", raw.lower()).strip(" .!?")
    orig = (lambda mm, g: rawn[mm.start(g):mm.end(g)] if len(rawn) == len(t) else mm.group(g))
    if not t:
        raise ValueError("Nada foi dito")
    m = re.match(r"^(digitar|digite|digita|escrever|escreva|escreve)\s+(.+)$", t)
    if m:
        # mantém acentos e maiúsculas do texto original
        words = raw.split(None, 1)
        type_text(words[1] if len(words) > 1 else m.group(2))
        return f"Digitado: {orig(m, 2)}"
    m = re.match(r"^volume( em| para)?\s+(\d+)( por cento|%)?$", t)
    if m:
        set_volume(m.group(2))
        return f"Volume em {m.group(2)}%"
    m = re.match(r"^brilho( em| para)?\s+(\d+)( por cento|%)?$", t)
    if m:
        set_brightness(m.group(2))
        return f"Brilho em {m.group(2)}%"
    m = re.match(r"^(tocar|toca|assistir|procurar|pesquisar|buscar)\s+(.+?)\s+no youtube$", t) or \
        re.match(r"^youtube\s+(.+)$", t)
    if m:
        q = orig(m, m.lastindex)
        open_target("https://www.youtube.com/results?search_query=" + urllib.parse.quote(q))
        return f"YouTube: {q}"
    m = re.match(r"^(pesquisar|pesquisa|buscar|busca|procurar|procura|google)\s+(por\s+)?(.+)$", t)
    if m:
        q = orig(m, 3)
        open_target("https://www.google.com/search?q=" + urllib.parse.quote(q))
        return f"Pesquisando: {q}"
    for pattern, action, msg in SIMPLE:
        if re.search(r"^(" + pattern + r")", t):
            res = do_action(action)
            return res or msg or "OK"
    m = re.match(r"^(abrir|abre|abra|iniciar|inicia|executar|executa)\s+(o |a )?(.+)$", t)
    if m:
        name = m.group(3).strip()
        if name in SITES:
            open_target(SITES[name]); return f"Abrindo {name}"
        if name in APPS:
            open_target(APPS[name]); return f"Abrindo {name}"
        if re.match(r"^[\w-]+\.(com|net|org|br|tv|io|ai|app|dev)(\.br)?$", name.replace(" ", "")):
            open_target("https://" + name.replace(" ", "")); return f"Abrindo {name}"
        # tenta como programa; senão, pesquisa no menu iniciar
        key_combo("win"); time.sleep(0.6); type_text(name); time.sleep(0.8); key_combo("enter")
        return f"Abrindo {name} pelo menu Iniciar"
    raise ValueError(f"Não entendi: \"{raw}\"")

# ---------------------------------------------------------------- arquivos
def list_dir(path):
    if not path:
        drives = os.listdrives() if hasattr(os, "listdrives") else [f"{c}:\\" for c in "CDEFGH" if os.path.exists(f"{c}:\\")]
        home = Path.home()
        fav = [{"name": n, "path": str(home / n), "dir": True, "fav": True}
               for n in ("Desktop", "Documents", "Downloads", "Pictures", "Music", "Videos") if (home / n).exists()]
        return {"path": "", "parent": None,
                "items": fav + [{"name": d, "path": d, "dir": True} for d in drives]}
    p = Path(path)
    items = []
    try:
        for e in os.scandir(p):
            try:
                is_dir = e.is_dir()
                st = e.stat() if not is_dir else None
                if e.name.startswith("$") or e.name.lower() in ("desktop.ini", "thumbs.db"):
                    continue
                items.append({"name": e.name, "path": e.path, "dir": is_dir,
                              "size": st.st_size if st else None})
            except OSError:
                pass
    except PermissionError:
        raise ValueError("Sem permissão para abrir essa pasta")
    items.sort(key=lambda i: (not i["dir"], i["name"].lower()))
    parent = str(p.parent) if p.parent != p else ""
    return {"path": str(p), "parent": parent, "items": items}

# ---------------------------------------------------------------- persistência
def read_json(f, default):
    try:
        return json.loads(f.read_text("utf-8-sig"))
    except Exception:
        return default

def write_json(f, data):
    f.write_text(json.dumps(data, ensure_ascii=False, indent=2), "utf-8")

# ---------------------------------------------------------------- rede / certificado
def lan_ips():
    ips = []
    if psutil:
        for name, addrs in psutil.net_if_addrs().items():
            for a in addrs:
                if a.family == socket.AF_INET and not a.address.startswith(("127.", "169.254.")):
                    ips.append((name, a.address))
    else:
        for a in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not a.startswith("127."):
                ips.append(("", a))
    def score(item):
        name, ip = item
        n = name.lower()
        vpn = any(k in n for k in ("nord", "vpn", "tailscale", "zerotier", "hamachi", "vethernet", "virtual", "vmware", "vbox", "wsl"))
        pref = 0 if ip.startswith("192.168.") else 1 if ip.startswith("10.") else 2
        return (vpn, pref)
    ips.sort(key=score)
    return ips

def ensure_cert():
    cert, key = DATA / "cert.pem", DATA / "key.pem"
    if cert.exists() and key.exists():
        return cert, key
    try:
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        from cryptography.x509.oid import NameOID
    except ImportError:
        return None
    k = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "PC Remote")])
    alt = [x509.DNSName("localhost"), x509.DNSName(socket.gethostname())]
    for _, ip in lan_ips():
        alt.append(x509.IPAddress(ipaddress.ip_address(ip)))
    alt.append(x509.IPAddress(ipaddress.ip_address("127.0.0.1")))
    now = datetime.datetime.now(datetime.timezone.utc)
    c = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(k.public_key())
         .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(days=1))
         .not_valid_after(now + datetime.timedelta(days=3650))
         .add_extension(x509.SubjectAlternativeName(alt), critical=False)
         .sign(k, hashes.SHA256()))
    cert.write_bytes(c.public_bytes(serialization.Encoding.PEM))
    key.write_bytes(k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL,
                                    serialization.NoEncryption()))
    return cert, key

# ---------------------------------------------------------------- web
PUBLIC = ("/manifest.json", "/sw.js", "/static/icon", "/static/style.css", "/static/config.js", "/trust", "/show-window")

def is_local(request):
    return request.remote in ("127.0.0.1", "::1")

def origin_allowed(origin):
    """O app hospedado no GitHub Pages (e testes locais) pode falar com este PC. O token continua obrigatório."""
    if not origin:
        return False
    pages = urllib.parse.urlparse(CFG.get("pages_url", ""))
    o = urllib.parse.urlparse(origin)
    if pages.scheme and o.scheme == pages.scheme and o.netloc == pages.netloc:
        return True
    return o.hostname in ("localhost", "127.0.0.1")

CORS_HEADERS = {
    "Access-Control-Allow-Headers": "X-Token, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Private-Network": "true",  # Chrome: site da internet acessando a rede local
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
}

@web.middleware
async def cors(request, handler):
    origin = request.headers.get("Origin")
    ok = origin_allowed(origin)
    if request.method == "OPTIONS":
        if not ok:
            return web.Response(status=403)
        return web.Response(status=204, headers={"Access-Control-Allow-Origin": origin, **CORS_HEADERS})
    resp = await handler(request)
    if ok and not resp.prepared:
        resp.headers["Access-Control-Allow-Origin"] = origin
        for k, v in CORS_HEADERS.items():
            resp.headers.setdefault(k, v)
    return resp

TRUST_HTML = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<body style="background:#121417;color:#e8eaed;font-family:system-ui,sans-serif;text-align:center;padding:40px">
<div style="font-size:60px">✅</div><h2>Certificado do PC autorizado</h2><p>Voltando para o app...</p>
<p><a style="color:#66bb6a" href="{back}">Voltar ao PC Remote</a></p>
<script>setTimeout(()=>location.href={back_js},800)</script></body>"""

async def trust(request):
    """Aberto no celular pelo app do GitHub: aceitar o aviso do navegador libera a conexão segura com este PC."""
    import html as _html
    back = request.query.get("back", "")
    if not origin_allowed(f"{urllib.parse.urlparse(back).scheme}://{urllib.parse.urlparse(back).netloc}"):
        back = CFG.get("pages_url", "/")
    return web.Response(text=TRUST_HTML.format(back=_html.escape(back), back_js=json.dumps(back)),
                        content_type="text/html")

@web.middleware
async def auth(request, handler):
    path = request.path
    if path.startswith(PUBLIC) or (path == "/pair" and is_local(request)):
        return await handler(request)
    tok = request.query.get("t") or request.cookies.get("pcr") or request.headers.get("X-Token")
    if tok != TOKEN:
        if path.startswith(("/api", "/ws", "/mjpeg")):
            return web.json_response({"error": "não autorizado"}, status=401)
        return web.Response(status=401, content_type="text/html", text=UNAUTH_HTML)
    resp = await handler(request)
    if request.query.get("t") == TOKEN and request.cookies.get("pcr") != TOKEN:
        try:
            resp.set_cookie("pcr", TOKEN, max_age=10 * 365 * 86400, samesite="Lax")
        except Exception:
            pass
    return resp

UNAUTH_HTML = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<body style="background:#111;color:#eee;font-family:sans-serif;text-align:center;padding:40px">
<h2>🔒 PC Remote</h2><p>Escaneie o QR code mostrado no PC para conectar.</p></body>"""

async def index(request):
    return web.FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})

async def manifest(request):
    return web.FileResponse(STATIC / "manifest.json", headers={"Content-Type": "application/manifest+json"})

async def sw(request):
    return web.FileResponse(STATIC / "sw.js", headers={"Content-Type": "application/javascript",
                                                       "Cache-Control": "no-cache"})

def run_blocking(fn, *a):
    return asyncio.get_running_loop().run_in_executor(None, fn, *a)

async def handle_msg(d):
    t = d.get("t")
    if t == "move":
        mouse_move(d.get("dx", 0), d.get("dy", 0))
    elif t == "click":
        mouse_click(d.get("b", "left"), d.get("n", 1))
    elif t == "down":
        mouse_button(d.get("b", "left"), True)
    elif t == "up":
        mouse_button(d.get("b", "left"), False)
    elif t == "scroll":
        mouse_scroll(d.get("dy", 0), d.get("dx", 0))
    elif t == "text":
        type_text(d.get("s", ""))
    elif t == "key":
        key_combo(d["k"])
    elif t == "kd":
        key_state(d["k"], True)
    elif t == "ku":
        key_state(d["k"], False)
    elif t == "abs":
        await run_blocking(abs_click, float(d["x"]), float(d["y"]), int(d.get("mon", 1)), d.get("b"))
    elif t == "action":
        msg = await run_blocking(do_action, d["a"])
        return {"t": "done", "id": d.get("id"), "msg": msg}
    elif t == "voice":
        try:
            msg = await run_blocking(voice_command, d.get("s", ""))
            return {"t": "voice", "ok": True, "msg": msg}
        except Exception as e:
            return {"t": "voice", "ok": False, "msg": str(e)}
    elif t == "ping":
        return {"t": "pong", "ts": d.get("ts")}
    return None

CLIENTS = set()           # celulares conectados agora (mostrado na janela)

# ------------------------------------------------------------ celular como microfone do PC
# O áudio do celular chega pelo /mic e é tocado num "cabo de áudio virtual". Os programas do PC
# (Discord, Claude, Meet...) escolhem o lado "microfone" desse cabo.
MIC_CABLES = [  # (saída onde o PC Remote toca, microfone que os programas devem escolher)
    ("CABLE Input", "CABLE Output (VB-Audio Virtual Cable)"),
    ("VoiceMeeter Input", "VoiceMeeter Output"),
    ("VoiceMeeter Aux Input", "VoiceMeeter Aux Output"),
]
MIC_STATE = {"active": 0}

def mic_devices(refresh=False):
    """Cabos virtuais encontrados: [{name, pick, index}] (prefere WASAPI, depois DirectSound, depois MME)."""
    try:
        import sounddevice as sd
        if refresh and not MIC_STATE["active"]:
            sd._terminate(); sd._initialize()
        devs, apis = sd.query_devices(), sd.query_hostapis()
    except Exception as e:
        print("Sem áudio:", repr(e))
        return []
    order = {"Windows WASAPI": 0, "Windows DirectSound": 1, "MME": 2}
    found = {}
    for i, d in enumerate(devs):
        if d["max_output_channels"] <= 0:
            continue
        api = apis[d["hostapi"]]["name"]
        if api not in order:
            continue
        for key, pick in MIC_CABLES:
            if key.lower() in d["name"].lower() and not (key == "VoiceMeeter Input" and "aux" in d["name"].lower()):
                cur = found.get(key)
                if cur is None or order[api] < cur["rank"]:
                    found[key] = {"name": key, "pick": pick, "index": i, "api": api, "rank": order[api],
                                  "rate": int(d["default_samplerate"]), "ch": min(2, d["max_output_channels"])}
                break
    return [found[k] for k, _ in MIC_CABLES if k in found]

async def mic_status(request):
    devs = await run_blocking(mic_devices, True)
    return web.json_response({"devices": [{"name": d["name"], "pick": d["pick"]} for d in devs],
                              "active": MIC_STATE["active"], "install": CABLE_INSTALL})

# Instala o VB-CABLE (cabo de áudio virtual gratuito da VB-Audio) baixando do site oficial.
# O Windows pede confirmação (administrador) na tela do PC.
CABLE_URL = "https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack45.zip"
CABLE_INSTALL = {"state": "idle", "msg": ""}

def install_cable():
    import zipfile, urllib.request
    try:
        CABLE_INSTALL.update(state="download", msg="Baixando o VB-CABLE do site oficial (vb-audio.com)...")
        d = DATA / "vbcable"
        d.mkdir(parents=True, exist_ok=True)
        z = d / "VBCABLE_Driver_Pack45.zip"
        req = urllib.request.Request(CABLE_URL, headers={"User-Agent": "PC-Remote"})
        with urllib.request.urlopen(req, timeout=60) as r:
            z.write_bytes(r.read())
        with zipfile.ZipFile(z) as zf:
            zf.extractall(d)
        exe = d / ("VBCABLE_Setup_x64.exe" if sys.maxsize > 2**32 else "VBCABLE_Setup.exe")
        if not exe.exists():
            raise RuntimeError("instalador não encontrado no pacote")
        CABLE_INSTALL.update(state="confirm", msg="Confirme no PC: clique em Sim no aviso do Windows (e em Instalar, se ele perguntar).")
        SEE_MASK_NOCLOSEPROCESS = 0x40
        class SEI(ctypes.Structure):
            _fields_ = [("cbSize", ctypes.c_ulong), ("fMask", ctypes.c_ulong), ("hwnd", wintypes.HWND),
                        ("lpVerb", wintypes.LPCWSTR), ("lpFile", wintypes.LPCWSTR), ("lpParameters", wintypes.LPCWSTR),
                        ("lpDirectory", wintypes.LPCWSTR), ("nShow", ctypes.c_int), ("hInstApp", wintypes.HINSTANCE),
                        ("lpIDList", ctypes.c_void_p), ("lpClass", wintypes.LPCWSTR), ("hkeyClass", wintypes.HKEY),
                        ("dwHotKey", wintypes.DWORD), ("hIcon", wintypes.HANDLE), ("hProcess", wintypes.HANDLE)]
        sei = SEI(cbSize=ctypes.sizeof(SEI), fMask=SEE_MASK_NOCLOSEPROCESS, lpVerb="runas", lpFile=str(exe),
                  lpParameters="-i -h", lpDirectory=str(d), nShow=1)
        if not ctypes.windll.shell32.ShellExecuteExW(ctypes.byref(sei)):
            raise RuntimeError("instalação cancelada no PC")
        CABLE_INSTALL.update(state="installing", msg="Instalando o microfone virtual...")
        ctypes.windll.kernel32.WaitForSingleObject(sei.hProcess, 180000)
        ctypes.windll.kernel32.CloseHandle(sei.hProcess)
        time.sleep(2)
        if mic_devices(True):
            CABLE_INSTALL.update(state="done", msg="Pronto! Microfone virtual instalado.")
        else:
            CABLE_INSTALL.update(state="reboot", msg="Instalado. Reinicie o PC para o microfone virtual aparecer.")
    except Exception as e:
        CABLE_INSTALL.update(state="error", msg=f"Não deu para instalar: {e}")

async def mic_install(request):
    if CABLE_INSTALL["state"] not in ("download", "confirm", "installing"):
        threading.Thread(target=install_cable, daemon=True).start()
    return web.json_response({"ok": True})

# ------------------------------------------------------------ caixa de texto no PC → abre o teclado do celular
class GUITHREADINFO(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.DWORD), ("flags", wintypes.DWORD), ("hwndActive", wintypes.HWND),
                ("hwndFocus", wintypes.HWND), ("hwndCapture", wintypes.HWND), ("hwndMenuOwner", wintypes.HWND),
                ("hwndMoveSize", wintypes.HWND), ("hwndCaret", wintypes.HWND), ("rcCaret", wintypes.RECT)]

def text_caret():
    """(janela, x, y) do cursor de texto piscando no programa da frente, ou None."""
    fg = user32.GetForegroundWindow()
    if not fg:
        return None
    tid = user32.GetWindowThreadProcessId(fg, None)
    gi = GUITHREADINFO(cbSize=ctypes.sizeof(GUITHREADINFO))
    if not user32.GetGUIThreadInfo(tid, ctypes.byref(gi)) or not gi.hwndCaret:
        return None
    return (int(gi.hwndCaret), gi.rcCaret.left, gi.rcCaret.top)

# Chrome, Edge, Discord e apps modernos não usam o cursor de texto clássico do Windows:
# para eles pergunta à acessibilidade do Windows (UI Automation) se o item com foco é uma caixa de texto.
_UIA = {"obj": None, "mod": None, "failed": False}
UIA_EDIT, UIA_DOCUMENT, UIA_VALUE_PATTERN = 50004, 50030, 10002

def uia_text_focus():
    if _UIA["failed"]:
        return None
    try:
        if _UIA["obj"] is None:
            import comtypes, comtypes.client
            comtypes.CoInitialize()
            mod = comtypes.client.GetModule("UIAutomationCore.dll")
            _UIA["mod"] = mod
            _UIA["obj"] = comtypes.client.CreateObject("{ff48dba4-60ef-4201-aa87-54103eef594e}", interface=mod.IUIAutomation)
        el = _UIA["obj"].GetFocusedElement()
        if el is None or el.CurrentProcessId == os.getpid():
            return None
        ct = el.CurrentControlType
        if ct not in (UIA_EDIT, UIA_DOCUMENT):
            return None
        try:   # caixa só de leitura (página da web, texto de ajuda) não conta
            vp = el.GetCurrentPattern(UIA_VALUE_PATTERN)
            if vp:
                if vp.QueryInterface(_UIA["mod"].IUIAutomationValuePattern).CurrentIsReadOnly:
                    return None
            elif ct == UIA_DOCUMENT:
                return None
        except Exception:
            if ct == UIA_DOCUMENT:
                return None
        r = el.CurrentBoundingRectangle
        return ("uia", r.left, r.top)
    except Exception as e:
        print("UI Automation indisponível:", repr(e))
        _UIA["failed"] = True
        return None

def text_focus():
    return text_caret() or uia_text_focus()

CARET_STATE = {"c": None}
def caret_thread():
    """Thread própria (a UI Automation pode demorar alguns ms e não pode travar o servidor)."""
    while True:
        time.sleep(0.25)
        if not CLIENTS:
            continue
        try:
            CARET_STATE["c"] = text_focus()
        except Exception:
            CARET_STATE["c"] = None

async def caret_watch():
    last = None
    threading.Thread(target=caret_thread, daemon=True).start()
    while True:
        await asyncio.sleep(0.15)
        if not CLIENTS:
            last = None
            continue
        c = CARET_STATE["c"]
        on = c is not None
        key = (on, c[0] if c else None)
        if key != (last or (None, None)):
            if last is not None:
                for ws in list(CLIENTS):
                    try:
                        await ws.send_json({"t": "caret", "on": on})
                    except Exception:
                        pass
            last = key

async def mic_handler(request):
    """WebSocket: 1ª mensagem texto {"rate": 48000, "device": "..."}; depois binário PCM int16 mono."""
    import sounddevice as sd
    import numpy as np
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=1024 * 1024)
    await ws.prepare(request)
    devs = mic_devices()
    if not devs:
        await ws.send_json({"t": "error", "msg": "nocable"})
        await ws.close()
        return ws
    stream = None
    buf = bytearray()
    lock = threading.Lock()
    state = {"started": False}
    try:
        first = await ws.receive(timeout=10)
        cfg = json.loads(first.data) if first.type == WSMsgType.TEXT else {}
        rate = int(cfg.get("rate") or 48000)
        dev = next((d for d in devs if d["name"] == cfg.get("device")), devs[0])
        ch = dev["ch"]
        prebuf, maxbuf = int(rate * 0.04) * 2, int(rate * 0.16) * 2   # 40 ms de folga, no máximo 160 ms de atraso

        def callback(outdata, frames, _time, _status):
            need = frames * 2
            with lock:
                if not state["started"] and len(buf) >= prebuf:
                    state["started"] = True
                if state["started"] and len(buf) >= need:
                    chunk = bytes(buf[:need]); del buf[:need]
                else:
                    if state["started"] and len(buf) < need:
                        state["started"] = False   # acabou o áudio: espera juntar de novo
                    chunk = None
            if chunk is None:
                outdata[:] = b"\x00" * len(outdata)
                return
            mono = np.frombuffer(chunk, dtype=np.int16)
            outdata[:] = (np.repeat(mono, ch) if ch > 1 else mono).tobytes()

        extra = sd.WasapiSettings(auto_convert=True) if dev["api"] == "Windows WASAPI" else None
        try:
            stream = sd.RawOutputStream(samplerate=rate, channels=ch, dtype="int16", device=dev["index"],
                                        latency="low", callback=callback, extra_settings=extra)
        except Exception:   # taxa não aceita: usa a do aparelho e reamostra aqui
            dev_rate = dev["rate"]
            stream = sd.RawOutputStream(samplerate=dev_rate, channels=ch, dtype="int16", device=dev["index"],
                                        latency="low", callback=callback, extra_settings=extra)
            cfg["resample"] = (rate, dev_rate)
        stream.start()
        MIC_STATE["active"] += 1
        await ws.send_json({"t": "ok", "device": dev["name"], "pick": dev["pick"]})
        async for msg in ws:
            if msg.type != WSMsgType.BINARY:
                continue
            data = msg.data
            if "resample" in cfg:
                a, b = cfg["resample"]
                x = np.frombuffer(data, dtype=np.int16).astype(np.float32)
                n = max(1, int(len(x) * b / a))
                data = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.int16).tobytes()
            with lock:
                buf.extend(data)
                if len(buf) > maxbuf:          # rede engasgou: joga fora o atraso acumulado
                    del buf[:len(buf) - prebuf]
    except Exception as e:
        print("Microfone:", repr(e))
        try:
            await ws.send_json({"t": "error", "msg": str(e)})
        except Exception:
            pass
    finally:
        if stream is not None:
            MIC_STATE["active"] = max(0, MIC_STATE["active"] - 1)
            try:
                stream.stop(); stream.close()
            except Exception:
                pass
    return ws
UI_QUEUE = None           # fila de pedidos para a janela ("show", "quit")

async def show_window(request):
    """Outra cópia do PC Remote foi aberta: em vez de abrir de novo, mostra a janela desta."""
    if not is_local(request):
        return web.Response(status=403)
    if UI_QUEUE is not None:
        UI_QUEUE.put("show")
        return web.Response(text="ok")
    return web.Response(status=404, text="sem janela")

async def api_show_window(request):
    """O celular pede para abrir a janela do PC Remote no computador."""
    if UI_QUEUE is not None:
        UI_QUEUE.put("show")
        return web.json_response({"ok": True})
    return web.json_response({"ok": False, "msg": "O PC Remote está sem janela (modo console)"})

async def ws_handler(request):
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=4 * 1024 * 1024)
    await ws.prepare(request)
    CLIENTS.add(ws)
    try:
        await ws.send_json({"t": "hello", "host": socket.gethostname()})
        async for msg in ws:
            if msg.type != WSMsgType.TEXT:
                continue
            try:
                d = json.loads(msg.data)
                r = await handle_msg(d)
                if r:
                    await ws.send_json(r)
            except Exception as e:
                try:
                    await ws.send_json({"t": "error", "msg": str(e)})
                except Exception:
                    pass
    finally:
        CLIENTS.discard(ws)
    return ws

async def mjpeg(request):
    if mss is None:
        return web.Response(status=503, text="Instale mss e pillow")
    q = request.query
    mon = int(q.get("mon", 1)); width = int(q.get("w", 1000)); quality = int(q.get("q", 55))
    fps = max(1, min(30, int(q.get("fps", 12))))
    resp = web.StreamResponse(headers={"Content-Type": "multipart/x-mixed-replace; boundary=frame",
                                       "Cache-Control": "no-cache, no-store", "Pragma": "no-cache"})
    await resp.prepare(request)
    try:
        while True:
            t0 = time.monotonic()
            jpg = await run_blocking(grab_jpeg, mon, width, quality)
            await resp.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " +
                             str(len(jpg)).encode() + b"\r\n\r\n" + jpg + b"\r\n")
            await asyncio.sleep(max(0.0, 1 / fps - (time.monotonic() - t0)))
    except (ConnectionResetError, asyncio.CancelledError, RuntimeError):
        pass
    return resp

async def screen_ws(request):
    """Espelhamento sob demanda: o celular pede a próxima imagem só depois de mostrar a anterior.
    Assim nunca acumula atraso (a imagem é sempre a mais recente) e a velocidade se ajusta ao Wi-Fi."""
    if mss is None:
        return web.Response(status=503, text="Instale mss e pillow")
    ws = web.WebSocketResponse(heartbeat=20)
    await ws.prepare(request)
    opt = {"mon": 1, "w": 1280, "q": 65, "fps": 20}
    key = ("init",)
    try:
        async for msg in ws:
            if msg.type != WSMsgType.TEXT:
                continue
            try:
                d = json.loads(msg.data)
            except Exception:
                continue
            if d.get("opt"):
                for k in ("mon", "w", "q", "fps"):
                    if k in d["opt"]:
                        opt[k] = int(d["opt"][k])
                key = ("init",)
            # manda a próxima imagem que for diferente da anterior (sem mudança, espera um pouquinho e olha de novo)
            t_end = time.monotonic() + 1.0
            while not ws.closed:
                t0 = time.monotonic()
                jpg, key = await run_blocking(grab_jpeg, opt["mon"], opt["w"], opt["q"], key)
                if jpg is not None or time.monotonic() > t_end:
                    if jpg is None:   # 1 s sem mudar: manda mesmo assim, para o celular saber que está vivo
                        jpg, key = await run_blocking(grab_jpeg, opt["mon"], opt["w"], opt["q"], ("x",))
                    await ws.send_bytes(jpg)
                    break
                await asyncio.sleep(max(0.0, 1 / max(1, min(30, opt["fps"])) - (time.monotonic() - t0)))
    except (ConnectionResetError, asyncio.CancelledError, RuntimeError):
        pass
    return ws

async def shot(request):
    q = request.query
    jpg = await run_blocking(grab_jpeg, int(q.get("mon", 1)), int(q.get("w", 1000)), int(q.get("q", 60)))
    return web.Response(body=jpg, content_type="image/jpeg", headers={"Cache-Control": "no-store"})

def jerr(e, status=400):
    return web.json_response({"error": str(e)}, status=status)

# ------------------------------------------------------------ atualização do próprio programa
VERSION = "dev"          # o build do GitHub troca pelo número da versão (ex.: 1.5.0)
REPO = "heitorcab21/pc-remote"
UPDATE = {"state": "idle", "msg": "", "latest": None, "available": False, "url": None}
QUIT = {"fn": None}      # desliga este PC Remote (preenchido em run())

def _vt(v):
    return tuple(int(x) for x in re.findall(r"\d+", v)[:3]) or (0,)

def check_update():
    import urllib.request
    try:
        req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/releases/latest",
                                     headers={"User-Agent": "PC-Remote", "Accept": "application/vnd.github+json"})
        with urllib.request.urlopen(req, timeout=15) as r:
            d = json.loads(r.read().decode("utf-8"))
        tag = d.get("tag_name", "").lstrip("v")
        url = next((a["browser_download_url"] for a in d.get("assets", []) if a["name"].lower() == "pcremote.exe"), None)
        newer = VERSION != "dev" and url is not None and _vt(tag) > _vt(VERSION)
        UPDATE.update(latest=tag, url=url, available=newer,
                      msg=f"Versão nova disponível: {tag}" if newer else f"Você já está na versão mais nova ({VERSION})")
        if UPDATE["state"] in ("idle", "error"):
            UPDATE["state"] = "idle"
    except Exception as e:
        UPDATE.update(msg=f"Não deu para buscar atualização: {e}")
    return UPDATE

def apply_update(show_window=True):
    """Baixa o PCRemote.exe novo, troca pelo atual (o atual pode ser renomeado mesmo rodando) e reabre."""
    import urllib.request
    try:
        if not getattr(sys, "frozen", False):
            raise RuntimeError("só funciona no PCRemote.exe")
        if not UPDATE.get("url"):
            check_update()
        if not UPDATE.get("available"):
            UPDATE.update(state="idle"); return
        UPDATE.update(state="download", msg=f"Baixando a versão {UPDATE['latest']}...")
        exe = Path(sys.executable).resolve()
        new, old = exe.with_name(exe.stem + ".new.exe"), exe.with_name(exe.stem + ".old.exe")
        req = urllib.request.Request(UPDATE["url"], headers={"User-Agent": "PC-Remote"})
        with urllib.request.urlopen(req, timeout=180) as r:
            data = r.read()
        if len(data) < 1_000_000 or data[:2] != b"MZ":
            raise RuntimeError("arquivo baixado inválido")
        new.write_bytes(data)
        try:
            old.unlink()
        except FileNotFoundError:
            pass
        os.replace(exe, old)
        os.replace(new, exe)
        UPDATE.update(state="restart", msg="Reiniciando o PC Remote...")
        args = [str(exe), "--after-update", str(os.getpid())] + ([] if show_window else ["--startup"])
        # ambiente limpo: senão a versão nova reaproveita a pasta temporária da antiga (que é apagada ao fechar)
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("_PYI", "_MEI"))}
        env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
        subprocess.Popen(args, cwd=str(exe.parent), env=env, close_fds=True, creationflags=0x00000008 | 0x00000200)
        time.sleep(0.5)
        if QUIT["fn"]:
            QUIT["fn"]()
        else:
            os._exit(0)
    except Exception as e:
        UPDATE.update(state="error", msg=f"Não deu para atualizar: {e}")

async def api_update(request):
    if request.method == "POST":
        if UPDATE["state"] not in ("download", "restart"):
            threading.Thread(target=apply_update, args=(False,), daemon=True).start()
        return web.json_response({"ok": True})
    await run_blocking(check_update)
    return web.json_response({"version": VERSION, **UPDATE})

async def api_info(request):
    return web.json_response({"host": socket.gethostname(), "monitors": monitors()[1:], "version": VERSION,
                              "mirror": mss is not None, "token": TOKEN,
                              "https_port": CFG["https_port"], "http_port": CFG["http_port"],
                              "pages_url": CFG["pages_url"]})

async def api_action(request):
    d = await request.json()
    try:
        msg = await run_blocking(do_action, d["a"])
        return web.json_response({"ok": True, "msg": msg})
    except Exception as e:
        return jerr(e)

ACTION_PAGE = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>PC Remote</title><body style="background:#121417;color:#e8eaed;font-family:system-ui,sans-serif;
display:flex;align-items:center;justify-content:center;height:90vh;flex-direction:column;text-align:center">
<div style="font-size:64px">{icon}</div><h2>{msg}</h2><p style="opacity:.6">{act}</p>
<a href="/" style="color:#4caf50">Abrir PC Remote</a>
<script>setTimeout(()=>{{try{{window.close()}}catch(e){{}}}},1500)</script></body>"""

async def action_url(request):
    """/a/<ação> -> executa e mostra confirmação (usado por tags NFC e atalhos)."""
    a = urllib.parse.unquote(request.match_info["act"])
    import html
    try:
        msg = await run_blocking(do_action, a) or "Feito!"
        page = ACTION_PAGE.format(icon="✅", msg=html.escape(msg), act=html.escape(a))
    except Exception as e:
        page = ACTION_PAGE.format(icon="⚠️", msg=html.escape(str(e)), act=html.escape(a))
    return web.Response(text=page, content_type="text/html")

async def api_custom_get(request):
    return web.json_response(read_json(CUSTOM_FILE, []))

async def api_custom_put(request):
    data = await request.json()
    if not isinstance(data, list):
        return jerr("esperado uma lista")
    write_json(CUSTOM_FILE, data)
    return web.json_response({"ok": True})

async def api_quick_get(request):
    return web.json_response(read_json(QUICK_FILE, None))

async def api_quick_put(request):
    write_json(QUICK_FILE, await request.json())
    return web.json_response({"ok": True})

def _procs():
    out = []
    for p in psutil.process_iter(["pid", "name", "memory_info", "username"]):
        try:
            mem = p.info["memory_info"].rss if p.info["memory_info"] else 0
            out.append({"pid": p.info["pid"], "name": p.info["name"], "mem": mem})
        except Exception:
            pass
    # agrupa por nome
    groups = {}
    for p in out:
        g = groups.setdefault(p["name"], {"name": p["name"], "pids": [], "mem": 0})
        g["pids"].append(p["pid"]); g["mem"] += p["mem"]
    return sorted(groups.values(), key=lambda g: -g["mem"])

async def api_procs(request):
    if not psutil:
        return jerr("instale psutil", 503)
    return web.json_response(await run_blocking(_procs))

async def api_kill(request):
    d = await request.json()
    killed = 0
    for pid in d.get("pids", []):
        try:
            psutil.Process(int(pid)).terminate(); killed += 1
        except Exception:
            pass
    return web.json_response({"ok": True, "killed": killed})

async def api_windows(request):
    return web.json_response(await run_blocking(list_windows))

async def api_window(request):
    d = await request.json()
    await run_blocking(window_op, d["hwnd"], d["op"])
    return web.json_response({"ok": True})

async def api_files(request):
    try:
        return web.json_response(await run_blocking(list_dir, request.query.get("path", "")))
    except Exception as e:
        return jerr(e)

async def api_open(request):
    d = await request.json()
    try:
        await run_blocking(os.startfile, d["path"])
        return web.json_response({"ok": True})
    except Exception as e:
        return jerr(e)

async def api_download(request):
    p = Path(request.query.get("path", ""))
    if not p.is_file():
        return jerr("arquivo não encontrado", 404)
    return web.FileResponse(p, headers={"Content-Disposition":
                                        f"attachment; filename*=UTF-8''{urllib.parse.quote(p.name)}"})

async def api_upload(request):
    reader = await request.multipart()
    dest = Path.home() / "Downloads"
    dest.mkdir(exist_ok=True)
    saved = []
    async for part in reader:
        if not part.filename:
            continue
        name = Path(part.filename).name
        target = dest / name
        i = 1
        while target.exists():
            target = dest / f"{Path(name).stem} ({i}){Path(name).suffix}"; i += 1
        with open(target, "wb") as f:
            while chunk := await part.read_chunk(1 << 16):
                f.write(chunk)
        saved.append(str(target))
    return web.json_response({"ok": True, "saved": saved})

async def api_clip_get(request):
    return web.json_response({"text": await run_blocking(clip_get)})

async def api_clip_set(request):
    d = await request.json()
    await run_blocking(clip_set, d.get("text", ""))
    return web.json_response({"ok": True})

def pairing_links(ip):
    """(link do app instalável no GitHub, link direto http). O código vai no '#', que não sai do celular."""
    app_url = f"{CFG['pages_url']}#s=" + urllib.parse.quote(f"https://{ip}:{CFG['https_port']}", safe="") + f"&t={TOKEN}"
    return app_url, f"http://{ip}:{CFG['http_port']}/?t={TOKEN}"

def pair_urls():
    ips = lan_ips()
    ip = ips[0][1] if ips else "127.0.0.1"
    return ip, ips

async def pair(request):
    import qrcode
    import qrcode.image.svg
    ip, ips = pair_urls()
    app_url, http_url = pairing_links(ip)
    def svg(url):
        img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=12)
        return img.to_string(encoding="unicode")
    others = "".join(f"<li>{n}: <code>{a}</code></li>" for n, a in ips)
    html = f"""<!doctype html><meta charset=utf-8><title>PC Remote - Conectar celular</title>
<style>body{{background:#121417;color:#e8eaed;font-family:system-ui,sans-serif;text-align:center;padding:24px}}
.row{{display:flex;gap:40px;justify-content:center;flex-wrap:wrap}}.card{{background:#1e2227;border-radius:16px;padding:20px;max-width:380px}}
.qr{{background:#fff;padding:12px;border-radius:12px;display:inline-block}}.qr svg{{width:260px;height:260px}}
code{{background:#000;padding:2px 6px;border-radius:4px;word-break:break-all}}h1{{color:#4caf50}}small{{opacity:.7}}</style>
<h1>📱 PC Remote</h1><p>Celular e PC precisam estar na <b>mesma rede Wi-Fi</b>. Escaneie com a câmera do celular:</p>
<div class=row>
<div class=card><h3>📲 App instalável (recomendado)</h3><div class=qr>{svg(app_url)}</div>
<p><small>Abre o PC Remote no celular já conectado a este PC. Toque em <b>Instalar</b> para ficar na tela inicial.
Na primeira vez, toque em <b>Autorizar este PC</b> e no aviso do navegador escolha <b>Avançado → Continuar</b>
(o certificado é do seu próprio PC). Se o Chrome pedir acesso à rede local, toque em <b>Permitir</b>.</small></p></div>
<div class=card><h3>🌐 Direto no navegador</h3><div class=qr>{svg(http_url)}</div><p><code>{http_url}</code></p>
<small>Alternativa sem instalar nada. Funciona tudo, exceto o microfone do navegador e gravar tags NFC.</small></div></div>
<p><small>Endereços deste PC: <ul style="list-style:none;padding:0">{others}</ul>
Se o celular não conectar, verifique se o Firewall do Windows liberou o Python em redes privadas.</small></p>"""
    return web.Response(text=html, content_type="text/html")

def build_app():
    app = web.Application(middlewares=[cors, auth], client_max_size=2 * 1024 ** 3)
    r = app.router
    r.add_get("/", index)
    r.add_get("/trust", trust)
    r.add_get("/show-window", show_window)
    r.add_post("/api/show-window", api_show_window)
    r.add_get("/manifest.json", manifest)
    r.add_get("/sw.js", sw)
    r.add_get("/pair", pair)
    r.add_get("/ws", ws_handler)
    r.add_get("/mic", mic_handler)
    r.add_get("/api/mic", mic_status)
    r.add_get("/api/update", api_update)
    r.add_post("/api/update", api_update)
    r.add_post("/api/mic/install", mic_install)
    r.add_get("/mjpeg", mjpeg)
    r.add_get("/screen", screen_ws)
    r.add_get("/shot", shot)
    r.add_get("/a/{act:.+}", action_url)
    r.add_get("/api/info", api_info)
    r.add_post("/api/action", api_action)
    r.add_get("/api/custom", api_custom_get)
    r.add_put("/api/custom", api_custom_put)
    r.add_get("/api/quick", api_quick_get)
    r.add_put("/api/quick", api_quick_put)
    r.add_get("/api/procs", api_procs)
    r.add_post("/api/kill", api_kill)
    r.add_get("/api/windows", api_windows)
    r.add_post("/api/window", api_window)
    r.add_get("/api/files", api_files)
    r.add_post("/api/open", api_open)
    r.add_get("/api/download", api_download)
    r.add_post("/api/upload", api_upload)
    r.add_get("/api/clipboard", api_clip_get)
    r.add_post("/api/clipboard", api_clip_set)
    r.add_static("/static/", STATIC, append_version=False)
    return app

PAIR_URL = lambda: f"http://localhost:{CFG['http_port']}/pair"
RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
# liga/desliga do Gerenciador de Tarefas (Aplicativos de inicialização): vale mais que a chave Run
APPROVED_KEY = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"

def save_config():
    CONFIG_FILE.write_text(json.dumps(CFG, indent=2), "utf-8")

def autostart_command():
    if getattr(sys, "frozen", False):
        return f'"{Path(sys.executable).resolve()}" --startup'
    pyw = Path(sys.executable).with_name("pythonw.exe")
    return f'"{pyw if pyw.exists() else sys.executable}" "{Path(__file__).resolve()}" --startup'

def autostart_on():
    """Situação real: registrado para iniciar E não desativado no Gerenciador de Tarefas."""
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY) as k:
            winreg.QueryValueEx(k, "PCRemote")
    except OSError:
        return False
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, APPROVED_KEY) as k:
            v = winreg.QueryValueEx(k, "PCRemote")[0]
        return not (v and v[0] & 1)          # 1º byte ímpar = desativado pelo Windows
    except OSError:
        return True                          # sem registro ali = permitido

def set_autostart(on, unblock=False):
    """Liga/desliga 'Iniciar com o Windows' (chave Run do usuário, não precisa de administrador).
    unblock: a pessoa pediu para ligar, então também reativa no Gerenciador de Tarefas."""
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
            if on:
                winreg.SetValueEx(k, "PCRemote", 0, winreg.REG_SZ, autostart_command())
            else:
                try:
                    winreg.DeleteValue(k, "PCRemote")
                except FileNotFoundError:
                    pass
        if on and unblock and not autostart_on():
            with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, APPROVED_KEY, 0, winreg.KEY_SET_VALUE) as k:
                winreg.SetValueEx(k, "PCRemote", 0, winreg.REG_BINARY, bytes([2]) + bytes(11))
        CFG["autostart"] = bool(on)
        save_config()
    except OSError as e:
        print("Não foi possível alterar o início automático:", e)

def already_running():
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", CFG["http_port"])) == 0

async def main(stop, started, open_browser=True):
    app = build_app()
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", CFG["http_port"]).start()
    https_ok = False
    certs = ensure_cert()
    if certs:
        ctx = ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)
        ctx.load_cert_chain(str(certs[0]), str(certs[1]))
        await web.TCPSite(runner, "0.0.0.0", CFG["https_port"], ssl_context=ctx).start()
        https_ok = True
    ip, ips = pair_urls()
    url = f"http://{ip}:{CFG['http_port']}/?t={TOKEN}"
    print("=" * 60)
    print(f"  PC Remote rodando! ({datetime.datetime.now():%d/%m/%Y %H:%M})")
    print(f"  No celular abra:  {url}")
    if https_ok:
        print(f"  Seguro (voz/NFC): https://{ip}:{CFG['https_port']}/?t={TOKEN}")
    print(f"  QR code para o celular: {PAIR_URL()}")
    print("=" * 60)
    started.set()
    if open_browser:
        webbrowser.open(PAIR_URL())
    watcher = asyncio.ensure_future(caret_watch())
    await stop.wait()
    watcher.cancel()
    await runner.cleanup()

def run_window(on_quit, startup):
    """Janela do PC Remote (QR codes, status, iniciar com o Windows) + ícone perto do relógio.
    Fechar a janela só esconde: o PC Remote continua rodando. Retorna False se não der para abrir janela."""
    global UI_QUEUE
    try:
        import queue
        import tkinter as tk
        from PIL import ImageTk
        import qrcode
    except Exception as e:
        print("Sem janela:", repr(e))
        return False
    try:
        import pystray
    except Exception:
        pystray = None
    UI_QUEUE = queue.Queue()
    BG, FG, MUTED, GREEN, CARD, BTN = "#121417", "#e8eaed", "#9aa3ad", "#66bb6a", "#1e2227", "#2b3138"
    F = "Segoe UI"
    root = tk.Tk()
    root.title("PC Remote")
    root.configure(bg=BG)
    root.resizable(False, False)
    try:
        root.iconbitmap(default=str(STATIC / "icon.ico"))
    except Exception:
        pass
    ip, _ = pair_urls()
    app_url, http_url = pairing_links(ip)
    try:
        dpi = max(1.0, root.winfo_fpixels("1i") / 96)  # telas com zoom (125%, 150%...)
    except Exception:
        dpi = 1.0

    def qr_photo(data, size=int(200 * dpi)):
        q = qrcode.QRCode(border=2, box_size=10)
        q.add_data(data)
        q.make(fit=True)
        img = q.make_image(fill_color="black", back_color="white")
        img = img.get_image() if hasattr(img, "get_image") else getattr(img, "_img", img)
        return ImageTk.PhotoImage(img.convert("RGB").resize((size, size), Image.NEAREST))

    tk.Label(root, text="✔  PC Remote está rodando", fg=GREEN, bg=BG, font=(F, 17, "bold")).pack(pady=(18, 2))
    status = tk.Label(root, text="", fg=MUTED, bg=BG, font=(F, 11))
    status.pack()
    cards = tk.Frame(root, bg=BG)
    cards.pack(padx=18, pady=14)
    photos = []
    for col, (title, url, note) in enumerate([
        ("App instalável (recomendado)", app_url,
         "Escaneie com a câmera do celular ou pelo botão Escanear dentro do app. "
         "Na 1ª vez toque em Autorizar este PC > Avançado > Continuar."),
        ("Direto no navegador", http_url,
         "Alternativa sem instalar nada. Funciona tudo, menos o microfone do navegador e gravar NFC."),
    ]):
        card = tk.Frame(cards, bg=CARD, padx=14, pady=12)
        card.grid(row=0, column=col, padx=8, sticky="n")
        tk.Label(card, text=title, fg=FG, bg=CARD, font=(F, 12, "bold")).pack()
        ph = qr_photo(url)
        photos.append(ph)
        tk.Label(card, image=ph, bg=CARD).pack(pady=8)
        tk.Label(card, text=note, fg=MUTED, bg=CARD, font=(F, 9), wraplength=int(250 * dpi), justify="center").pack()
    upd_row = tk.Frame(root, bg=BG)
    upd_row.pack(side="bottom", pady=(0, 12))
    upd_lbl = tk.Label(upd_row, text=f"Versão {VERSION}", fg=MUTED, bg=BG, font=(F, 10))
    upd_lbl.pack(side="left", padx=6)
    def upd_click():
        if UPDATE.get("available"):
            threading.Thread(target=apply_update, args=(True,), daemon=True).start()
        else:
            UPDATE["msg"] = "Buscando atualização..."
            threading.Thread(target=check_update, daemon=True).start()
    upd_btn = tk.Button(upd_row, text="🔄 Buscar atualização", command=upd_click, fg=FG, bg=BTN, activebackground=BTN,
                        activeforeground=FG, relief="flat", font=(F, 10), padx=10, pady=3, cursor="hand2")
    upd_btn.pack(side="left", padx=6)
    tk.Label(root, text=f"Endereço deste PC: {ip}   •   o celular precisa estar no mesmo Wi-Fi",
             fg=MUTED, bg=BG, font=(F, 10)).pack()

    auto = tk.BooleanVar(value=autostart_on())
    def toggle_autostart(on):
        set_autostart(on, unblock=True)
        sync_autostart()
    def sync_autostart():   # a caixinha e o menu do ícone mostram a situação real
        auto.set(autostart_on())
        if icon is not None:
            icon.update_menu()
    tk.Checkbutton(root, text="Iniciar com o Windows", variable=auto, command=lambda: toggle_autostart(auto.get()),
                   fg=FG, bg=BG, selectcolor=CARD, activebackground=BG, activeforeground=FG,
                   font=(F, 11)).pack(pady=(12, 4))
    btns = tk.Frame(root, bg=BG)
    btns.pack(pady=(4, 18))

    icon = None
    notified = [False]
    notified_upd = [False]
    threading.Timer(8, check_update).start()      # confere sozinho uma vez ao abrir

    def show():
        root.deiconify()
        root.lift()
        root.attributes("-topmost", True)
        root.after(300, lambda: root.attributes("-topmost", False))
        root.focus_force()

    def hide():
        if icon is None:  # sem ícone na bandeja não teria como voltar: minimiza
            root.iconify()
            return
        root.withdraw()
        if not notified[0]:
            notified[0] = True
            try:
                icon.notify("Continua rodando. Clique no ícone do PC Remote perto do relógio para abrir de novo.", "PC Remote")
            except Exception:
                pass

    def quit_all():
        if icon is not None:
            try:
                icon.stop()
            except Exception:
                pass
        on_quit()
        root.destroy()

    def mkbtn(text, cmd, color=BTN):
        return tk.Button(btns, text=text, command=cmd, fg=FG, bg=color, activebackground=color, activeforeground=FG,
                         relief="flat", font=(F, 11), padx=16, pady=7, cursor="hand2")
    mkbtn("Esconder (continua rodando)", hide).pack(side="left", padx=6)
    cable_btn = None
    if not mic_devices():
        def do_install():
            if CABLE_INSTALL["state"] not in ("download", "confirm", "installing"):
                threading.Thread(target=install_cable, daemon=True).start()
        cable_btn = mkbtn("🎤 Instalar microfone virtual", do_install, "#1e6fd9")
        cable_btn.pack(side="left", padx=6)
    mkbtn("Sair", quit_all, "#8e2424").pack(side="left", padx=6)
    root.protocol("WM_DELETE_WINDOW", hide)

    if pystray is not None:
        try:
            menu = pystray.Menu(
                pystray.MenuItem("Abrir PC Remote", lambda: UI_QUEUE.put("show"), default=True),
                pystray.MenuItem("Iniciar com o Windows", lambda: UI_QUEUE.put("autostart"),
                                 checked=lambda item: autostart_on()),
                pystray.MenuItem("Abrir pasta de dados", lambda: os.startfile(DATA)),
                pystray.Menu.SEPARATOR,
                pystray.MenuItem("Sair (desligar o PC Remote)", lambda: UI_QUEUE.put("quit")),
            )
            icon = pystray.Icon("PCRemote", Image.open(STATIC / "icon-192.png"), "PC Remote - rodando", menu)
            icon.run_detached()
        except Exception as e:
            print("Sem ícone na bandeja:", repr(e))
            icon = None

    def tick():
        if auto.get() != autostart_on():     # mudou no Gerenciador de Tarefas com a janela aberta
            sync_autostart()
        n = len(CLIENTS)
        if n:
            mic = "  •  🎤 microfone do celular ligado" if MIC_STATE["active"] else ""
            status.config(text=f"Celular conectado ({n}){mic}", fg=GREEN)
        else:
            status.config(text="Nenhum celular conectado ainda: escaneie um QR code abaixo", fg=MUTED)
        if UPDATE.get("msg"):
            upd_lbl.config(text=f"Versão {VERSION}  •  {UPDATE['msg']}", fg=GREEN if UPDATE.get("available") else MUTED)
        busy = UPDATE.get("state") in ("download", "restart")
        upd_btn.config(text=(f"⬇ Atualizar para {UPDATE['latest']}" if UPDATE.get("available") else "🔄 Buscar atualização"),
                       bg="#1e6fd9" if UPDATE.get("available") else BTN, state="disabled" if busy else "normal")
        if UPDATE.get("available") and not notified_upd[0] and icon is not None:
            notified_upd[0] = True
            try:
                icon.notify(f"Versão nova do PC Remote ({UPDATE['latest']}). Abra a janela e clique em Atualizar.", "PC Remote")
            except Exception:
                pass
        if cable_btn is not None and CABLE_INSTALL["state"] != "idle":
            cable_btn.config(text=CABLE_INSTALL["msg"][:60], state="disabled" if CABLE_INSTALL["state"] in ("download", "confirm", "installing") else "normal")
        try:
            while True:
                m = UI_QUEUE.get_nowait()
                if m == "show":
                    show()
                elif m == "autostart":
                    toggle_autostart(not autostart_on())
                elif m == "quit":
                    quit_all()
                    return
        except queue.Empty:
            pass
        root.after(400, tick)

    if startup:  # iniciou com o Windows: fica só no ícone perto do relógio
        root.withdraw()
    tick()
    root.mainloop()
    return True

def keep_alive_in_background():
    """Windows 11 pode "economizar energia" de programas escondidos/minimizados (EcoQoS), deixando-os lentos.
    Aqui o PC Remote pede para nunca ser desacelerado e impede o PC de dormir enquanto um celular está conectado."""
    try:
        class PPTS(ctypes.Structure):
            _fields_ = [("Version", ctypes.c_ulong), ("ControlMask", ctypes.c_ulong), ("StateMask", ctypes.c_ulong)]
        st = PPTS(1, 0x1 | 0x4, 0)   # velocidade de execução + resolução do timer: nunca economizar
        k32 = ctypes.windll.kernel32
        k32.SetProcessInformation(k32.GetCurrentProcess(), 4, ctypes.byref(st), ctypes.sizeof(st))
        k32.SetPriorityClass(k32.GetCurrentProcess(), 0x8000)   # prioridade acima do normal
    except Exception as e:
        print("Sem ajuste de energia:", repr(e))
    def awake():
        while True:
            try:
                if CLIENTS:
                    ctypes.windll.kernel32.SetThreadExecutionState(0x00000001)   # ES_SYSTEM_REQUIRED: não dormir agora
            except Exception:
                pass
            time.sleep(30)
    threading.Thread(target=awake, daemon=True).start()

def run():
    startup = "--startup" in sys.argv
    if "--after-update" in sys.argv:          # versão nova aberta pelo atualizador
        for _ in range(60):
            if not already_running():
                break
            time.sleep(0.5)
        def clean_old():
            exe = Path(sys.executable).resolve()
            for _ in range(30):
                try:
                    exe.with_name(exe.stem + ".old.exe").unlink(missing_ok=True); return
                except Exception:
                    time.sleep(1)
        threading.Thread(target=clean_old, daemon=True).start()
    if already_running():  # já está aberto: mostra a janela dele
        if not startup:
            try:
                import urllib.request
                urllib.request.urlopen(f"http://127.0.0.1:{CFG['http_port']}/show-window", timeout=2).read()
            except Exception:  # versão antiga sem janela
                webbrowser.open(PAIR_URL())
        return
    # .exe: liga o início automático na primeira vez e atualiza o caminho se o arquivo mudou de lugar
    CFG.setdefault("autostart", bool(getattr(sys, "frozen", False)))
    if CFG["autostart"]:
        set_autostart(True)
    keep_alive_in_background()
    loop = asyncio.new_event_loop()
    stop, started = asyncio.Event(), threading.Event()
    console = "--console" in sys.argv
    def serve():
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(main(stop, started, open_browser=False))
        except Exception as e:
            print("Erro no servidor:", repr(e))
            started.set()
    t = threading.Thread(target=serve, daemon=True)
    t.start()
    started.wait(20)
    QUIT["fn"] = lambda: (UI_QUEUE.put("quit") if UI_QUEUE is not None else loop.call_soon_threadsafe(stop.set))
    if console or not run_window(lambda: loop.call_soon_threadsafe(stop.set), startup):
        if not console and not startup:
            webbrowser.open(PAIR_URL())
        print("  Pressione Ctrl+C para desligar o servidor.")
        try:
            while t.is_alive():
                t.join(0.5)
        except KeyboardInterrupt:
            loop.call_soon_threadsafe(stop.set)
    t.join(5)

if __name__ == "__main__":
    if sys.stdout is None:  # .exe sem janela: registra em PCRemote-dados/log.txt
        sys.stdout = sys.stderr = open(DATA / "log.txt", "a", encoding="utf-8", buffering=1)
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    run()
