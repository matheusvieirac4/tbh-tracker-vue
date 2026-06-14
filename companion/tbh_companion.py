"""
tbh-companion — stage tracker para o TBH Tracker Vue.
Lê dados ao vivo do TaskBarHero.exe via IL2CPP + ReadProcessMemory.
Faz upload para Firebase RTDB em users/{uid}/stage a cada 2s.

Uso: python tbh_companion.py --uid <firebase_uid> [--hz 0.5]
"""

import ctypes
import ctypes.wintypes as wt
import json
import os
import struct
import sys
import time
import argparse
import threading
from collections import deque
try:
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    from cryptography.hazmat.primitives.hashes import SHA1
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    from cryptography.hazmat.backends import default_backend
    _CRYPTO_OK = True
except ImportError:
    _CRYPTO_OK = False

# ── Win32 constants ──────────────────────────────────────────────────────────
PROCESS_QUERY_INFORMATION = 0x0400
PROCESS_VM_READ           = 0x0010
TH32CS_SNAPPROCESS        = 0x00000002
TH32CS_SNAPMODULE         = 0x00000008
MAX_PATH                  = 260

PROCESS_NAME = "TaskBarHero.exe"
MODULE_NAME  = "GameAssembly.dll"

# ── IL2CPP Class offsets (validados via offsets.pyc do tbh-reader) ──────────
CLASS_NAME        = 0x10   # char* name
CLASS_ELEMENT     = 0x40   # self-ref para tipos normais
CLASS_CAST        = 0x48   # self-ref para tipos normais
CLASS_PARENT      = 0x58   # Il2CppClass* parent
CLASS_STATIC_FLDS = 0xB8   # void* static_fields

SINGLETON_INSTANCE = 0x00  # bbwf instância em static_fields + 0

# List<T> / Array layout
LIST_ITEMS = 0x10
LIST_SIZE  = 0x18
ARRAY_DATA = 0x20

# ── Offsets extraídos de offsets.pyc (tbh-reader v0.33.1) ───────────────────
# MonsterSpawnManager
MSM_MONSTER_LIST      = 0x28  # List<Monster> vivos
MSM_DEAD_MONSTER_LIST = 0x30  # List<Monster> mortos — para mobs_killed
MSM_SUMMONED_LIST     = 0x38  # List<Monster> invocados

# Unit / Monster
UNIT_HEALTH_CONTROLLER = 0xB0  # ptr → UnitHealthController
HC_HP_CURRENT          = 0x40  # float hp atual
HC_HP_MAX              = 0x4C  # float hp máximo
MONSTER_STAGE_KEY      = 0x3CC # int stageKey (972)

# StageManager
SM_HERO_LIST = 0x30  # List<HeroRuntime> heróis em campo

# HeroRuntime
HR_INFO       = 0x30  # ptr → HeroInfoData
HR_LEVEL_FAKE = 0xD8  # ObscuredInt: nível fake (plaintext em +0)
HR_EXP_FAKE   = 0x118 # ObscuredInt: xp fake (plaintext em +0)
ACTK_FAKE     = 12    # offset dentro do ObscuredInt pro fakeValue

# HeroInfoData
HID_HERO_KEY  = 0x30  # int heroKey

# LogManager
LM_LOG_BY_TYPE = 0x28  # Dict<ELogType, List<ILog>>

# Log entry offsets (base obj has 64 bytes of IL2CPP overhead)
SCL_ACT        = 0x40  # int — act (StageClearLog)
SCL_STAGE      = 0x44  # int — stage no
SCL_CLEAR_TIME = 0x48  # float — tempo oficial de clear (segundos)
SCL_IS_BOSS    = 0x4C  # int — boss stage?

SFL_ACT        = 0x40  # int (StageFailedLog)
SFL_STAGE      = 0x44  # int

# ELogType enum values
ELOGTYPE_STAGECLEAR  = 1
ELOGTYPE_GETBOX      = 3
ELOGTYPE_STAGEFAILED = 7

# GetBoxLog
GBL_BOX_KEY      = 0x40  # int boxKey
GBL_MONSTER_TYPE = 0x50  # int: 0=mob, 1=boss, 2=actboss

# EMonsterLogType
BOX_MOB     = 0
BOX_BOSS    = 1
BOX_ACTBOSS = 2

# AggregateManager
AM_AGGREGATES = 0x20  # Dict<EAggregateType, Dict> externo

# Dict8B (stride 24: hash@0, next@4, key@8, value@16)
DICT_ENTRIES  = 0x18  # ptr → backing array
DICT_COUNT    = 0x20  # número de entradas (incluindo tombstones)
DICT8B_STRIDE = 24
DICT8B_KEY    = 8
DICT8B_VALUE  = 16

# EAggregateType enum
EAGGR_GOLDEARN = 2

# TypeInfoTable
TYPEINFO_TABLE_ENTRY_SIZE = 8

def _resource_path(rel: str) -> str:
    """Resolve caminho tanto em dev quanto dentro do bundle PyInstaller."""
    base = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, rel)

