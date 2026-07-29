import json
import os
import re
import time
import requests
import cache
from urllib.parse import quote, urlsplit, urlunsplit

DATA_DIR = os.getenv("DATA_DIR", ".")

RPC_URL       = "https://radio.linn.co.uk:2199/external/rpc.php"
CHANNELS_FILE = os.path.join(DATA_DIR, "linn_channels.json")


def _encode_url(url: str | None) -> str | None:
    if not url:
        return None
    parts = urlsplit(url)
    return urlunsplit(parts._replace(path=quote(parts.path)))

def load_channels() -> list[dict]:
    try:
        with open(CHANNELS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError) as e:
        print(f"[linn] Could not load {CHANNELS_FILE}: {e}")
        return []


def get_channel(cid: str) -> dict | None:
    cid = cid.upper()
    return next((c for c in load_channels() if c["id"].upper() == cid), None)


def _mount_for(channel: dict) -> str:
    """
    The RPC call needs Linn's own mount name (e.g. 'linnclassical'), which
    isn't the same as our station id. Allow an explicit "mount" override in
    the config; otherwise derive it by flattening the id.
    """
    if channel.get("mount"):
        return channel["mount"]

    cid = channel["id"].upper()
    if cid == "LINN":
        return "linnradio"          # main station isn't 'linn'
    return cid.lower().replace("_", "")   # LINN_CLASSICAL -> linnclassical


def station_id(cid: str) -> str:
    """Storage key for recent_tracks/<id>.json — the config id already is it."""
    channel = get_channel(cid)
    return channel["id"] if channel else cid.upper()


def _parse_response(text: str) -> dict | None:
    """
    Without a callback param the endpoint returns plain JSON shaped as
    {"type":"result","rid":...,"data":[{...}]} — the track info is data[0].
    Still handles a JSONP wrapper in case a callback ever gets added.
    """
    text = text.strip()
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"^[^(]*\((.*)\)\s*;?\s*$", text, re.DOTALL)
        if not match:
            print(f"[linn] Unparseable response: {text[:200]}")
            return None
        try:
            payload = json.loads(match.group(1))
        except json.JSONDecodeError:
            print(f"[linn] Unparseable inner JSON: {match.group(1)[:200]}")
            return None

    if isinstance(payload, dict):
        if payload.get("type") == "error":
            print(f"[linn] API error: {payload.get('error')}")
            return None
        data = payload.get("data")
        if isinstance(data, list) and data:
            return data[0]
        if isinstance(data, dict):
            return data.get("0") if "0" in data else data

    if isinstance(payload, list) and payload:
        return payload[0]

    print(f"[linn] Unexpected response shape: {text[:200]}")
    return None


def get_live_track(cid: str) -> dict | None:
    channel = get_channel(cid)
    if not channel:
        return None

    cached = cache.get(f"linn:live:{cid}")
    if cached is not None:
        return cached

    mount = _mount_for(channel)
    try:
        resp = requests.get(
            RPC_URL,
            params={"m": "streaminfo.get", "username": mount, "rid": mount},
            timeout=10,
        )
        resp.raise_for_status()
    except requests.RequestException as e:
        print(f"[linn] Request error for {cid}: {e}")
        return None

    info = _parse_response(resp.text)
    if not info:
        return None

    track_obj = info.get("track") or {}
    title  = (track_obj.get("title") or "").strip()
    artist = (track_obj.get("artist") or "").strip()
    album  = (track_obj.get("album") or "").strip()

    # Fall back to the concatenated "song" string if track{} is empty
    if not title and info.get("song"):
        song = info["song"]
        if " - " in song:
            artist, title = [p.strip() for p in song.split(" - ", 1)]
        else:
            title = song.strip()

    if not title:
        return None

    # Linn serves its own cover art — better than Spotify for classical,
    # where title/artist searches often don't match anything.
    image = _encode_url((track_obj.get("imageurl") or "").strip() or None)
    print(f"[linn] imageurl from track_obj: {image!r}")

    track = {
        "title":     title,
        "artist":    artist,
        "album":     album,
        "image":     image,
        "starts_at": None,   # endpoint gives no timing, so no progress bar
        "ends_at":   None,
        "source":    "linn",
    }

    cache.set(f"linn:live:{cid}", track, ttl_seconds=20)
    return track