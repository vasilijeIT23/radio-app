import os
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


def _from_lrclib(title: str, artist: str) -> str | None:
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
        for i, r in enumerate(results):
            has_plain = bool(r.get("plainLyrics"))
            print(f"[lyrics][LRCLIB]   result[{i}]: trackName={r.get('trackName')!r} artistName={r.get('artistName')!r} plainLyrics={'yes' if has_plain else 'no'}")
            if has_plain:
                print(f"[lyrics][LRCLIB] ✓ MATCH on result[{i}]")
                return r["plainLyrics"]
        print("[lyrics][LRCLIB] ✗ No result had plainLyrics")
    except requests.RequestException as e:
        print(f"[lyrics][LRCLIB] ✗ Request error: {e}")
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


def get_lyrics(title: str, artist: str) -> str | None:
    print(f"\n[lyrics] === get_lyrics('{title}', '{artist}') ===")
    if not title or not artist:
        print("[lyrics] ✗ Missing title or artist, aborting")
        return None

    for source in (_from_lrclib, _from_lyrica, _from_genius):
        result = source(title, artist)
        if result:
            print(f"[lyrics] === DONE: source={source.__name__}, {len(result)} chars ===\n")
            return result

    print("[lyrics] === DONE: all sources exhausted, nothing found ===\n")
    return None