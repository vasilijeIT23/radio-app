from flask import Flask, jsonify, request, redirect
from flask_cors import CORS
from dotenv import load_dotenv
from spotipy.exceptions import SpotifyException
import os
import radio
import spotify
import cache
import lyrics

load_dotenv()

app = Flask(__name__)
CORS(app)

with app.app_context():
    radio.start_polling()
    # SomaFM's channel list takes seconds to build: have it ready before anyone asks
    import somafm, threading
    threading.Thread(target=somafm.refresh_channels, daemon=True).start()


@app.errorhandler(spotify.NotConnectedError)
def spotify_not_connected(_e):
    return jsonify({"error": "Spotify is not connected", "code": "not_connected"}), 401


def lookup_on_spotify(track):
    """
    Look a track up on Spotify. Returns (info, status) so the client can tell
    a song that isn't on Spotify from a login problem or an outage:
    found | not_found | not_connected | error
    """
    try:
        info = spotify.get_track_info(track["title"], track["artist"])
        return info, ("found" if info else "not_found")
    except spotify.NotConnectedError:
        return None, "not_connected"
    except Exception as e:
        print(f"[spotify] Lookup error for '{track.get('title')}': {e}")
        return None, "error"


def cache_enriched(key, track, ttl_seconds):
    """
    Cache a looked-up track. A failed lookup must not stick for the rest of
    the song: skip the cache while disconnected, keep outages only briefly.
    """
    status = track.get("spotify_status")
    if status == "not_connected":
        return
    if status == "error":
        ttl_seconds = min(ttl_seconds, 15)
    cache.set(key, track, ttl_seconds=ttl_seconds)


# How long a lookup is kept: a song found or not found on Spotify stays so.
# A login problem or an outage isn't kept, so the next ask tries again.
LOOKUP_TTL = {"found": 7 * 24 * 3600, "not_found": 24 * 3600}
_LOOKUP_FIELDS = ("image", "track_uri", "artist_uri", "album_uri", "track_url", "artist_url", "album_url")


def _lookup_key(title, artist):
    return f"lookup:{title.casefold()}|{(artist or '').casefold()}"


def looked_up(title, artist):
    """A song's Spotify cover and links if they were looked up already, else None."""
    return cache.get(_lookup_key(title, artist))


def look_up_once(title, artist):
    """A song's Spotify cover and links, asking Spotify only the first time."""
    known = looked_up(title, artist)
    if known is not None:
        return known
    info, status = lookup_on_spotify({"title": title, "artist": artist})
    result = {"spotify_status": status}
    if info:
        result.update({k: info.get(k) for k in _LOOKUP_FIELDS})
    if status in LOOKUP_TTL:
        cache.set(_lookup_key(title, artist), result, ttl_seconds=LOOKUP_TTL[status])
    return result


