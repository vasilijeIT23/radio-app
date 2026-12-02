import os
import time
import hmac
import hashlib
import base64
import json
import asyncio
import tempfile
import requests
import subprocess
from urllib.parse import urlparse, urljoin

import ssl
import warnings


def _patched_load_windows_store_certs(self, storename, purpose):
    certs = bytearray()
    try:
        for cert, encoding, trust in ssl.enum_certificates(storename):
            if encoding == "x509_asn" and (trust is True or purpose.oid in trust):
                try:
                    self.load_verify_locations(cadata=cert)
                except ssl.SSLError:
                    warnings.warn("Skipping unparseable certificate in Windows cert store")
                else:
                    certs.extend(cert)
    except PermissionError:
        warnings.warn("Unable to enumerate Windows certificate store")
    return certs


if hasattr(ssl.SSLContext, "_load_windows_store_certs"):
    ssl.SSLContext._load_windows_store_certs = _patched_load_windows_store_certs


DATA_DIR = os.getenv("DATA_DIR", ".")

STATIONS_FILE     = os.path.join(DATA_DIR, "stations.json")
RECENT_TRACKS_DIR = os.path.join(DATA_DIR, "recent_tracks")
CALL_COUNT_FILE   = os.path.join(DATA_DIR, "acrcloud_call_count.json")

os.makedirs(RECENT_TRACKS_DIR, exist_ok=True)


class RateLimitError(Exception):
    pass


# ── Station config ──────────────────────────────────────────────────────

def load_stations() -> list[dict]:
    try:
        with open(STATIONS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError) as e:
        print(f"[stations] Could not load {STATIONS_FILE}: {e}")
        return []


def get_station(station_id: str) -> dict | None:
    return next((s for s in load_stations() if s["id"] == station_id), None)


# ── Snippet fetching ────────────────────────────────────────────────────

def _fetch_hls_snippet(chunklist_url: str) -> bytes:
    """Fetch ~10 seconds of audio from a live HLS stream."""
    resp = requests.get(chunklist_url, timeout=10)
    resp.raise_for_status()

    segments = [
        line.strip()
        for line in resp.text.splitlines()
        if line.strip().endswith(".ts")
    ]

    if not segments:
        print(f"[beograd] ✗ No .ts segments in chunklist — body starts: {resp.text[:200]}")
        raise ValueError("No segments found in chunklist")

    # Segments may be absolute paths (/RTS_2_004/...), full URLs, or
    # relative to the chunklist's own directory — handle all three.
    parsed   = urlparse(chunklist_url)
    host_root = f"{parsed.scheme}://{parsed.netloc}"

    recent = segments[-2:]
    chunks = []
    for seg in recent:
        if seg.startswith("http"):
            url = seg
        elif seg.startswith("/"):
            url = host_root + seg
        else:
            url = urljoin(chunklist_url, seg)
        r = requests.get(url, timeout=10)
        r.raise_for_status()
        chunks.append(r.content)

    snippet = b"".join(chunks)
    print(f"[beograd] HLS snippet: {len(recent)} segments, {len(snippet)} bytes")
    return snippet


def _fetch_icecast_snippet(stream_url: str, seconds: int = 20) -> bytes:
    # Budget bytes, not time — bitrate varies hugely across stations
    # (128k MP3 vs 320k vs FLAC), so a fixed byte count buys wildly
    # different durations. Over-fetch rather than come up short.
    target_bytes = 20000 * seconds   # ~800KB, enough for 20s even at 320kbps
    chunks = []
    total = 0
    with requests.get(stream_url, stream=True, timeout=25) as r:
        r.raise_for_status()
        for chunk in r.iter_content(chunk_size=8192):
            chunks.append(chunk)
            total += len(chunk)
            if total >= target_bytes:
                break
    snippet = b"".join(chunks)
    print(f"[beograd] Icecast snippet: {len(snippet)} bytes")
    return snippet


def fetch_snippet(station: dict) -> bytes:
    if station.get("stream_type") == "hls":
        return _fetch_hls_snippet(station["chunklist_url"])
    return _fetch_icecast_snippet(station["stream_url"])


# ── Audio transcoding (for Shazam) ──────────────────────────────────────

