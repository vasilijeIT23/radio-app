import re
import threading
import requests
from concurrent.futures import ThreadPoolExecutor
import cache

API = "https://api.somafm.com"

CHANNELS_TTL = 6 * 3600   # the channel list and its streams rarely change
LISTING_TTL  = 60         # what each channel is playing, for the station row
SONGS_TTL    = 10         # one channel's songs, so many listeners share a call

# Channels whose genres are only these carry no music: the San Francisco
# police scanner and spoken-word readings
_NOT_MUSIC = {"news", "spoken", "live"}
# Not offered as a genre to filter by: only SF 10-33 has it, for its scanner audio
_NOT_GENRES = {"news"}


def station_id(cid: str) -> str:
    """Storage key for recent_tracks/<id>.json"""
    return f"SOMA_{cid}"


def _listing() -> list[dict]:
    """SomaFM's own channel list, as it is now."""
    cached = cache.get("soma:listing")
    if cached is not None:
        return cached
    resp = requests.get(f"{API}/channels.json", timeout=10)
    resp.raise_for_status()
    channels = resp.json().get("channels") or []
    cache.set("soma:listing", channels, ttl_seconds=LISTING_TTL)
    return channels


def _genres(channel: dict) -> list[str]:
    return [g for g in (channel.get("genre") or "").split("|") if g and g not in _NOT_GENRES]


def _is_music(channel: dict) -> bool:
    genres = set((channel.get("genre") or "").split("|"))
    return not genres <= _NOT_MUSIC


def _stream_url(channel: dict) -> str | None:
    """The first server in the channel's MP3 playlist file (.pls)."""
    pls = next((p["url"] for p in channel.get("playlists") or [] if p.get("format") == "mp3"), None)
    if not pls:
        return None
    try:
        resp = requests.get(pls, timeout=10)
        resp.raise_for_status()
    except requests.RequestException as e:
        print(f"[soma] No playlist for {channel.get('id')}: {e}")
        return None
    match = re.search(r"^File1=(\S+)", resp.text, re.MULTILINE)
    return match.group(1) if match else None


_refresh_lock = threading.Lock()


def load_channels() -> list[dict]:
    """The music channels, by name, each with a stream the apps can play."""
    fresh = cache.get("soma:channels")
    if fresh is not None:
        return fresh
    # Building the list reads every channel's playlist and takes seconds:
    # answer with the list we had and build the new one behind the scenes
    last = cache.get("soma:channels:last")
    if last is not None:
        threading.Thread(target=refresh_channels, daemon=True).start()
        return last
    return _build_channels()


def refresh_channels():
    """Build the channel list now, e.g. when the server starts."""
    try:
        _build_channels()
    except Exception as e:
        print(f"[soma] Channel list failed: {e}")


def _build_channels() -> list[dict]:
    with _refresh_lock:   # one build at a time; the others get its result
        fresh = cache.get("soma:channels")
        if fresh is not None:
            return fresh
        return _fetch_channels()


def _fetch_channels() -> list[dict]:
    raw = [c for c in _listing() if _is_music(c)]
    with ThreadPoolExecutor(max_workers=8) as pool:
        streams = list(pool.map(_stream_url, raw))

    channels = [
        {
            "id":          c["id"],
            "title":       c.get("title") or c["id"],
            "description": c.get("description"),
            "genre":       c.get("genre"),
            "genres":      _genres(c),
            "image":       c.get("xlimage") or c.get("largeimage") or c.get("image"),
            "stream_url":  url,
        }
        for c, url in zip(raw, streams) if url
    ]
    channels.sort(key=lambda c: c["title"].casefold())
    # A playlist that failed is tried again soon, not in six hours
    complete = len(channels) == len(raw)
    cache.set("soma:channels", channels, ttl_seconds=CHANNELS_TTL if complete else 300)
    cache.set("soma:channels:last", channels, ttl_seconds=None)
    return channels


def get_channel(cid: str) -> dict | None:
    return next((c for c in load_channels() if c["id"] == cid), None)


def _songs(cid: str) -> list[dict]:
    """The channel's songs, newest (the one on air) first."""
    key = f"soma:songs:{cid}"
    cached = cache.get(key)
    if cached is not None:
        return cached
    resp = requests.get(f"{API}/songs/{cid}.json", timeout=10)
    resp.raise_for_status()
    songs = resp.json().get("songs") or []
    cache.set(key, songs, ttl_seconds=SONGS_TTL)
    return songs


def _track(song: dict, ends_at: float | None) -> dict | None:
    title = (song.get("title") or "").strip()
    try:
        starts_at = float(song.get("date"))
    except (TypeError, ValueError):
        return None
    if not title:
        return None
    return {
        "title":     title,
        "artist":    (song.get("artist") or "").strip(),
        "album":     (song.get("album") or "").strip(),
        "image":     song.get("albumArt") or None,
        "starts_at": starts_at,
        # SomaFM gives when a song started, not its length: the song on air
        # gets its end from Spotify, older ones end when the next one began
        "ends_at":   ends_at,
        "source":    "somafm",
    }


def get_live_track(cid: str) -> dict | None:
    songs = _songs(cid)
    return _track(songs[0], None) if songs else None


def get_history(cid: str) -> list[dict]:
    """The songs before the one on air, newest first."""
    songs = _songs(cid)
    tracks = []
    for newer, song in zip(songs, songs[1:]):
        try:
            ends_at = float(newer.get("date"))
        except (TypeError, ValueError):
            ends_at = None
        track = _track(song, ends_at)
        if track:
            tracks.append(track)
    return tracks


def now_playing() -> dict:
    """What each channel is playing, from SomaFM's channel list: {id: track}."""
    result = {}
    for c in _listing():
        text = (c.get("lastPlaying") or "").strip()
        if not text or not _is_music(c):
            continue
        artist, _, title = text.partition(" - ")
        result[c["id"]] = {"title": title or artist, "artist": artist if title else ""}
    return result