CALIB_SEED_PATH = _resource_path("calib_seed.json")

SAVE_PATH = os.path.expandvars(
    r"%USERPROFILE%\AppData\LocalLow\TesseractStudio\TaskbarHero\SaveFile_Live.es3"
)
ES3_PASSWORD  = b'emuMqG3bLYJ938ZDCfieWJ'
HERO_CLS_NAME = {101:'Knight', 201:'Ranger', 301:'Sorcerer',
                 401:'Priest', 501:'Abalist', 601:'Slayer'}


def _read_save_heroes() -> list[str]:
    """Lê arrangedHeroKey do save ES3 e retorna lista de class names."""
    if not _CRYPTO_OK or not os.path.exists(SAVE_PATH):
        return []
    try:
        with open(SAVE_PATH, 'rb') as f:
            data = f.read()
        iv         = data[:16]
        ciphertext = data[16:]
        # Pad ciphertext to AES block size (PKCS7 já vem do jogo)
        kdf = PBKDF2HMAC(algorithm=SHA1(), length=16, salt=iv,
                         iterations=100, backend=default_backend())
        key = kdf.derive(ES3_PASSWORD)
        cipher = Cipher(algorithms.AES(key), modes.CBC(iv),
                        backend=default_backend())
        dec = cipher.decryptor()
        plain = dec.update(ciphertext) + dec.finalize()
        # Remove PKCS7 padding
        pad = plain[-1]
        plain = plain[:-pad]
        raw = json.loads(plain.decode('utf-8'))
        psd_raw = raw.get('PlayerSaveData', {}).get('value', '{}')
        psd = json.loads(psd_raw) if isinstance(psd_raw, str) else psd_raw
        cs  = psd.get('commonSaveData', {})
        keys = [k for k in (cs.get('arrangedHeroKey') or []) if k]
        return [HERO_CLS_NAME.get(k, str(k)) for k in keys]
    except Exception as e:
        print(f"[heroes] erro lendo save: {e}")
        return []

DIFFICULTY = {0: "Normal", 1: "Nightmare", 2: "Hell", 3: "Torment"}

# ── Win32 structs ────────────────────────────────────────────────────────────
class PROCESSENTRY32(ctypes.Structure):
    _fields_ = [
        ("dwSize",              wt.DWORD),
        ("cntUsage",            wt.DWORD),
        ("th32ProcessID",       wt.DWORD),
        ("th32DefaultHeapID",   ctypes.POINTER(ctypes.c_ulong)),
        ("th32ModuleID",        wt.DWORD),
        ("cntThreads",          wt.DWORD),
        ("th32ParentProcessID", wt.DWORD),
        ("pcPriClassBase",      wt.LONG),
        ("dwFlags",             wt.DWORD),
        ("szExeFile",           ctypes.c_char * MAX_PATH),
    ]

class MODULEENTRY32(ctypes.Structure):
    _fields_ = [
        ("dwSize",       wt.DWORD),
        ("th32ModuleID", wt.DWORD),
        ("th32ProcessID",wt.DWORD),
        ("GlblcntUsage", wt.DWORD),
        ("ProccntUsage", wt.DWORD),
        ("modBaseAddr",  ctypes.POINTER(wt.BYTE)),
        ("modBaseSize",  wt.DWORD),
        ("hModule",      wt.HMODULE),
        ("szModule",     ctypes.c_char * 256),
        ("szExePath",    ctypes.c_char * MAX_PATH),
    ]

_k32 = None
def k32():
    global _k32
    if _k32 is None:
        _k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    return _k32

# ── Process helpers ──────────────────────────────────────────────────────────
def find_pid(name: str) -> int | None:
    snap = k32().CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
    if snap == wt.HANDLE(-1).value:
        return None
    entry = PROCESSENTRY32()
    entry.dwSize = ctypes.sizeof(entry)
    try:
        if not k32().Process32First(snap, ctypes.byref(entry)):
            return None
        while True:
            if entry.szExeFile.decode("utf-8", "replace").lower() == name.lower():
                return entry.th32ProcessID
            if not k32().Process32Next(snap, ctypes.byref(entry)):
                return None
    finally:
        k32().CloseHandle(snap)

def open_process(pid: int):
    return k32().OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, False, pid)

def module_base(pid: int, mod_name: str) -> int | None:
    snap = k32().CreateToolhelp32Snapshot(TH32CS_SNAPMODULE, pid)
    if snap == wt.HANDLE(-1).value:
        time.sleep(0.05)
        snap = k32().CreateToolhelp32Snapshot(TH32CS_SNAPMODULE, pid)
        if snap == wt.HANDLE(-1).value:
            return None
    entry = MODULEENTRY32()
    entry.dwSize = ctypes.sizeof(entry)
    try:
        if not k32().Module32First(snap, ctypes.byref(entry)):
            return None
        while True:
            if entry.szModule.decode("utf-8", "replace").lower() == mod_name.lower():
                return ctypes.cast(entry.modBaseAddr, ctypes.c_void_p).value
            if not k32().Module32Next(snap, ctypes.byref(entry)):
                return None
    finally:
        k32().CloseHandle(snap)