def _transcode_to_mp3(raw_bytes: bytes, input_format: str | None = None) -> str:
    """
    HLS segments are MPEG-TS containers, not raw MP3 elementary streams.
    Without -f mpegts, ffmpeg misreads transport-stream packet headers as
    garbage MP3 sync frames ('skipping junk' / 'invalid mpeg audio header').
    Icecast streams ARE already MP3-ish, so there we let ffmpeg autodetect
    rather than forcing the wrong container hint.
    """
    in_path = None
    suffix  = ".ts" if input_format == "mpegts" else ".bin"
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as f:
            f.write(raw_bytes)
            in_path = f.name

        out_path = in_path + ".mp3"

        base = ["ffmpeg", "-y"]
        if input_format:
            base += ["-f", input_format]
        base += ["-i", in_path, "-vn"]

        try:
            subprocess.run(base + ["-acodec", "copy", out_path],
                           check=True, capture_output=True, timeout=20)
        except subprocess.CalledProcessError:
            # Container can't hold this codec as-is (AAC/FLAC → .mp3), so
            # re-encode. Keep the source bitrate high enough for matching.
            subprocess.run(base + ["-acodec", "libmp3lame", "-b:a", "192k", out_path],
                           check=True, capture_output=True, timeout=30)
        except FileNotFoundError:
            raise RuntimeError(
                "ffmpeg executable not found on PATH — install it and restart your terminal/IDE"
            )

        print(f"[beograd] Transcoded to mp3: {os.path.getsize(out_path)} bytes (input_format={input_format})")
        return out_path
    finally:
        if in_path and os.path.exists(in_path):
            os.remove(in_path)


# ── ACRCloud call counting ──────────────────────────────────────────────

def _load_call_count() -> dict:
    try:
        with open(CALL_COUNT_FILE) as f:
            content = f.read().strip()
            if not content:
                return {"month": None, "count": 0}
            return json.loads(content)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"month": None, "count": 0}


def _save_call_count(data: dict):
    with open(CALL_COUNT_FILE, "w") as f:
        json.dump(data, f)


_call_data = _load_call_count()


def _increment_call_count() -> int:
    import datetime
    month = datetime.date.today().strftime("%Y-%m")

    if _call_data["month"] != month:
        _call_data["month"] = month
        _call_data["count"] = 0

    _call_data["count"] += 1
    _save_call_count(_call_data)
    return _call_data["count"]


def get_call_count() -> dict:
    return {"month": _call_data["month"], "count": _call_data["count"]}


# ── Recognition ─────────────────────────────────────────────────────────

def recognize_acrcloud(snippet: bytes) -> dict | None:
    host   = os.getenv("ACRCLOUD_HOST")
    key    = os.getenv("ACRCLOUD_KEY")
    secret = os.getenv("ACRCLOUD_SECRET")

    if not all([host, key, secret]):
        print("[beograd] ✗ Missing ACRCloud credentials in .env")
        raise ValueError("ACRCloud credentials not set in .env")

    timestamp         = str(int(time.time()))
    http_method       = "POST"
    http_uri          = "/v1/identify"
    data_type         = "audio"
    signature_version = "1"

    string_to_sign = "\n".join([
        http_method, http_uri, key,
        data_type, signature_version, timestamp
    ])

    sign = base64.b64encode(
        hmac.new(
            secret.encode("utf-8"),
            string_to_sign.encode("utf-8"),
            digestmod=hashlib.sha1
        ).digest()
    ).decode("utf-8")

    files = {"sample": ("snippet.ts", snippet, "audio/mpeg")}
    data  = {
        "access_key":        key,
        "sample_bytes":      len(snippet),
        "timestamp":         timestamp,
        "signature":         sign,
        "data_type":         data_type,
        "signature_version": signature_version,
    }

    count = _increment_call_count()
    print(f"[beograd] ACRCloud call #{count} this month")

    resp = requests.post(
        f"https://{host}/v1/identify",
        files=files,
        data=data,
        timeout=20,
    )
    resp.raise_for_status()
    result = resp.json()

    code = result.get("status", {}).get("code")
    msg  = result.get("status", {}).get("msg")

    # 3003 = limit reached. (3001 = wrong access key, which waiting won't fix.)
    is_limit_error = code == 3003 or (msg and "limit exceed" in msg.lower())

    if is_limit_error:
        print(f"[beograd] ✗ ACRCloud limit reached (code={code}, msg={msg!r})")
        raise RateLimitError("ACRCloud request limit reached")

    if code != 0:
        print(f"[beograd] ACRCloud: no match (code={code}, msg={msg!r})")
        return None

    music = result.get("metadata", {}).get("music", [])
    if not music:
        print(f"[beograd] ✗ code=0 but empty music list: {json.dumps(result)[:300]}")
        return None

    track    = music[0]
    artists  = track.get("artists", [])
    album    = track.get("album", {})
    duration = track.get("duration_ms", 0) / 1000
    offset   = track.get("play_offset_ms", 0) / 1000

    recognized_at = time.time()
    starts_at     = recognized_at - offset
    ends_at       = starts_at + duration

    spotify_uri  = None
    external_ids = track.get("external_ids", {})
    for eid in external_ids if isinstance(external_ids, list) else []:
        if eid.get("type") == "spotify":
            spotify_uri = f"spotify:track:{eid.get('id')}"
            break

    result_dict = {
        "title":       track.get("title", "").strip(),
        "artist":      artists[0].get("name", "").strip() if artists else "",
        "album":       album.get("name", "") if isinstance(album, dict) else "",
        "duration":    duration,
        "offset":      offset,
        "starts_at":   starts_at,
        "ends_at":     ends_at,
        "spotify_uri": spotify_uri,
        "source":      "acrcloud",
    }
    print(f"[beograd] ✓ ACRCloud match: '{result_dict['title']}' by '{result_dict['artist']}' "
          f"(offset={offset:.1f}s, dur={duration:.1f}s)")
    return result_dict


