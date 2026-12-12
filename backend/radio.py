import requests
import os
import threading
import cache
import time
import json



_active_station = {"id": "FIP_CULTES"}
_last_heartbeat = {"time": 0}
IDLE_TIMEOUT = 90  # seconds without heartbeat before going dormant
NOTHING_PLAYING_TTL = 60  # seconds before asking Radio France again when no song is on
DATA_DIR = os.getenv("DATA_DIR", ".")
RECENT_TRACKS_DIR = os.path.join(DATA_DIR, "recent_tracks")
os.makedirs(RECENT_TRACKS_DIR, exist_ok=True)


RF_GRAPHQL_URL = "https://openapi.radiofrance.fr/v1/graphql"

LIVE_QUERY = """
query Live($station: StationsEnum!) {
  live(station: $station) {
    song {
      start
      end
      track {
        title
        albumTitle
        mainArtists
      }
    }
  }
}
"""

SONGS_QUERY = """
query SongHistory($station: StationsEnum!, $start: Int!, $end: Int!) {
  grid(
    station: $station
    start: $start
    end: $end
    includeTracks: true
  ) {
    ... on TrackStep {
      start
      end
      track {
        title
        albumTitle
        mainArtists
      }
    }
  }
}
"""

INTROSPECT_LIVE = """
{
  __type(name: "Live") {
    fields {
      name
      type {
        name
        kind
      }
    }
  }
}
"""

def _headers():
    return {
        "x-token": os.getenv("RADIOFRANCE_API_KEY"),
        "Content-Type": "application/json",
    }


CALL_COUNT_FILE = os.path.join(DATA_DIR, "rf_call_count.json")



def _recent_file(station_id: str) -> str:
    return os.path.join(RECENT_TRACKS_DIR, f"{station_id}.json")

def _load_recent(station_id: str) -> list[dict]:
    try:
        with open(_recent_file(station_id)) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []
    

def _save_recent(station_id: str, tracks: list[dict]):
    print(f"[JSON WRITE] recent_tracks/{station_id}.json — {len(tracks)} tracks, newest: {tracks[0].get('title') if tracks else 'none'}")
    with open(_recent_file(station_id), "w") as f:
        json.dump(tracks, f)

def without_failed_lookup(track: dict) -> dict:
    """A login problem or outage is over by the time a song is history."""
    if track.get("spotify_status") in ("not_connected", "error"):
        return {k: v for k, v in track.items() if k != "spotify_status"}
    return track

def _append_recent(station_id: str, track: dict):
    track = without_failed_lookup(track)
    tracks = _load_recent(station_id)
    if tracks and tracks[0].get("title") == track.get("title"):
        print(f"[JSON SKIP] {station_id}: '{track.get('title')}' already newest, not adding")
        return
    print(f"[JSON APPEND] {station_id}: adding '{track.get('title')}'")
    tracks.insert(0, track)
    tracks = tracks[:12]
    _save_recent(station_id, tracks)


def get_recent_tracks(station_id: str) -> list[dict]:
    return _load_recent(station_id)

def _load_call_count() -> dict:
    try:
        with open(CALL_COUNT_FILE) as f:
            content = f.read().strip()
            if not content:
                return {"date": None, "count": 0}
            return json.loads(content)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"date": None, "count": 0}


def _save_call_count(data: dict):
    with open(CALL_COUNT_FILE, "w") as f:
        json.dump(data, f)


_call_data = _load_call_count()
_rate_limited_until = {"date": None}


def rf_query(query: str, variables: dict = None) -> dict:
    import datetime
    today = str(datetime.date.today())

    if _call_data["date"] != today:
        _call_data["date"]  = today
        _call_data["count"] = 0

    if _rate_limited_until["date"] == today:
        raise Exception("FIP API rate limit reached for today, skipping call.")

    _call_data["count"] += 1
    _save_call_count(_call_data)

    # Extract query name for logging (first word after "query" or the operation name)
    query_name = query.strip().split("\n")[0].strip()
    station = variables.get("station") if variables else None
    print(f"[RF API call #{_call_data['count']} today] {query_name} station={station}")


    payload = {"query": query}
    if variables:
        payload["variables"] = variables

    resp = requests.post(RF_GRAPHQL_URL, json=payload, headers=_headers(), timeout=10)

    if resp.status_code == 403:
        try:
            body = resp.json()
            if "maximum number of calls" in body.get("message", ""):
                _rate_limited_until["date"] = today
                print("FIP API daily limit reached. Pausing calls until tomorrow.")
        except Exception:
            pass
        resp.raise_for_status()

    if not resp.ok:
        print(f"RF API error {resp.status_code}: {resp.text[:300]}")
        resp.raise_for_status()

    data = resp.json()
    if "errors" in data:
        print(f"GraphQL errors: {data['errors']}")

    return data