# ── Memory reader ────────────────────────────────────────────────────────────
class Reader:
    def __init__(self, handle):
        self._h = handle

    def read(self, addr: int, size: int) -> bytes | None:
        if not addr:
            return None
        buf  = ctypes.create_string_buffer(size)
        read = ctypes.c_size_t(0)
        ok   = k32().ReadProcessMemory(self._h, ctypes.c_void_p(addr), buf, size, ctypes.byref(read))
        if not ok or read.value != size:
            return None
        return buf.raw

    def rptr(self, addr: int) -> int | None:
        b = self.read(addr, 8)
        if b is None:
            return None
        v = struct.unpack_from("<Q", b)[0]
        return v if v else None

    def ri32(self, addr: int) -> int | None:
        b = self.read(addr, 4)
        return struct.unpack_from("<i", b)[0] if b else None

    def ru32(self, addr: int) -> int | None:
        b = self.read(addr, 4)
        return struct.unpack_from("<I", b)[0] if b else None

    def ri64(self, addr: int) -> int | None:
        b = self.read(addr, 8)
        return struct.unpack_from("<q", b)[0] if b else None

    def rf32(self, addr: int) -> float | None:
        b = self.read(addr, 4)
        if b is None:
            return None
        v = struct.unpack_from("<f", b)[0]
        return v if v == v else None  # NaN check

    def read_cstr(self, addr: int) -> str | None:
        b = self.read(addr, 64)
        if not b:
            return None
        end = b.find(b'\x00')
        raw = b[:end] if end >= 0 else b
        s   = raw.decode("ascii", "replace")
        if not all(32 <= ord(c) < 127 for c in s):
            return None
        return s

# ── IL2CPP helpers ────────────────────────────────────────────────────────────
def load_calib_seed() -> dict:
    path = CALIB_SEED_PATH
    if not os.path.exists(path):
        alt = os.path.expanduser(r"~\AppData\Local\Programs\tbh-meter\resources\reader\calib_seed.json")
        if os.path.exists(alt):
            path = alt
        else:
            return {}
    with open(path, encoding="utf-8") as f:
        return json.load(f)

def detect_game_version(handle) -> str | None:
    buf  = ctypes.create_string_buffer(MAX_PATH * 2)
    size = wt.DWORD(MAX_PATH * 2)
    if k32().QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size)):
        exe_path = buf.raw[:size.value * 2].decode("utf-16-le", "replace").rstrip("\x00")
        ver_path = os.path.join(os.path.dirname(exe_path), "Version.txt")
        try:
            with open(ver_path, encoding="utf-8-sig") as f:
                return f.read(40).strip()
        except Exception:
            pass
    return None

def find_calib_entry(seed: dict, version: str | None) -> dict | None:
    calib = seed.get("calib", {})
    if not calib:
        return None
    if version:
        for key, entry in calib.items():
            if key.startswith(version):
                return entry
    return list(calib.values())[-1]

def typeinfo_table_base(mem: Reader, ga_base: int, anchor_rva: int) -> int | None:
    return mem.rptr(ga_base + anchor_rva)

def class_by_index(mem: Reader, table_base: int, idx: int) -> int | None:
    return mem.rptr(table_base + idx * TYPEINFO_TABLE_ENTRY_SIZE)

def class_name_ok(mem: Reader, klass: int, expected: str) -> bool:
    name_ptr = mem.rptr(klass + CLASS_NAME)
    if not name_ptr:
        return False
    return mem.read_cstr(name_ptr) == expected

def singleton_instance(mem: Reader, klass: int) -> int | None:
    parent      = mem.rptr(klass + CLASS_PARENT)
    if not parent:
        return None
    static_flds = mem.rptr(parent + CLASS_STATIC_FLDS)
    if not static_flds:
        return None
    return mem.rptr(static_flds + SINGLETON_INSTANCE)

def iter_dict8b(mem: Reader, dict_ptr: int):
    """Itera pares (key: int32, value: int64/ptr) de um Dict8B."""
    entries_arr = mem.rptr(dict_ptr + DICT_ENTRIES)
    count       = mem.ri32(dict_ptr + DICT_COUNT)
    if not entries_arr or not count or count <= 0 or count > 100_000:
        return
    base = entries_arr + ARRAY_DATA
    for i in range(count):
        entry     = base + i * DICT8B_STRIDE
        hash_code = mem.ri32(entry)
        if hash_code is None or hash_code < 0:  # tombstone
            continue
        key = mem.ri32(entry + DICT8B_KEY)
        val = mem.ri64(entry + DICT8B_VALUE)
        if key is not None and val is not None:
            yield key, val

