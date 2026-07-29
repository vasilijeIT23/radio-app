import os
import spotipy
from spotipy.oauth2 import SpotifyOAuth
from dotenv import load_dotenv
import json
from urllib.parse import quote
import requests


DATA_DIR = os.getenv("DATA_DIR", ".")

DEFAULTS_FILE = os.path.join(DATA_DIR, "station_defaults.json")
SPOTIFY_CACHE = os.path.join(DATA_DIR, ".spotify_cache")

SCOPE = "playlist-modify-public playlist-modify-private playlist-read-private user-modify-playback-state user-read-playback-state"

load_dotenv()

def get_auth_manager():
    return SpotifyOAuth(
        client_id=os.getenv("SPOTIFY_CLIENT_ID"),
        client_secret=os.getenv("SPOTIFY_CLIENT_SECRET"),
        redirect_uri=os.getenv("SPOTIFY_REDIRECT_URI"),
        scope=SCOPE,
        cache_path=SPOTIFY_CACHE,  # stores tokens locally
        show_dialog=True,
    )

    
def get_client() -> spotipy.Spotify:
    return spotipy.Spotify(auth_manager=get_auth_manager())

def get_login_url() -> str:
    return get_auth_manager().get_authorize_url()

def handle_callback(code: str):
    auth_manager = get_auth_manager()
    auth_manager.get_access_token(code)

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

def get_user_playlists() -> list[dict] | None:
    sp = get_client()
    playlists = sp.current_user_playlists()
    clean = [{"id": item["id"], "name": item["name"]} for item in playlists["items"]]
    if not clean:
        return None
    return clean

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