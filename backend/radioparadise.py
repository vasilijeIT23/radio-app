import json
import os
import time
import requests
import cache

DATA_DIR = os.getenv("DATA_DIR", ".")

RP_API        = "https://api.radioparadise.com/api/get_block"
CHANNELS_FILE = os.path.join(DATA_DIR, "rp_channels.json")


def load_channels() -> list[dict]:
    try:
        with open(CHANNELS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError) as e:
        print(f"[rp] Could not load {CHANNELS_FILE}: {e}")
        return []


def get_channel(chan) -> dict | None:
    return next((c for c in load_channels() if str(c["chan"]) == str(chan)), None)


def station_id(chan) -> str:
    """Storage key for recent_tracks/<id>.json"""
    return f"RP_{chan}"


def _img(image_base: str | None, path: str | None) -> str | None:
    if not path:
        return None
    base = image_base or "//img.radioparadise.com/"
    if base.startswith("//"):
        base = "https:" + base
    return base + path


def _fetch_block(chan) -> dict:
    resp = requests.get(
        RP_API,
        params={"chan": chan, "bitrate": 4, "info": "true"},
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def _songs_from_block(block: dict) -> list[dict]:
    """
    RP returns songs as an object keyed "0","1","2"... each with an ABSOLUTE
    sched_time_millis and a duration in ms — so starts_at/ends_at come out
    exact, no recognition or duration backfill needed.
    """
    raw        = block.get("song") or {}
    image_base = block.get("image_base")

    songs = []
    for key in sorted(raw.keys(), key=lambda k: int(k)):
        s        = raw[key]
        start_ms = int(s.get("sched_time_millis") or 0)
        dur_ms   = int(s.get("duration") or 0)
        if not start_ms or not dur_ms:
            continue
        songs.append({
            "title":     (s.get("title") or "").strip(),
            "artist":    (s.get("artist") or "").strip(),
            "album":     (s.get("album") or "").strip(),
            "year":      s.get("year"),
            "image":     _img(image_base, s.get("cover_medium") or s.get("cover")),
            "starts_at": start_ms / 1000,
            "ends_at":   (start_ms + dur_ms) / 1000,
            "source":    "radioparadise",
        })
    return songs


def _get_cached_songs(chan) -> list[dict]:
    """
    A block covers ~25 minutes of programming, so one API call serves many
    minutes of 'what's playing now' lookups — cache until the block runs out.
    """
    key    = f"rp:block:{chan}"
    cached = cache.get(key)
    if cached is not None:
        return cached

    block = _fetch_block(chan)
    songs = _songs_from_block(block)
    ttl   = max(int(songs[-1]["ends_at"] - time.time()), 10) if songs else 60
    print(f"[rp] chan={chan}: fetched block, {len(songs)} songs, ttl={ttl}s")
    cache.set(key, songs, ttl_seconds=ttl)
    return songs


def get_live_track(chan) -> dict | None:
    songs = _get_cached_songs(chan)
    now   = time.time()

    current = next((s for s in songs if s["starts_at"] <= now < s["ends_at"]), None)
    if current:
        return current

    # No song covers "now" — the cached block is stale. Refetch, but only
    # trust the result if it actually covers the present; otherwise the API
    # handed us an old block and we'd rather show nothing than show a song
    # from half an hour ago as if it were live.
    cache.delete(f"rp:block:{chan}")
    songs = _get_cached_songs(chan)
    current = next((s for s in songs if s["starts_at"] <= now < s["ends_at"]), None)

    if current is None and songs:
        newest = songs[-1]["ends_at"]
        print(f"[rp] chan={chan}: block ends {now - newest:.0f}s in the past — no live song")

    return current

def get_block_songs(chan) -> list[dict]:
    """All songs in the current block — useful for previews/debugging."""
    return _get_cached_songs(chan)