# ── DPS tracker (HP-delta rolling window) ────────────────────────────────────
class DpsTracker:
    """Calcula DPS pela queda de HP dos monstros entre ticks."""
    WINDOW = 5.0  # segundos

    def __init__(self):
        self._last_hp:    dict[int, float] = {}  # addr -> hp
        self._window:     deque             = deque()  # (ts, damage)
        self.total_damage: float            = 0.0

    def reset(self):
        self._last_hp.clear()
        self._window.clear()
        self.total_damage = 0.0

    def update(self, monsters: list[tuple[int, float]], ts: float) -> float:
        """monsters = [(addr, hp_cur), ...]. Retorna DPS atual."""
        current = {}
        damage  = 0.0

        for addr, hp in monsters:
            if hp is None or hp <= 0:
                continue
            current[addr] = hp
            prev = self._last_hp.get(addr)
            if prev is not None and hp < prev:
                damage += prev - hp

        # Monstros que desapareceram (mortos): conta HP restante como dano
        for addr, prev_hp in self._last_hp.items():
            if addr not in current and prev_hp > 0:
                damage += prev_hp

        self._last_hp = current

        if damage > 0:
            self._window.append((ts, damage))
            self.total_damage += damage

        # Remove entradas antigas da janela
        cutoff = ts - self.WINDOW
        while self._window and self._window[0][0] < cutoff:
            self._window.popleft()

        if not self._window:
            return 0.0
        window_damage = sum(d for _, d in self._window)
        elapsed = ts - self._window[0][0]
        return window_damage / max(elapsed, 0.5)

