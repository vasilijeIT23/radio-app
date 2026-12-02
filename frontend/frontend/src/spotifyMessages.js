// Why a song has no Spotify data. The server sends spotify_status so a login
// problem or an outage isn't mistaken for a song that isn't on Spotify.
// Songs in the history may have no status: then we don't know, so say nothing.
export function spotifyLabel(track) {
  if (!track) return null
  switch (track.spotify_status) {
    case "found":         return null
    case "not_found":     return "Not on Spotify"
    case "not_connected": return "Spotify not connected"
    case "error":         return "Spotify unavailable"
    default:              return null
  }
}

// The server's error code for a failed request, if it sent one.
export const errorCode = (err) => err?.response?.data?.code
