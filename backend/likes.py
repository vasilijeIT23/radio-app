"""
Songs liked in the app. The list is kept here, so it also holds songs that
aren't on Spotify and remembers where each was heard; every liked song that is
on Spotify is also put in one Spotify playlist that the user picks.
"""
import json
import os
import threading
import time

import cache
import spotify

LIKES_FILE = os.path.join(spotify.DATA_DIR, "likes.json")

# Spotify takes at most 100 songs per request
_BATCH = 100
# The songs already in the playlist, so a song isn't added twice
_URIS_TTL = 600

_lock = threading.RLock()

_SONG_FIELDS = ("title", "artist", "album", "image", "station_id", "station_name")
_SPOTIFY_FIELDS = ("track_uri", "artist_uri", "album_uri", "track_url", "duration_ms")


def song_id(title, artist):
    """One id per song, whichever station played it or how it was spelled in case."""
    return f"{(title or '').strip().lower()}|{(artist or '').strip().lower()}"


def _load():
    try:
        with open(LIKES_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        data = {}
    data.setdefault("playlist", None)
    data.setdefault("songs", [])
    return data


def _save(data):
    # Written whole to a new file first, so a crash can't leave half a list
    part = LIKES_FILE + ".part"
    with open(part, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    os.replace(part, LIKES_FILE)


def _waiting(data):
    """Liked songs that should be in the playlist but aren't yet."""
    playlist = data["playlist"]
    if not playlist:
        return []
    return [s for s in data["songs"]
            if s.get("in_playlist") != playlist["id"] and s.get("spotify_status") != "not_found"]


def get_likes():
    with _lock:
        data = _load()
    return {"playlist": data["playlist"], "songs": data["songs"], "waiting": len(_waiting(data))}


def _look_up(song):
    """Fill in the song's Spotify links, cover and length. Returns the status."""
    try:
        info = spotify.get_track_info(song["title"], song.get("artist") or "")
    except spotify.NotConnectedError:
        return "not_connected"
    except Exception as e:
        print(f"[likes] Lookup failed for '{song['title']}': {e}")
        return "error"
    if not info:
        return "not_found"
    for k in _SPOTIFY_FIELDS:
        song[k] = info.get(k)
    # Spotify's cover over a station logo; the radio's album name if it gave one
    song["image"] = info.get("image") or song.get("image")
    song["album"] = song.get("album") or info.get("album_name")
    return "found"


def _playlist_uris(sp, playlist_id):
    key = f"likes:uris:{playlist_id}"
    uris = cache.get(key)
    if uris is None:
        uris = set()
        page = sp.playlist_items(playlist_id, fields="items(track(uri)),next", limit=100, additional_types=("track",))
        while page:
            uris |= {i["track"]["uri"] for i in page["items"] if i.get("track") and i["track"].get("uri")}
            page = sp.next(page) if page.get("next") else None
        cache.set(key, uris, ttl_seconds=_URIS_TTL)
    return uris


def _put_in_playlist(data, songs):
    """
    Put songs in the chosen playlist, newest at the top like the app's list.
    Songs already there are only marked. Returns how many were added.
    """
    playlist = data["playlist"]
    sp = spotify.get_client()
    there = _playlist_uris(sp, playlist["id"])
    new = []
    for s in songs:
        if s.get("track_uri") in there:
            # Was in the playlist before it was liked: leave it there on unlike
            s["in_playlist"] = playlist["id"]
            s["added_by_app"] = False
        elif s.get("track_uri") and s["track_uri"] not in (n["track_uri"] for n in new):
            new.append(s)
    # Oldest first, each at the top, so the newest ends up first
    new.sort(key=lambda s: s.get("liked_at", 0))
    for start in range(0, len(new), _BATCH):
        batch = new[start:start + _BATCH]
        sp.playlist_add_items(playlist["id"], [s["track_uri"] for s in reversed(batch)], position=0)
        for s in batch:
            s["in_playlist"] = playlist["id"]
            s["added_by_app"] = True
            there.add(s["track_uri"])
    # Liked twice under different spellings: both are in the playlist now
    for s in songs:
        if s.get("track_uri") in there:
            s["in_playlist"] = playlist["id"]
    return len(new)


def _sync(data, looked_up=()):
    """
    Look up the waiting songs and put them in the playlist. Songs whose ids
    are in looked_up were just looked up and aren't asked about again.
    Returns (added, status): status is what stopped it, if anything.
    """
    waiting = _waiting(data)
    if not waiting:
        return 0, "ok"
    status = "ok"
    for s in waiting:
        if s["id"] in looked_up:
            if s.get("spotify_status") in ("not_connected", "error"):
                status = s["spotify_status"]
        elif not s.get("track_uri"):
            s["spotify_status"] = _look_up(s)
            if s["spotify_status"] in ("not_connected", "error"):
                status = s["spotify_status"]
                break
    try:
        return _put_in_playlist(data, [s for s in waiting if s.get("track_uri")]), status
    except spotify.NotConnectedError:
        return 0, "not_connected"
    except Exception as e:
        print(f"[likes] Adding to the playlist failed: {e}")
        return 0, "error"


def like(fields):
    """
    Like a song. Returns (song, spotify) where spotify says what happened in
    Spotify: added | in_playlist | no_playlist | not_found | not_connected | error
    """
    sid = song_id(fields["title"], fields.get("artist"))
    with _lock:
        data = _load()
        song = next((s for s in data["songs"] if s["id"] == sid), None)
        if song is None:
            song = {k: fields.get(k) for k in _SONG_FIELDS}
            song["title"] = song["title"].strip()
            song["artist"] = (song["artist"] or "").strip()
            song.update(id=sid, liked_at=time.time())
            song["spotify_status"] = _look_up(song)
            data["songs"].insert(0, song)
        _, status = _sync(data, looked_up={sid})
        _save(data)

    if song.get("in_playlist") and song["in_playlist"] == (data["playlist"] or {}).get("id"):
        result = "added" if song.get("added_by_app") else "in_playlist"
    elif song.get("spotify_status") == "not_found":
        result = "not_found"
    elif song.get("spotify_status") in ("not_connected", "error"):
        result = song["spotify_status"]
    elif not data["playlist"]:
        result = "no_playlist"
    else:
        result = status if status != "ok" else "error"
    return song, result


def unlike(sid):
    """
    Remove a liked song, and take it out of the playlist if the app put it
    there. Returns spotify: removed | kept | not_connected | error
    """
    with _lock:
        data = _load()
        song = next((s for s in data["songs"] if s["id"] == sid), None)
        if song is None:
            return "kept"
        data["songs"] = [s for s in data["songs"] if s["id"] != sid]
        _save(data)

        uri, playlist_id = song.get("track_uri"), song.get("in_playlist")
        # Still liked under another spelling, or in the playlist before: stays
        if (not uri or not playlist_id or not song.get("added_by_app")
                or any(s.get("track_uri") == uri for s in data["songs"])):
            return "kept"
        try:
            spotify.get_client().playlist_remove_all_occurrences_of_items(playlist_id, [uri])
        except spotify.NotConnectedError:
            return "not_connected"
        except Exception as e:
            print(f"[likes] Removing from the playlist failed: {e}")
            return "error"
        uris = cache.get(f"likes:uris:{playlist_id}")
        if uris is not None:
            uris.discard(uri)
        return "removed"


def set_playlist(playlist_id, name):
    """Pick the playlist liked songs go in; the liked songs are added to it."""
    with _lock:
        data = _load()
        data["playlist"] = {"id": playlist_id, "name": name}
        added, status = _sync(data)
        _save(data)
    return {"playlist": data["playlist"], "added": added, "spotify": status, "waiting": len(_waiting(data))}


def sync():
    """Try again to put the songs that aren't in the playlist yet."""
    with _lock:
        data = _load()
        added, status = _sync(data)
        _save(data)
    return {"added": added, "spotify": status, "waiting": len(_waiting(data))}


def play_uris(start_uri=None):
    """
    What to play on Spotify for the liked songs: the playlist itself when the
    song is in it, otherwise the liked songs that are on Spotify.
    Returns kwargs for start_playback, or None if nothing can be played.
    """
    with _lock:
        data = _load()
    playlist = data["playlist"]
    if playlist:
        in_it = {s.get("track_uri") for s in data["songs"] if s.get("in_playlist") == playlist["id"]}
        if start_uri is None and in_it - {None}:
            return {"context_uri": f"spotify:playlist:{playlist['id']}"}
        if start_uri in in_it:
            return {"context_uri": f"spotify:playlist:{playlist['id']}", "offset": {"uri": start_uri}}
    uris = [s["track_uri"] for s in data["songs"] if s.get("track_uri")]
    if not uris:
        return None
    # Spotify takes a few hundred at most
    if start_uri in uris:
        i = uris.index(start_uri)
        uris = uris[i:i + 500]
    return {"uris": uris[:500]}