# ── Stage reader ──────────────────────────────────────────────────────────────
class StageReader:
    def __init__(self):
        self._pid       = None
        self._handle    = None
        self._mem: Reader | None = None
        self._ga_base   = None
        self._seed      = load_calib_seed()
        self._calib     = None
        self._table     = None
        self._singletons:   dict[str, int] = {}
        self._dps           = DpsTracker()
        self._gold_start:   int | None = None
        self._last_key:     int | None = None
        self._dead_baseline: int       = 0
        self._log_clear_sz: int        = 0
        self._log_fail_sz:  int        = 0
        self._log_box_sz:   int        = 0
        self._stage_boxes:  list[int]  = []  # EMonsterLogType dos baús deste stage

    def _attach(self) -> bool:
        pid = find_pid(PROCESS_NAME)
        if not pid:
            return False
        handle = open_process(pid)
        if not handle:
            return False
        ga_base = module_base(pid, MODULE_NAME)
        if not ga_base:
            k32().CloseHandle(handle)
            return False

        self._pid        = pid
        self._handle     = handle
        self._mem        = Reader(handle)
        self._ga_base    = ga_base
        self._singletons = {}
        self._calib      = None
        self._table      = None

        ver   = detect_game_version(handle)
        entry = find_calib_entry(self._seed, ver)
        if entry:
            self._calib = entry
            self._table = typeinfo_table_base(self._mem, ga_base, entry["anchor_rva"])
            print(f"[companion] anexado pid={pid} ver={ver} calib=OK")
        else:
            print(f"[companion] anexado pid={pid} ver={ver} calib=MISS")

        # Captura baselines dos logs AGORA, pra não falso-positivo em clears
        # que já existem em memória de antes de anexarmos.
        self.capture_log_baselines()
        if self._log_clear_sz >= 0:
            print(f"[companion] LogManager OK — clears={self._log_clear_sz} fails={self._log_fail_sz}")
        else:
            print("[companion] LogManager não encontrado — usando detecção por key/mobs")
        return True

    def _detach(self):
        if self._handle:
            k32().CloseHandle(self._handle)
        self._pid = self._handle = self._mem = self._ga_base = None
        self._singletons = {}
        self._dps.reset()
        self._gold_start = None
        # _last_key preservado: o loop principal usa para fechar o histórico

    def _singleton(self, name: str) -> int | None:
        if not self._calib or not self._table:
            return None
        cached = self._singletons.get(name)
        if cached:
            return cached
        idx = self._calib["indices"].get(name)
        if idx is None:
            return None
        klass = class_by_index(self._mem, self._table, idx)
        if not klass or not class_name_ok(self._mem, klass, name):
            return None
        inst = singleton_instance(self._mem, klass)
        if inst:
            self._singletons[name] = inst
        return inst

    # ── Monster list helpers ──────────────────────────────────────────────────
    def _read_monster_list(self, list_ptr: int) -> list[int]:
        """Retorna lista de ponteiros de monstros de um List<Monster>."""
        if not list_ptr:
            return []
        arr   = self._mem.rptr(list_ptr + LIST_ITEMS)
        count = self._mem.ri32(list_ptr + LIST_SIZE)
        if not arr or not count or count <= 0 or count > 5000:
            return []
        units = []
        for i in range(min(count, 2000)):
            u = self._mem.rptr(arr + ARRAY_DATA + i * 8)
            if u:
                units.append(u)
        return units

    # ── Stage key ─────────────────────────────────────────────────────────────
    def _stage_key(self) -> int | None:
        msm = self._singleton("MonsterSpawnManager")
        if not msm:
            return None
        list_ptr = self._mem.rptr(msm + MSM_MONSTER_LIST)
        if not list_ptr:
            self._singletons.pop("MonsterSpawnManager", None)
            return None
        arr   = self._mem.rptr(list_ptr + LIST_ITEMS)
        count = self._mem.ri32(list_ptr + LIST_SIZE)
        if not arr or not count or count <= 0 or count > 2000:
            return None
        keys = []
        for i in range(min(10, count)):
            u = self._mem.rptr(arr + ARRAY_DATA + i * 8)
            if not u:
                continue
            k = self._mem.ri32(u + MONSTER_STAGE_KEY)
            if k and 0 < k < 10_000_000:
                keys.append(k)
        if not keys:
            return None
        return max(set(keys), key=keys.count)

    # ── Mobs count ────────────────────────────────────────────────────────────
    def _list_size(self, msm: int, off: int) -> int:
        lp = self._mem.rptr(msm + off)
        if not lp:
            return 0
        return max(0, self._mem.ri32(lp + LIST_SIZE) or 0)

    def _mobs_counts(self) -> tuple[int, int]:
        """Retorna (alive, killed_neste_stage) do MonsterSpawnManager."""
        msm = self._singleton("MonsterSpawnManager")
        if not msm:
            return 0, 0
        alive    = self._list_size(msm, MSM_MONSTER_LIST)
        dead_raw = self._list_size(msm, MSM_DEAD_MONSTER_LIST)
        return alive, max(0, dead_raw - self._dead_baseline)

    def _raw_dead_count(self) -> int:
        msm = self._singleton("MonsterSpawnManager")
        if not msm:
            return 0
        return self._list_size(msm, MSM_DEAD_MONSTER_LIST)

    # ── DPS via HP delta ──────────────────────────────────────────────────────
    def _read_dps(self) -> float:
        msm = self._singleton("MonsterSpawnManager")
        if not msm:
            return 0.0
        list_ptr = self._mem.rptr(msm + MSM_MONSTER_LIST)
        if not list_ptr:
            return 0.0
        units    = self._read_monster_list(list_ptr)
        monsters = []
        for u in units:
            hc = self._mem.rptr(u + UNIT_HEALTH_CONTROLLER)
            if not hc:
                continue
            hp = self._mem.rf32(hc + HC_HP_CURRENT)
            if hp is not None:
                monsters.append((u, hp))
        return self._dps.update(monsters, time.time())

    # ── Gold (AggregateManager) ───────────────────────────────────────────────
    def _read_combat_gold(self) -> int | None:
        if not self._calib or not self._table:
            return None
        idx_ut = self._calib.get("idx_ut")
        if idx_ut is None:
            return None
        klass = class_by_index(self._mem, self._table, idx_ut)
        if not klass:
            return None
        inst = singleton_instance(self._mem, klass)
        if not inst:
            return None
        outer_dict = self._mem.rptr(inst + AM_AGGREGATES)
        if not outer_dict:
            return None
        # Procura GoldEarn (key=2) no dict externo
        for k, v in iter_dict8b(self._mem, outer_dict):
            if k != EAGGR_GOLDEARN:
                continue
            inner_dict = v  # value é ponteiro pro dict interno
            if not inner_dict:
                break
            # Procura SubKey1 (key=1) no dict interno
            for sk, sv in iter_dict8b(self._mem, inner_dict):
                if sk == 1:
                    return sv
            break
        return None


    # ── Log events (StageClearLog / StageFailedLog) ───────────────────────────
    def _log_list_size(self, elog_type: int) -> int:
        """Retorna o tamanho da List<ILog> do tipo dado no LogManager."""
        lm = self._singleton("LogManager")
        if not lm:
            return -1  # -1 = LogManager não disponível
        dict_ptr = self._mem.rptr(lm + LM_LOG_BY_TYPE)
        if not dict_ptr:
            return -1
        for k, v in iter_dict8b(self._mem, dict_ptr):
            if k == elog_type and v:
                count = self._mem.ri32(v + LIST_SIZE)
                return count if count is not None and count >= 0 else 0
        return 0

    def check_events(self) -> str | None:
        """Detecta StageClearLog/StageFailedLog. Retorna 'success', 'fail' ou None."""
        clear_sz = self._log_list_size(ELOGTYPE_STAGECLEAR)
        if clear_sz > 0 and clear_sz > self._log_clear_sz:
            return 'success'

        fail_sz = self._log_list_size(ELOGTYPE_STAGEFAILED)
        if fail_sz > 0 and fail_sz > self._log_fail_sz:
            return 'fail'

        return None

    def capture_log_baselines(self):
        """Captura os tamanhos atuais dos logs como novo baseline."""
        for elog_type, attr in [
            (ELOGTYPE_STAGECLEAR,  '_log_clear_sz'),
            (ELOGTYPE_STAGEFAILED, '_log_fail_sz'),
            (ELOGTYPE_GETBOX,      '_log_box_sz'),
        ]:
            sz = self._log_list_size(elog_type)
            if sz >= 0:
                setattr(self, attr, sz)

    def _read_box_entries(self, from_idx: int) -> list[int]:
        """Lê GetBoxLog a partir de from_idx. Não altera estado."""
        lm = self._singleton("LogManager")
        if not lm:
            return []
        dict_ptr = self._mem.rptr(lm + LM_LOG_BY_TYPE)
        if not dict_ptr:
            return []
        for k, v in iter_dict8b(self._mem, dict_ptr):
            if k != ELOGTYPE_GETBOX or not v:
                continue
            count = self._mem.ri32(v + LIST_SIZE)
            if count is None or count <= from_idx:
                return []
            arr = self._mem.rptr(v + LIST_ITEMS)
            if not arr:
                return []
            result = []
            for i in range(from_idx, min(count, from_idx + 50)):
                ep = self._mem.rptr(arr + ARRAY_DATA + i * 8)
                if ep:
                    mt = self._mem.ri32(ep + GBL_MONSTER_TYPE)
                    if mt is not None and BOX_MOB <= mt <= BOX_ACTBOSS:
                        result.append(mt)
            return result
        return []

    def collect_boxes(self):
        """Coleta novos GetBoxLog para o stage atual (acumula em _stage_boxes)."""
        new = self._read_box_entries(self._log_box_sz)
        if new:
            self._stage_boxes.extend(new)
            sz = self._log_list_size(ELOGTYPE_GETBOX)
            if sz >= 0:
                self._log_box_sz = sz

    # ── Main tick ─────────────────────────────────────────────────────────────
    def tick(self) -> dict | None:
        if not self._handle:
            if not self._attach():
                return None

        # Verifica se o processo ainda existe (não confundir com lista de mobs vazia)
        if not find_pid(PROCESS_NAME):
            self._detach()
            return None

        stage_key = self._stage_key()
        if stage_key is None:
            # Entre ondas: lista temporariamente vazia — usa o último key conhecido
            stage_key = self._last_key
            if stage_key is None:
                return None  # ainda não entrou em combate
        else:
            self._last_key = stage_key

        now  = int(time.time() * 1000)
        ts   = time.time()

        # Mobs
        alive, dead = self._mobs_counts()

        # DPS
        dps       = self._read_dps()
        total_dmg = self._dps.total_damage

        # Gold
        gold_now   = self._read_combat_gold()
        gold_delta = None
        if gold_now is not None:
            if self._gold_start is None:
                self._gold_start = gold_now
            gold_delta = max(0, gold_now - self._gold_start)

        result = {
            "stageKey":   stage_key,
            "ts":         now,
            "mobsAlive":  alive,
            "mobsKilled": dead,
            "dps":        round(dps),
            "totalDmg":   round(total_dmg),
        }

        if gold_delta is not None:
            result["goldTotal"] = gold_delta

        # Enriquece com stage_info do calib
        if self._calib:
            info = self._calib.get("stage_info", {}).get(str(stage_key))
            if info and len(info) >= 4:
                act, stage_no, total_mobs, diff_idx = info
                diff_name = DIFFICULTY.get(diff_idx, str(diff_idx))
                result.update({
                    "act":        act,
                    "stageNo":    stage_no,
                    "difficulty": diff_idx,
                    "diffName":   diff_name,
                    "totalMobs":  total_mobs,
                    "label":      f"{diff_name} {act}-{stage_no}",
                })

        return result

    def reset_stage(self, dead_baseline: int = 0):
        self._dps.reset()
        self._gold_start    = None
        self._dead_baseline = dead_baseline
        self.capture_log_baselines()

    def mark_stage_complete(self):
        """Limpa _last_key após fechar via log event, forçando re-detecção limpa."""
        self._last_key = None