@app.route("/api/spotify/lookup")
def spotify_lookup():
    """One song's cover and links, for cards that ask as they come into view."""
    title  = (request.args.get("title") or "").strip()
    artist = (request.args.get("artist") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    return jsonify(look_up_once(title, artist))


@app.route("/api/stations")
def stations():
    # ?brand=FRANCEMUSIQUE for another Radio France brand; FIP by default
    return jsonify(radio.get_stations(request.args.get("brand", "FIP").upper()))

@app.route("/api/live/<station_id>")
def live(station_id):
    enriched = cache.get(f"enriched:{station_id}")
    if enriched:
        return jsonify(enriched)

    track = radio.get_cached_live_track(station_id)
    if not track:
        return jsonify({"error": "Nothing playing"}), 404

    info, track["spotify_status"] = lookup_on_spotify(track)
    if info:
        track["image"]       = info["image"]
        track["spotify_uri"] = info["spotify_uri"]
        track["track_url"]   = info["track_url"]
        track["artist_url"]  = info["artist_url"]
        track["album_url"]   = info["album_url"]
        track["track_uri"]   = info["track_uri"]
        track["artist_uri"]  = info["artist_uri"]
        track["album_uri"]   = info["album_uri"]

    ttl = max(int(track.get("ends_at", 0) - __import__("time").time()), 10) if track.get("ends_at") else 60
    cache_enriched(f"enriched:{station_id}", track, ttl)

    return jsonify(track)

@app.route("/api/spotify/login")
def spotify_login():
    return redirect(spotify.get_login_url())

@app.route("/callback")
def spotify_callback():
    # Where to send the browser once the token is stored. Hardcoding a host
    # breaks as soon as the app is reached over anything but plain localhost
    # (Tailscale, a reverse proxy, a LAN IP), so take it from the env.
    frontend_url = os.getenv("FRONTEND_URL", "http://127.0.0.1:4173").rstrip("/")

    # Spotify sends ?error=access_denied when the user presses Cancel.
    code = request.args.get("code")
    if not code:
        return redirect(f"{frontend_url}/?spotify=denied")

    try:
        spotify.handle_callback(code)
    except Exception as e:
        print(f"[spotify] Login failed: {e}")
        return redirect(f"{frontend_url}/?spotify=failed")
    return redirect(f"{frontend_url}/")

@app.route("/api/spotify/status")
def spotify_status():
    try:
        return jsonify({"connected": spotify.is_connected()})
    except Exception as e:
        # Could not check (Spotify down, wrong client secret) — not the same
        # as being logged out, so don't tell the user to log in.
        print(f"[spotify] Status check failed: {e}")
        return jsonify({"connected": None})

@app.route("/api/spotify/playlists")
def playlists():
    return jsonify(spotify.get_user_playlists())

@app.route("/api/spotify/save", methods=["POST"])
def save():
    body = request.json
    playlist_id  = body.get("playlist_id")
    track_title  = body.get("title")
    track_artist = body.get("artist")

    if not all([playlist_id, track_title, track_artist]):
        return jsonify({"error": "Missing fields"}), 400

    success = spotify.save_track_to_playlist(playlist_id, track_title, track_artist)
    return jsonify({"saved": success})

@app.route("/api/spotify/defaults", methods=["GET"])
def get_defaults():
    return jsonify(spotify.get_defaults())

@app.route("/api/spotify/defaults", methods=["POST"])
def set_default():
    body = request.json
    spotify.set_default(body["station_id"], body["playlist_id"])
    return jsonify({"ok": True})

@app.route("/api/unsaved")
def unsaved():
    import datetime
    import radio, spotify

    today  = datetime.date.today()
    played = radio.get_days_tracks("FIP_CULTES", today)

    default_playlist = spotify.get_default_playlist("FIP_CULTES")
    if not default_playlist:
        return jsonify({"error": "No default playlist set for FIP Cultes"}), 400

    sp = spotify.get_client()
    results = sp.playlist_tracks(default_playlist, fields="items(track(name,artists))")
    saved_titles = {
        item["track"]["name"].lower()
        for item in results["items"]
        if item["track"]
    }

    unsaved = [t for t in played if t["title"].lower() not in saved_titles]

    for t in unsaved:
        info = spotify.get_track_info(t["title"], t["artist"])
        if info:
            t["image"] = info["image"]

    return jsonify(unsaved)

@app.route("/api/recent/<station_id>")
def recent_tracks(station_id):
    import radio
    return jsonify(radio.get_recent_tracks(station_id))

@app.route("/api/spotify/play", methods=["POST"])
def play_on_spotify():
    body   = request.json
    title  = body.get("title")
    artist = body.get("artist")

    sp = spotify.get_client()

    info = spotify.get_track_info(title, artist)
    if not info:
        return jsonify({"error": "Track not found on Spotify", "code": "not_found"}), 404

    return start_playback(sp, uris=[info["spotify_uri"]])


def start_playback(sp, **what):
    """Play on the active Spotify device, or the first one there is."""
    devices = sp.devices()["devices"]
    if not devices:
        return jsonify({"error": "No active Spotify device found. Open Spotify on any device first.",
                        "code": "no_device"}), 400

    device_id = next((d["id"] for d in devices if d["is_active"]), devices[0]["id"])
    try:
        sp.start_playback(device_id=device_id, **what)
    except SpotifyException as e:
        # 404 here means the device went offline since we listed it.
        if e.http_status == 404:
            return jsonify({"error": "Spotify device is no longer available", "code": "no_device"}), 400
        if e.http_status == 403:
            if e.reason == "PREMIUM_REQUIRED":
                return jsonify({"error": "Playing on Spotify needs Premium", "code": "refused"}), 403
            return jsonify({"error": "This Spotify device refused to play", "code": "device_refused"}), 403
        raise

    return jsonify({"ok": True})


# ── Liked songs ─────────────────────────────────────────────────────────

@app.route("/api/likes")
def get_likes():
    import likes
    return jsonify(likes.get_likes())


@app.route("/api/likes", methods=["POST"])
def like_song():
    """Like a song; it also goes in the Spotify playlist for liked songs."""
    import likes
    body = request.json or {}
    if not (body.get("title") or "").strip():
        return jsonify({"error": "title is required"}), 400
    song, result = likes.like(body)
    return jsonify({"song": song, "spotify": result, "waiting": likes.get_likes()["waiting"]})


@app.route("/api/likes/remove", methods=["POST"])
def unlike_song():
    import likes
    body = request.json or {}
    sid = body.get("id") or likes.song_id(body.get("title"), body.get("artist"))
    return jsonify({"id": sid, "spotify": likes.unlike(sid), "waiting": likes.get_likes()["waiting"]})


@app.route("/api/likes/playlist", methods=["POST"])
def set_likes_playlist():
    """Pick the Spotify playlist liked songs go in."""
    import likes
    body = request.json or {}
    if not body.get("playlist_id"):
        return jsonify({"error": "playlist_id is required"}), 400
    return jsonify(likes.set_playlist(body["playlist_id"], body.get("name") or ""))


@app.route("/api/likes/sync", methods=["POST"])
def sync_likes():
    import likes
    return jsonify(likes.sync())


@app.route("/api/likes/play", methods=["POST"])
def play_likes():
    """Play the liked songs on Spotify, from the top or from one of them."""
    import likes
    what = likes.play_uris((request.json or {}).get("track_uri"))
    if not what:
        return jsonify({"error": "No liked song is on Spotify", "code": "not_found"}), 404
    return start_playback(spotify.get_client(), **what)


# ── Custom (recognition-based) stations ─────────────────────────────────

@app.route("/api/custom-stations")
def custom_stations():
    import beograd
    return jsonify(beograd.load_stations())


@app.route("/api/custom/<station_id>/recognize", methods=["POST"])
def custom_recognize(station_id):
    import beograd, spotify

    station = beograd.get_station(station_id)
    if not station:
        return jsonify({"error": f"Unknown station: {station_id}"}), 404

    try:
        track = beograd.recognize_station(station)

        if not track:
            return jsonify({"recognized": False}), 200

        info, track["spotify_status"] = lookup_on_spotify(track)
        try:
            if info:
                track["image"]      = info["image"]
                track["track_uri"]  = track.get("spotify_uri") or info["track_uri"]
                track["artist_uri"] = info["artist_uri"]
                track["album_uri"]  = info["album_uri"]
                track["track_url"]  = info["track_url"]
                track["artist_url"] = info["artist_url"]
                track["album_url"]  = info["album_url"]

                # Shazam matches have starts_at but no duration — complete
                # the pair from Spotify so the progress bar can render.
                if track.get("starts_at") and info.get("duration_ms") and (
                    not track.get("ends_at") or track.get("estimated")
                ):
                    track["ends_at"] = track["starts_at"] + (info["duration_ms"] / 1000)
                    track["estimated"] = False
        except Exception as e:
            print(f"Spotify enrichment error: {e}")

        last_track = cache.get(f"{station_id}:last_track")
        if last_track and last_track.get("title") != track.get("title"):
            beograd.append_recent(station_id, last_track)
        cache.set(f"{station_id}:last_track", track, ttl_seconds=None)

        return jsonify({"recognized": True, "track": track})

    except beograd.RateLimitError:
        return jsonify({"error": "rate_limit"}), 429

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/api/custom/<station_id>/recent")
def custom_recent(station_id):
    import beograd, spotify

    tracks = beograd.get_recent_tracks(station_id)

    for t in tracks:
        if "image" not in t:
            try:
                info = spotify.get_track_info(t["title"], t["artist"])
                if info:
                    t["image"] = info["image"]
            except Exception:
                pass

    return jsonify(tracks)


# ── Legacy Beograd routes — thin wrappers so existing clients keep working ──

@app.route("/api/beograd/recognize", methods=["POST"])
def beograd_recognize():
    return custom_recognize("BEOGRAD_202")


@app.route("/api/beograd/recent")
def beograd_recent():
    return custom_recent("BEOGRAD_202")


@app.route("/api/beograd/call-count")
def beograd_call_count():
    import beograd
    return jsonify(beograd.get_call_count())


@app.route("/api/active", methods=["POST"])
def set_active():
    print("Received body:", request.json)
    station_id = request.json.get("station_id")
    radio.set_active_station(station_id)
    return jsonify({"ok": True})

@app.route("/api/heartbeat", methods=["POST"])
def heartbeat():
    radio.record_heartbeat()
    return jsonify({"ok": True})

@app.route("/api/recent-all")
def recent_all():
    import radio, beograd, radioparadise, linn, somafm, os

    station_ids = {s["id"] for s in beograd.load_stations()}
    station_ids |= {radioparadise.station_id(c["chan"]) for c in radioparadise.load_channels()}
    station_ids |= {c["id"] for c in linn.load_channels()}
    # SomaFM's list only if already fetched: home must not wait for SomaFM
    station_ids |= {somafm.station_id(c["id"]) for c in cache.get("soma:channels") or []}

    # A song is only written to its file once the next one starts, so the
    # newest song of a station is still in the cache.
    def newest(station_id):
        song = (cache.get(f"{station_id}:last_track")
                or cache.get(f"enriched:{station_id}")
                or cache.get(f"live:{station_id}"))
        if song:
            return song
        tracks = radio.get_recent_tracks(station_id)
        return tracks[0] if tracks else None

    result = {sid: song for sid in station_ids if (song := newest(sid))}

    recent_dir = radio.RECENT_TRACKS_DIR
    if os.path.exists(recent_dir):
        for filename in os.listdir(recent_dir):
            if filename.endswith(".json"):
                station_id = filename[:-5]
                result[station_id] = newest(station_id)
    return jsonify(result)

@app.route("/api/lyrics")
def lyrics_route():
    title  = request.args.get("title")
    artist = request.args.get("artist")
    if not title or not artist:
        return jsonify({"error": "Missing title or artist"}), 400
    # The song's length on air, when the client knows it, picks the version
    # whose timings fit; without it the first match is taken, as before.
    duration = request.args.get("duration", type=float)
    # "synced" is added for clients that can follow the song line by line;
    # "lyrics" stays as it was.
    return jsonify(lyrics.get_lyrics_full(title, artist, duration))

@app.route("/api/rp/discover")
def rp_discover():
    import requests
    found = []
    for chan in list(range(50, 100)) + [2050]:
        try:
            r = requests.get(
                "https://api.radioparadise.com/api/get_block",
                params={"chan": chan, "bitrate": 4, "info": "true"},
                timeout=10,
            )
            r.raise_for_status()
            ch = r.json().get("channel", {})
            found.append({"probed": chan, "chan": ch.get("chan"),
                          "title": ch.get("title"), "stream_name": ch.get("stream_name")})
        except Exception as e:
            found.append({"probed": chan, "error": str(e)[:100]})
    return jsonify(found)

@app.route("/api/rp/channels")
def rp_channels():
    import radioparadise
    return jsonify(radioparadise.load_channels())


@app.route("/api/rp/live/<chan>")
def rp_live(chan):
    import radioparadise, beograd, spotify

    enriched = cache.get(f"rp:enriched:{chan}")
    if enriched:
        return jsonify(enriched)

    track = radioparadise.get_live_track(chan)
    if not track:
        return jsonify({"error": "Nothing playing"}), 404

    # RP supplies its own cover art, so only pull Spotify for the URIs
    # that the save/play buttons need.
    info, track["spotify_status"] = lookup_on_spotify(track)
    if info:
        if info.get("image"):
            track["image"] = info["image"]
        track["track_uri"]  = info["track_uri"]
        track["artist_uri"] = info["artist_uri"]
        track["album_uri"]  = info["album_uri"]
        track["track_url"]  = info["track_url"]
        track["artist_url"] = info["artist_url"]
        track["album_url"]  = info["album_url"]

    sid        = radioparadise.station_id(chan)
    last_track = cache.get(f"{sid}:last_track")
    if last_track and last_track.get("title") != track.get("title"):
        beograd.append_recent(sid, last_track)
    cache.set(f"{sid}:last_track", track, ttl_seconds=None)

    ttl = max(int(track["ends_at"] - __import__("time").time()), 5)
    cache_enriched(f"rp:enriched:{chan}", track, ttl)

    return jsonify(track)


@app.route("/api/rp/recent/<chan>")
def rp_recent(chan):
    import radioparadise, beograd
    return jsonify(beograd.get_recent_tracks(radioparadise.station_id(chan)))


@app.route("/api/rp/recent-all")
def rp_recent_all():
    import radioparadise, beograd
    result = {}
    for ch in radioparadise.load_channels():
        sid    = radioparadise.station_id(ch["chan"])
        tracks = beograd.get_recent_tracks(sid)
        result[str(ch["chan"])] = tracks[0] if tracks else None
    return jsonify(result)

# ── SomaFM ───────────────────────────────────────────────────────────────

@app.route("/api/soma/channels")
def soma_channels():
    import somafm
    try:
        return jsonify(somafm.load_channels())
    except Exception as e:
        print(f"[soma] Channel list failed: {e}")
        return jsonify([])


@app.route("/api/soma/live/<cid>")
def soma_live(cid):
    import somafm, beograd

    try:
        channel = somafm.get_channel(cid)
        track = somafm.get_live_track(cid) if channel else None
    except Exception as e:
        print(f"[soma] Live song failed for {cid}: {e}")
        return jsonify({"error": "SomaFM did not answer"}), 502
    if not track:
        return jsonify({"error": "Nothing playing"}), 404

    # One Spotify lookup per song, however often the apps ask
    key = f"soma:enriched:{cid}:{track['starts_at']}"
    enriched = cache.get(key)
    if enriched:
        return jsonify(enriched)

    info, track["spotify_status"] = lookup_on_spotify(track)
    if info:
        if info.get("image"):
            track["image"] = info["image"]
        track["track_uri"]  = info["track_uri"]
        track["artist_uri"] = info["artist_uri"]
        track["album_uri"]  = info["album_uri"]
        track["track_url"]  = info["track_url"]
        track["artist_url"] = info["artist_url"]
        track["album_url"]  = info["album_url"]
        if info.get("duration_ms"):
            track["ends_at"] = track["starts_at"] + info["duration_ms"] / 1000
    # No cover from Spotify: the channel's own picture
    if not track.get("image"):
        track["image"] = channel.get("image")

    sid        = somafm.station_id(cid)
    last_track = cache.get(f"{sid}:last_track")
    if last_track and last_track.get("title") != track.get("title"):
        beograd.append_recent(sid, last_track)
    cache.set(f"{sid}:last_track", track, ttl_seconds=None)

    cache_enriched(key, track, 3600)
    return jsonify(track)


@app.route("/api/soma/recent/<cid>")
def soma_recent(cid):
    import somafm
    try:
        channel = somafm.get_channel(cid)
        history = somafm.get_history(cid) if channel else []
    except Exception as e:
        print(f"[soma] Recent songs failed for {cid}: {e}")
        return jsonify([])
    # Songs heard here or looked up before have their Spotify cover and
    # links. The others show the channel's picture and are marked, so the
    # apps look each one up when its card comes into view.
    tracks = []
    for t in history:
        known = cache.get(f"soma:enriched:{cid}:{t['starts_at']}")
        if known:
            t = {**known, "ends_at": t["ends_at"]}
        else:
            found = looked_up(t["title"], t["artist"])
            if found:
                t = {**t, **found}
            else:
                t["lookup_pending"] = True
        if not t.get("image"):
            t["image"] = channel.get("image")
        tracks.append(t)
    return jsonify(tracks)


@app.route("/api/soma/recent-all")
def soma_recent_all():
    """The song each channel has on, for the station row: {channel id: song}."""
    import somafm
    try:
        result = somafm.now_playing()
    except Exception as e:
        print(f"[soma] Now playing failed: {e}")
        result = {}
    # Channels listened to here have the full song, cover included
    for cid in list(result):
        song = cache.get(f"{somafm.station_id(cid)}:last_track")
        if song and song.get("title") == result[cid].get("title"):
            result[cid] = song
    return jsonify(result)


@app.route("/api/linn/channels")
def linn_channels():
    import linn
    return jsonify(linn.load_channels())


@app.route("/api/linn/live/<cid>")
def linn_live(cid):
    import linn, beograd, spotify

    enriched = cache.get(f"linn:enriched:{cid}")
    if enriched:
        return jsonify(enriched)

    track = linn.get_live_track(cid)
    if not track:
        return jsonify({"error": "Nothing playing"}), 404

    info, track["spotify_status"] = lookup_on_spotify(track)
    if info:
        if info.get("image"):
            track["image"] = info["image"]
        track["track_uri"]  = info["track_uri"]
        track["artist_uri"] = info["artist_uri"]
        track["album_uri"]  = info["album_uri"]
        track["track_url"]  = info["track_url"]
        track["artist_url"] = info["artist_url"]
        track["album_url"]  = info["album_url"]

    sid        = linn.station_id(cid)
    last_track = cache.get(f"{sid}:last_track")
    if last_track and last_track.get("title") != track.get("title"):
        beograd.append_recent(sid, last_track)
    cache.set(f"{sid}:last_track", track, ttl_seconds=None)

    cache_enriched(f"linn:enriched:{cid}", track, 20)
    return jsonify(track)


@app.route("/api/linn/recent/<cid>")
def linn_recent(cid):
    import linn, beograd
    return jsonify(beograd.get_recent_tracks(linn.station_id(cid)))


@app.route("/api/linn/recent-all")
def linn_recent_all():
    import linn, beograd
    result = {}
    for ch in linn.load_channels():
        tracks = beograd.get_recent_tracks(linn.station_id(ch["id"]))
        result[ch["id"]] = tracks[0] if tracks else None
    return jsonify(result)

@app.route("/api/linn/debug/<cid>")
def linn_debug(cid):
    import linn, requests
    channel = linn.get_channel(cid)
    if not channel:
        return jsonify({"error": f"no channel {cid}", "loaded": linn.load_channels()})

    mount = linn._mount_for(channel)
    resp = requests.get(
        linn.RPC_URL,
        params={"m": "streaminfo.get", "username": mount, "rid": mount},
        timeout=10,
    )
    return jsonify({
        "mount": mount,
        "status": resp.status_code,
        "content_type": resp.headers.get("Content-Type"),
        "body": resp.text[:1500],
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000, host="0.0.0.0", use_reloader=False, threaded=True)