import os
import re
import unicodedata
import requests
import lyricsgenius

_genius_client = None
_genius_init_failed = False


def _get_genius_client():
    global _genius_client, _genius_init_failed
    if _genius_client is None and not _genius_init_failed:
        try:
            print("[lyrics] Initializing Genius client...")
            _genius_client = lyricsgenius.Genius(
                os.getenv("GENIUS_ACCESS_TOKEN"),
                verbose=False,
                remove_section_headers=False,
                timeout=15,
                retries=2,
            )
        except Exception as e:
            print(f"[lyrics] Genius client init failed: {e}")
            _genius_init_failed = True
    return _genius_client


_TIMESTAMP = re.compile(r"\[\d+:\d+(?:[.:]\d+)?\]")


def _plain_from_synced(synced: str) -> str:
    """'[00:12.34] Some line' -> 'Some line', one line per timed line."""
    return "\n".join(_TIMESTAMP.sub("", line).strip() for line in synced.splitlines())


def _lrclib_results(title: str, artist: str) -> list:
    print(f"[lyrics][LRCLIB] Trying '{title}' by '{artist}'")
    try:
        resp = requests.get(
            "https://lrclib.net/api/search",
            params={"track_name": title, "artist_name": artist},
            headers={"User-Agent": "RadioApp/1.0 (personal project)"},
            timeout=10,
        )
        print(f"[lyrics][LRCLIB] Status: {resp.status_code}")
        resp.raise_for_status()
        results = resp.json()
        print(f"[lyrics][LRCLIB] {len(results)} result(s) returned")
        return results if isinstance(results, list) else []
    except (requests.RequestException, ValueError) as e:
        print(f"[lyrics][LRCLIB] ✗ Request error: {e}")
    return []


def _norm(text: str | None) -> str:
    """'Café (Live)' -> 'cafe live': case, accents and punctuation dropped."""
    decomposed = unicodedata.normalize("NFKD", text or "")
    bare = "".join(c for c in decomposed if not unicodedata.combining(c))
    return re.sub(r"[\W_]+", " ", bare.casefold()).strip()


def _same_song(result: dict, title: str, artist: str) -> bool:
    """LRCLIB's search also returns covers and songs that share a few words."""
    t, a = _norm(title), _norm(artist)
    rt, ra = _norm(result.get("trackName")), _norm(result.get("artistName"))
    return bool(rt and ra) and (t in rt or rt in t) and (a in ra or ra in a)


# Lengths are rounded differently in different places
_LENGTH_SLACK = 3


def _pick_version(results: list, duration: float | None) -> dict:
    """
    The version that was played, judged by length, since the timings of an
    album version and a radio edit differ. A station fades a song out a few
    seconds early but never plays past its end, so the shortest version at
    least as long as the song's slot is the one; failing that, the longest.
    """
    lengths = [r for r in results if r.get("duration")]
    if not duration or not lengths:
        return results[0]
    long_enough = [r for r in lengths if r["duration"] >= duration - _LENGTH_SLACK]
    if long_enough:
        return min(long_enough, key=lambda r: r["duration"])
    return max(lengths, key=lambda r: r["duration"])


def _from_lrclib_synced(results: list, title: str, artist: str,
                        duration: float | None = None) -> dict | None:
    """Time-stamped lyrics the app can follow, from the version that fits."""
    timed = [r for r in results if r.get("syncedLyrics")]
    if not timed:
        return None
    best = _pick_version([r for r in timed if _same_song(r, title, artist)] or timed, duration)
    print(f"[lyrics][LRCLIB] ✓ SYNCED MATCH: '{best.get('trackName')}' by "
          f"'{best.get('artistName')}', {best.get('duration')}s (song on air: {duration}s)")
    synced = best["syncedLyrics"]
    return {
        "lyrics": best.get("plainLyrics") or _plain_from_synced(synced),
        "synced": synced,
    }