def get_stations(brand_id: str = "FIP") -> list[dict]:
    """One Radio France brand (FIP, FRANCEMUSIQUE...): the main station, then its webradios."""
    query = """
    {
      brands {
        id
        title
        webRadios {
          id
          title
        }
      }
    }
    """
    data = rf_query(query)
    brands = data.get("data", {}).get("brands", [])

    stations = []
    for brand in brands:
        if brand["id"] == brand_id:
            stations.append({"id": brand["id"], "title": brand["title"]})
            for wr in brand.get("webRadios") or []:
                stations.append({"id": wr["id"], "title": wr["title"]})
    return stations

def get_live_track(station_id: str) -> dict | None:
    data = rf_query(LIVE_QUERY, {"station": station_id})
    live = data.get("data", {}).get("live", {})
    song = live.get("song")
    if not song:
        print(f"DEBUG no song for {station_id}: {data}")
        return None
    track = song.get("track")
    if not track:
        return None
    return {
        "title":  (track.get("title") or "").strip(),
        "artist": (track.get("mainArtists") or [""])[0].strip(),
        "album":  track.get("albumTitle", ""),
        "ends_at": song.get("end"),  # Unix timestamp
        "starts_at": song.get("start"),  # add this
    }

def get_days_tracks(station_id: str, date) -> list[dict]:
    import datetime
    start_ts = int(datetime.datetime.combine(date, datetime.time.min).timestamp())
    end_ts   = int(datetime.datetime.combine(date, datetime.time.max).timestamp())

    data = rf_query(SONGS_QUERY, {
        "station": station_id,
        "start":   start_ts,
        "end":     end_ts,
    })

    items = data.get("data", {}).get("grid", []) or []

    songs = []
    seen  = set()
    for item in items:
        track = item.get("track")
        if not track:
            continue

        title  = (track.get("title") or "").strip()
        artists = track.get("mainArtists") or []
        artist  = artists[0].strip() if artists else ""

        if not title:
            continue

        key = (title.lower(), artist.lower())
        if key in seen:
            continue
        seen.add(key)

        songs.append({
            "title":  title,
            "artist": artist,
            "album":  track.get("albumTitle", ""),
        })

    return songs

def get_cached_live_track(station_id: str) -> dict | None:
    cached = cache.get(f"live:{station_id}")
    if cached:
        return cached
    # Nothing was playing a moment ago (talk, a whole concert): during those
    # the apps keep asking, and each answer would cost a Radio France call
    if cache.get(f"live-none:{station_id}"):
        return None
    # Cache miss — fetch directly (first load before poller has run)
    track = get_live_track(station_id)
    if not track:
        cache.set(f"live-none:{station_id}", True, ttl_seconds=NOTHING_PLAYING_TTL)
        return None
    # Keep it until the song ends, so asking again costs no Radio France call
    ttl = 60
    if track.get("ends_at"):
        ttl = max(int(track["ends_at"] - time.time()), 10)
    cache.set(f"live:{station_id}", track, ttl_seconds=ttl)
    return track


def record_heartbeat():
    _last_heartbeat["time"] = time.time()

def _poll_loop():
    last_checked_station = None
    next_check_time = 0

    while True:
        # Skip polling entirely if no app has pinged recently
        if time.time() - _last_heartbeat["time"] > IDLE_TIMEOUT:
            time.sleep(5)
            continue

        station_id = _active_station["id"]

        if not station_id:
            time.sleep(5)
            continue


        now = time.time()

        if station_id != last_checked_station:
            next_check_time = 0
            last_checked_station = station_id

        if now >= next_check_time:
            try:
                track = get_live_track(station_id)
                old = cache.get(f"live:{station_id}")
                # Same song: keep the cover and links that were already added
                if track and old and (old.get("title"), old.get("artist")) == (track["title"], track["artist"]):
                    track = {**old, **track}
                cache.set(f"live:{station_id}", track, ttl_seconds=None)
                if track and old and old.get("title") != track.get("title"):
                    cache.delete(f"enriched:{station_id}")
                    # Enrich the track being archived with Spotify data
                    try:
                        import spotify
                        info = spotify.get_track_info(old["title"], old["artist"])
                        old["spotify_status"] = "found" if info else "not_found"
                        if info:
                            old["image"]      = info["image"]
                            old["track_uri"]  = info["track_uri"]
                            old["artist_uri"] = info["artist_uri"]
                            old["album_uri"]  = info["album_uri"]
                            old["track_url"]  = info["track_url"]
                            old["artist_url"] = info["artist_url"]
                            old["album_url"]  = info["album_url"]
                    except Exception:
                        pass
                    _append_recent(station_id, old)

                if track and track.get("ends_at"):
                    next_check_time = track["ends_at"] + 2
                else:
                    next_check_time = now + 60

            except Exception as e:
                print(f"Poll error for {station_id}: {e}")
                next_check_time = now + 30

        time.sleep(2)

def start_polling():
    t = threading.Thread(target=_poll_loop, daemon=True)
    t.start()
    print("Polling started (active-station, event-driven mode).")

def set_active_station(station_id: str):
    _active_station["id"] = station_id
    _last_heartbeat["time"] = time.time()
