import time
from threading import Lock

_store = {}
_lock = Lock()

def get(key: str):
    with _lock:
        entry = _store.get(key)
        if entry is None:
            return None
        value, expires_at = entry
        if expires_at and time.time() > expires_at:
            del _store[key]
            return None
        return value
    
def delete(key: str):
    with _lock:
        _store.pop(key, None)

def set(key: str, value, ttl_seconds: int = None):
    with _lock:
        expires_at = (time.time() + ttl_seconds) if ttl_seconds else None
        _store[key] = (value, expires_at)