def _from_lrclib(title: str, artist: str, results: list | None = None) -> str | None:
    if results is None:
        results = _lrclib_results(title, artist)
    try:
        for i, r in enumerate(results):
            has_plain = bool(r.get("plainLyrics"))
            print(f"[lyrics][LRCLIB]   result[{i}]: trackName={r.get('trackName')!r} artistName={r.get('artistName')!r} plainLyrics={'yes' if has_plain else 'no'}")
            if has_plain:
                print(f"[lyrics][LRCLIB] ✓ MATCH on result[{i}]")
                return r["plainLyrics"]
        print("[lyrics][LRCLIB] ✗ No result had plainLyrics")
    except (AttributeError, TypeError) as e:
        print(f"[lyrics][LRCLIB] ✗ Unexpected result: {e}")
    return None


def _from_lyrica(title: str, artist: str) -> str | None:
    print(f"[lyrics][Lyrica] Trying '{title}' by '{artist}'")
    try:
        resp = requests.get(
            "https://test-0k.onrender.com/lyrics/",
            params={"artist": artist, "song": title},
            timeout=15,
        )
        print(f"[lyrics][Lyrica] Status: {resp.status_code}")
        if resp.status_code != 200:
            print(f"[lyrics][Lyrica] ✗ Non-200 response body: {resp.text[:300]}")
            return None
        payload = resp.json()
        if payload.get("status") != "success":
            print(f"[lyrics][Lyrica] ✗ status != success: {payload}")
            return None
        data = payload.get("data", {})
        lyrics_text = data.get("lyrics")
        if lyrics_text:
            print(f"[lyrics][Lyrica] ✓ MATCH — {len(lyrics_text)} chars returned (source: {data.get('source')})")
            return lyrics_text
        print(f"[lyrics][Lyrica] ✗ No 'lyrics' key with content. Full response: {payload}")
    except requests.RequestException as e:
        print(f"[lyrics][Lyrica] ✗ Request error: {e}")
    except ValueError as e:
        print(f"[lyrics][Lyrica] ✗ Response wasn't valid JSON: {e}")
    return None


def _from_genius(title: str, artist: str) -> str | None:
    print(f"[lyrics][Genius] Trying '{title}' by '{artist}'")
    if not os.getenv("GENIUS_ACCESS_TOKEN"):
        print("[lyrics][Genius] ✗ GENIUS_ACCESS_TOKEN not set — skipping")
        return None
    genius = _get_genius_client()
    if genius is None:
        print("[lyrics][Genius] ✗ Client unavailable — skipping")
        return None
    try:
        song = genius.search_song(title, artist)
        if song:
            print(f"[lyrics][Genius] ✓ MATCH — found '{song.title}' by '{song.artist}', {len(song.lyrics)} chars")
            return song.lyrics
        print("[lyrics][Genius] ✗ search_song returned None (no match)")
    except Exception as e:
        print(f"[lyrics][Genius] ✗ Error: {e}")
    return None


def get_lyrics_full(title: str, artist: str, duration: float | None = None) -> dict:
    """
    {"lyrics": plain text or None, "synced": time-stamped lines or None}.
    Time-stamped lyrics let the app follow the song line by line. Only LRCLIB
    has them, so it is asked first, and a result with them wins over one
    with plain text only. duration, the song's length on air in seconds,
    picks the version whose timings fit.
    """
    print(f"\n[lyrics] === get_lyrics('{title}', '{artist}') ===")
    if not title or not artist:
        print("[lyrics] ✗ Missing title or artist, aborting")
        return {"lyrics": None, "synced": None}

    results = _lrclib_results(title, artist)
    found = _from_lrclib_synced(results, title, artist, duration)
    if found:
        print(f"[lyrics] === DONE: source=LRCLIB (synced), {len(found['synced'])} chars ===\n")
        return found

    sources = (lambda t, a: _from_lrclib(t, a, results), _from_lyrica, _from_genius)
    for name, source in zip(("_from_lrclib", "_from_lyrica", "_from_genius"), sources):
        result = source(title, artist)
        if result:
            print(f"[lyrics] === DONE: source={name}, {len(result)} chars ===\n")
            return {"lyrics": result, "synced": None}

    print("[lyrics] === DONE: all sources exhausted, nothing found ===\n")
    return {"lyrics": None, "synced": None}


def get_lyrics(title: str, artist: str) -> str | None:
    """Plain text only, as before."""
    return get_lyrics_full(title, artist)["lyrics"]