def recognize_shazam(snippet: bytes, input_format: str | None = None) -> dict | None:
    from shazamio import Shazam

    print("[beograd] Trying Shazam...")
    mp3_path = None
    try:
        mp3_path = _transcode_to_mp3(snippet, input_format=input_format)
        shazam = Shazam()
        result = asyncio.run(shazam.recognize(mp3_path))
    except subprocess.CalledProcessError as e:
        stderr = e.stderr.decode(errors="ignore")[:300] if e.stderr else str(e)
        print(f"[beograd] ✗ ffmpeg transcode failed: {stderr}")
        return None
    except Exception as e:
        print(f"[beograd] ✗ Shazam error: {e}")
        return None
    finally:
        if mp3_path and os.path.exists(mp3_path):
            print(f"[beograd] DEBUG kept snippet at: {mp3_path}")
            os.remove(mp3_path)

    track = result.get("track") if result else None
    if not track:
        print(f"[beograd] Shazam: no match. Raw keys: {list(result.keys()) if result else 'None'}")
        return None

    def _extract_metadata(t: dict, label: str) -> str:
        for section in t.get("sections", []):
            for item in section.get("metadata", []):
                if item.get("title", "").lower() == label.lower():
                    return item.get("text", "")
        return ""

    album  = _extract_metadata(track, "Album")
    title  = (track.get("title") or "").strip()
    artist = (track.get("subtitle") or "").strip()

    if not title:
        print("[beograd] Shazam: match had no usable title")
        return None

    matches = result.get("matches", []) if result else []
    offset  = matches[0].get("offset", 0) if matches else 0

    recognized_at = time.time()
    starts_at = recognized_at - offset if offset else None

    # Shazam gives the match offset but no duration. An offset still tells
    # us the song is mid-play, so assume a conservative typical length
    # rather than re-recognizing every interval — app.py overwrites this
    # with a real ends_at if Spotify enrichment finds the track.
    ASSUMED_DURATION = 150  # 3.5 minutes
    ends_at = (starts_at + ASSUMED_DURATION) if starts_at else None

    spotify_uri = None
    for provider in track.get("hub", {}).get("providers", []):
        if provider.get("type", "").upper() == "SPOTIFY":
            for action in provider.get("actions", []):
                uri = action.get("uri", "")
                if uri.startswith("spotify:"):
                    spotify_uri = uri
                    break

    print(f"[beograd] ✓ Shazam match: '{title}' by '{artist}' (offset={offset:.1f}s, album={album!r})")
    return {
        "title":       title,
        "artist":      artist,
        "album":       album,
        "duration":    ASSUMED_DURATION if starts_at else 0,
        "offset":      offset,
        "starts_at":   starts_at,
        "ends_at":     ends_at,
        "estimated":   starts_at is not None,
        "spotify_uri": spotify_uri,
        "source":      "shazam",
    }


def recognize(snippet: bytes, input_format: str | None = None) -> dict | None:
    track = recognize_shazam(snippet, input_format=input_format)
    if track:
        return track
    else:
        track = recognize_shazam(snippet, input_format=input_format)
        if track:
            return track

    print("[beograd] Shazam found nothing — trying ACRCloud")
    return recognize_acrcloud(snippet)


def recognize_station(station: dict) -> dict | None:
    """Fetch a snippet for this station and run it through the chain."""
    snippet = fetch_snippet(station)
    if station.get("stream_type") == "hls":
        input_format = "mpegts"
    else:
        input_format = station.get("stream_format")   # e.g. "mp3", "aac", "flac"
    return recognize(snippet, input_format=input_format)

# ── Recently played persistence ─────────────────────────────────────────

def _recent_file(station_id: str) -> str:
    return os.path.join(RECENT_TRACKS_DIR, f"{station_id}.json")


def _load_recent(station_id: str) -> list[dict]:
    try:
        with open(_recent_file(station_id)) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def _save_recent(station_id: str, tracks: list[dict]):
    print(f"[JSON WRITE] {_recent_file(station_id)} — {len(tracks)} tracks")
    with open(_recent_file(station_id), "w") as f:
        json.dump(tracks, f)


def append_recent(station_id: str, track: dict):
    from radio import without_failed_lookup
    track = without_failed_lookup(track)
    tracks = _load_recent(station_id)
    if tracks and tracks[0].get("title") == track.get("title"):
        print(f"[JSON SKIP] {station_id}: '{track.get('title')}' already newest")
        return
    print(f"[JSON APPEND] {station_id}: adding '{track.get('title')}'")
    tracks.insert(0, track)
    tracks = tracks[:12]
    _save_recent(station_id, tracks)


def get_recent_tracks(station_id: str) -> list[dict]:
    return _load_recent(station_id)