# ── Firebase (REST API — sem service account) ─────────────────────────────────
import urllib.request as _urlreq

class FirebaseClient:
    def __init__(self, uid: str, db_url: str, api_key: str = ''):
        self._uid     = uid
        self._db_url  = db_url.rstrip('/')
        self._token   = ''
        self._token_exp = 0
        if api_key:
            self._api_key = api_key
            self._signin()
        else:
            self._api_key = ''

    def _signin(self):
        """Login anônimo para obter token de acesso."""
        try:
            url  = f"https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={self._api_key}"
            body = json.dumps({"returnSecureToken": True}).encode()
            req  = _urlreq.Request(url, data=body, headers={"Content-Type": "application/json"})
            with _urlreq.urlopen(req, timeout=10) as r:
                resp = json.loads(r.read())
            self._token     = resp.get("idToken", "")
            expires_in      = int(resp.get("expiresIn", 3600))
            self._token_exp = time.time() + expires_in - 60
            print("[firebase] autenticado")
        except Exception as e:
            print(f"[firebase] signin erro: {e}")

    def _ensure_token(self):
        if self._api_key and time.time() > self._token_exp:
            self._signin()

    def _put(self, path: str, data: dict):
        self._ensure_token()
        url  = f"{self._db_url}/{path}.json"
        if self._token:
            url += f"?auth={self._token}"
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        req  = _urlreq.Request(url, data=body, method="PUT",
                               headers={"Content-Type": "application/json"})
        with _urlreq.urlopen(req, timeout=10) as r:
            r.read()

    def set_current(self, data: dict):
        try:
            self._put(f"users/{self._uid}/stage", data)
        except Exception as e:
            print(f"[firebase] set_current error: {e}")

    def push_history(self, record: dict):
        try:
            self._put(f"users/{self._uid}/stage_history/{record['startTs']}", record)
        except Exception as e:
            print(f"[firebase] push_history error: {e}")

    def set_box_drop(self, stage_label: str, dropped_at: int):
        try:
            self._put(f"users/{self._uid}/last_box_drop",
                      {"stageLabel": stage_label, "droppedAt": dropped_at})
        except Exception as e:
            print(f"[firebase] set_box_drop error: {e}")


