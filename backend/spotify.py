import os
import spotipy
from spotipy.exceptions import SpotifyException
from spotipy.oauth2 import SpotifyOAuth, SpotifyOauthError
import threading
from dotenv import load_dotenv
import json
from urllib.parse import quote
import requests


DATA_DIR = os.getenv("DATA_DIR", ".")

DEFAULTS_FILE = os.path.join(DATA_DIR, "station_defaults.json")
SPOTIFY_CACHE = os.path.join(DATA_DIR, ".spotify_cache")

SCOPE = "playlist-modify-public playlist-modify-private playlist-read-private user-modify-playback-state user-read-playback-state"

load_dotenv()


# spotipy rewrites the login file in place, so two requests refreshing at once
# can read it half-written or leave it broken.
_token_lock = threading.RLock()


class NotConnectedError(Exception):
    """No usable Spotify login is stored — the user has to log in (again)."""


def get_auth_manager():
    return SpotifyOAuth(
        client_id=os.getenv("SPOTIFY_CLIENT_ID"),
        client_secret=os.getenv("SPOTIFY_CLIENT_SECRET"),
        redirect_uri=os.getenv("SPOTIFY_REDIRECT_URI"),
        scope=SCOPE,
        cache_path=SPOTIFY_CACHE,  # stores tokens locally
        show_dialog=True,
        requests_timeout=5,
    )

    
def _get_valid_token() -> str:
    """
    Read the stored login, refreshing it if it has expired.

    spotipy's own get_access_token() falls back to opening a browser and
    waiting for input when no login is stored. On a server that hangs or
    crashes the request, so check the stored login ourselves and raise
    NotConnectedError instead.
    """
    auth_manager = get_auth_manager()
    try:
        with _token_lock:
            token_info = auth_manager.validate_token(
                auth_manager.cache_handler.get_cached_token()
            )
    except SpotifyOauthError as e:
        # invalid_grant = the login was revoked. Anything else (wrong client
        # secret, Spotify down) would not be fixed by logging in again.
        if e.error == "invalid_grant":
            raise NotConnectedError("Spotify login was revoked") from e
        raise
    if not token_info:
        raise NotConnectedError("No Spotify login stored")
    return token_info["access_token"]


def _expire_token(access_token: str):
    """Spotify rejected this token early: make the next read refresh it."""
    with _token_lock:
        handler = get_auth_manager().cache_handler
        token_info = handler.get_cached_token()
        if token_info and token_info["access_token"] == access_token:
            token_info["expires_at"] = 0
            handler.save_token_to_cache(token_info)


class _Client(spotipy.Spotify):
    """Refreshes once if Spotify rejects a token that hasn't expired yet."""

    def _internal_call(self, *args, **kwargs):
        try:
            return super()._internal_call(*args, **kwargs)
        except SpotifyException as e:
            if e.http_status != 401:
                raise
        _expire_token(self._auth)
        self._auth = _get_valid_token()   # NotConnectedError if it was revoked
        try:
            return super()._internal_call(*args, **kwargs)
        except SpotifyException as e:
            if e.http_status == 401:
                raise NotConnectedError("Spotify rejected the login") from e
            raise


def get_client() -> spotipy.Spotify:
    return _Client(auth=_get_valid_token())

def is_connected() -> bool:
    try:
        _get_valid_token()
        return True
    except NotConnectedError:
        return False

def get_login_url() -> str:
    return get_auth_manager().get_authorize_url()

def handle_callback(code: str):
    auth_manager = get_auth_manager()
    # check_cache=False: otherwise spotipy tries the old stored login first
    # and never uses the new code — so a revoked login could not be replaced.
    with _token_lock:
        token = auth_manager.get_access_token(code, as_dict=False, check_cache=False)
        # spotipy only logs a warning when it can't write the file
        stored = auth_manager.cache_handler.get_cached_token()
    if not stored or stored["access_token"] != token:
        raise RuntimeError(f"Could not save the Spotify login to {SPOTIFY_CACHE}")

def save_track_to_playlist(playlist_id: str, track_title: str, track_artist: str) -> bool:
    sp = get_client()

    # Search for the track
    results = sp.search(q=f"track:{track_title} artist:{track_artist}", type="track", limit=1)
    items = results["tracks"]["items"]

    if not items:
        # Fallback to broader search
        results = sp.search(q=f"{track_title} {track_artist}", type="track", limit=1)
        items = results["tracks"]["items"]

    if not items:
        return False  # not found on Spotify

    uri = items[0]["uri"]
    sp.playlist_add_items(playlist_id, [uri])
    return True

def get_defaults() -> dict:
    try:
        with open(DEFAULTS_FILE) as f:
            return json.load(f)
    except FileNotFoundError:
        return {}

def set_default(station_id: str, playlist_id: str):
    defaults = get_defaults()
    defaults[station_id] = playlist_id
    with open(DEFAULTS_FILE, "w") as f:
        json.dump(defaults, f)

def get_default_playlist(station_id: str) -> str | None:
    return get_defaults().get(station_id)

def get_user_playlists() -> list[dict]:
    sp = get_client()
    playlists = sp.current_user_playlists()
    return [{"id": item["id"], "name": item["name"]} for item in playlists["items"]]

def get_track_info(title: str, artist: str) -> dict | None:
    sp = get_client()
    for query in [
        f'track:"{title}" artist:"{artist}"',
        f"{title} {artist}",
    ]:
        results = sp.search(q=query, type="track", limit=1)
        items = results["tracks"]["items"]
        if items:
            result = items[0]  # renamed from track to result
            images = result["album"]["images"]
            return {
                "spotify_uri": result["uri"],
                "image":       images[0]["url"] if images else None,
                "track_url":   result["external_urls"]["spotify"],
                "artist_url":  result["artists"][0]["external_urls"]["spotify"] if result["artists"] else None,
                "album_url":   result["album"]["external_urls"]["spotify"],
                "album_name":  result["album"].get("name"),
                "track_uri":   result["uri"],
                "artist_uri":  result["artists"][0]["uri"] if result["artists"] else None,
                "album_uri":   result["album"]["uri"],
                "duration_ms": result.get("duration_ms"),
            }
    return None

if __name__ == "__main__":
    sp = get_client()
    print("Logged in as:", sp.me()["display_name"])

    print("\nYour playlists:")
    for pl in get_user_playlists():
        print(f"  {pl['id']} — {pl['name']}")