class ConsoleClient:
    def set_current(self, data: dict):
        print("[stage]", json.dumps(data, ensure_ascii=False))

    def push_history(self, record: dict):
        print("[history]", json.dumps(record, ensure_ascii=False))

    def set_box_drop(self, stage_label: str, dropped_at: int):
        print(f"[box_drop] {stage_label} @ {dropped_at}")


# ── Main loop ─────────────────────────────────────────────────────────────────
def run_loop(client, hz: float = 0.5, stop_event: threading.Event | None = None):
    interval = 1.0 / hz
    reader   = StageReader()
    last_key = None
    start_ts = None
    # Pending close: após detectar outcome, aguardamos 1 tick extra para capturar
    # o GetBoxLog do boss (aparece ~0.6s depois do StageClearLog)
    pending: dict | None = None   # {'key', 'start_ts', 'end_ts', 'outcome', 'box_baseline'}

    print(f"[companion] iniciando. tick={interval:.1f}s. Aguardando {PROCESS_NAME}...")

    while not (stop_event and stop_event.is_set()):
        try:
            data = reader.tick()

            if data is None:
                if pending is not None:
                    boxes  = reader._read_box_entries(pending['box_baseline'])
                    heroes = _read_save_heroes()
                    _close_stage(client, reader, pending['key'], pending['start_ts'],
                                 pending['end_ts'], outcome=pending['outcome'],
                                 boxes=boxes, heroes=heroes)
                    pending = None
                elif last_key is not None:
                    heroes = _read_save_heroes()
                    _close_stage(client, reader, last_key, start_ts,
                                 int(time.time() * 1000), outcome='abandoned', heroes=heroes)
                    print("[companion] jogo encerrado")
                    last_key = None
                    start_ts = None
            else:
                key = data["stageKey"]
                now = data["ts"]

                # Resolve pending close antes de processar o tick actual
                if pending is not None:
                    boxes  = reader._read_box_entries(pending['box_baseline'])
                    heroes = _read_save_heroes()
                    _close_stage(client, reader, pending['key'], pending['start_ts'],
                                 pending['end_ts'], outcome=pending['outcome'],
                                 boxes=boxes, heroes=heroes)
                    reader.mark_stage_complete()
                    dead_now = reader._raw_dead_count()
                    reader.reset_stage(dead_baseline=dead_now)
                    last_key = None
                    start_ts = None
                    pending  = None

                outcome = reader.check_events()  # 'success'/'fail'/None

                if outcome:
                    box_baseline = reader._log_box_sz
                    if last_key is not None:
                        pending = {
                            'key':          last_key,
                            'start_ts':     start_ts,
                            'end_ts':       now,
                            'outcome':      outcome,
                            'box_baseline': box_baseline,
                        }
                        print(f"[companion] stage {outcome}: {data.get('label', key)} — aguardando baú…")
                    else:
                        reader.mark_stage_complete()
                        dead_now = reader._raw_dead_count()
                        reader.reset_stage(dead_baseline=dead_now)

                elif pending is None:
                    # Fallback: troca de stageKey (log events não detectados)
                    stage_reset = (key != last_key)
                    if stage_reset:
                        if last_key is not None:
                            heroes = _read_save_heroes()
                            _close_stage(client, reader, last_key, start_ts, now,
                                         outcome='abandoned', heroes=heroes)
                        dead_now = reader._raw_dead_count()
                        reader.reset_stage(dead_baseline=dead_now)
                        last_key = key
                        start_ts = now
                        print(f"[companion] stage={data.get('label', key)}")

                if start_ts is not None and pending is None:
                    elapsed_s = max(1, (now - start_ts) / 1000)
                    payload   = {**data, "startTs": start_ts}
                    if "goldTotal" in data:
                        payload["goldPerSec"] = round(data["goldTotal"] / elapsed_s)
                    client.set_current(payload)

            time.sleep(interval)

        except KeyboardInterrupt:
            print("\n[companion] encerrado.")
            heroes = _read_save_heroes()
            if pending is not None:
                boxes = reader._read_box_entries(pending['box_baseline'])
                _close_stage(client, reader, pending['key'], pending['start_ts'],
                             pending['end_ts'], outcome=pending['outcome'],
                             boxes=boxes, heroes=heroes)
            elif last_key is not None:
                _close_stage(client, reader, last_key, start_ts,
                             int(time.time() * 1000), outcome='abandoned', heroes=heroes)
            break
        except Exception as e:
            print(f"[companion] erro: {e}")
            time.sleep(interval)


_BOX_LABEL = {BOX_MOB: 'mob', BOX_BOSS: 'boss', BOX_ACTBOSS: 'actboss'}


def _close_stage(client, reader: "StageReader", stage_key, start_ts, end_ts,
                 outcome: str = 'unknown', boxes: list[int] | None = None,
                 heroes: list[int] | None = None):
    print(f"[close] chamado: key={stage_key} outcome={outcome} boxes={boxes} heroes={heroes}")
    if not start_ts:
        print("[close] SKIP: start_ts vazio")
        return
    duration  = max(0, end_ts - start_ts)
    if duration < 5_000:
        print(f"[close] SKIP: duration={duration}ms muito curto")
        return
    total_dmg = round(reader._dps.total_damage)
    calib     = reader._calib or {}
    info      = calib.get("stage_info", {}).get(str(stage_key))

    boxes = boxes or []
    box_types = [_BOX_LABEL.get(b, str(b)) for b in boxes]

    record = {
        "stageKey": stage_key,
        "startTs":  start_ts,
        "endTs":    end_ts,
        "duration": duration,
        "totalDmg": total_dmg,
        "outcome":  outcome,
        "boxes":    box_types,
        "heroes":   heroes or [],
    }
    if info and len(info) >= 4:
        act, stage_no, total_mobs, diff_idx = info
        record.update({
            "act":       act,
            "stageNo":   stage_no,
            "difficulty": diff_idx,
            "diffName":  DIFFICULTY.get(diff_idx, str(diff_idx)),
            "totalMobs": total_mobs,
            "label":     f"{DIFFICULTY.get(diff_idx, '?')} {act}-{stage_no}",
        })
    label = record.get('label')
    print(f"[close] salvando: {label or stage_key} dur={duration//1000}s dmg={total_dmg}")
    try:
        client.push_history(record)
        print("[close] push_history OK")
    except Exception as e:
        print(f"[close] push_history ERRO: {e}")

    # Se houve boss box e temos label do stage, notifica Farm tracker
    if label and any(b in ('boss', 'actboss') for b in box_types):
        try:
            client.set_box_drop(label, end_ts)
            print(f"[close] box_drop enviado: {label}")
        except Exception as e:
            print(f"[close] box_drop ERRO: {e}")


SA_PATH = os.path.join(os.path.dirname(__file__), "service-account.json")

_CFG_START = b'\x00TBHCFGSTART\x00'
_CFG_END   = b'\x00TBHCFGEND\x00'


def _read_appended_config() -> dict:
    """Lê config JSON anexada no final do próprio exe (fora do payload comprimido)."""
    try:
        exe = sys.executable if getattr(sys, 'frozen', False) else None
        if not exe:
            return {}
        with open(exe, 'rb') as f:
            data = f.read()
        start = data.rfind(_CFG_START)
        if start == -1:
            return {}
        end = data.find(_CFG_END, start)
        if end == -1:
            return {}
        payload = data[start + len(_CFG_START):end]
        return json.loads(payload.decode('utf-8'))
    except Exception:
        return {}


def _make_tray_icon():
    """Cria ícone 64x64 programaticamente com Pillow."""
    from PIL import Image, ImageDraw
    img  = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([4, 4, 60, 60], fill="#3b82f6")
    draw.text((18, 18), "TBH", fill="white")
    return img


def main():
    ap = argparse.ArgumentParser(description="TBH Tracker")
    ap.add_argument("--hz",      type=float, default=0.5)
    ap.add_argument("--console", action="store_true")
    args = ap.parse_args()

    cfg     = _read_appended_config()
    uid     = cfg.get('uid', '')
    db_url  = cfg.get('db_url', '')
    api_key = cfg.get('api_key', '')

    if args.console or not uid:
        client = ConsoleClient()
        run_loop(client, args.hz)
        return

    client   = FirebaseClient(uid, db_url, api_key)
    stop_evt = threading.Event()

    def _loop():
        run_loop(client, args.hz, stop_event=stop_evt)

    thread = threading.Thread(target=_loop, daemon=True)
    thread.start()

    try:
        import pystray
        icon_img = _make_tray_icon()

        def on_quit(icon, item):
            stop_evt.set()
            icon.stop()

        menu = pystray.Menu(
            pystray.MenuItem("TBH Tracker", None, enabled=False),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("Encerrar", on_quit),
        )
        tray = pystray.Icon("TBHTracker", icon_img, "TBH Tracker", menu)
        tray.run()
    except ImportError:
        # sem pystray: roda só o loop no principal
        thread.join()


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        import traceback
        log_path = os.path.join(os.path.expanduser("~"), "TBHTracker_error.log")
        with open(log_path, "w") as f:
            f.write(traceback.format_exc())
        raise
