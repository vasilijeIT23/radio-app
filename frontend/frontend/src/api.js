import axios from "axios"

const api = axios.create({
  baseURL: "",  // Flask backend
})

// brand: a Radio France brand, e.g. "FIP" or "FRANCEMUSIQUE"
export const getStations    = (brand) => api.get("/api/stations", { params: { brand } })
export const getLiveTrack   = (stationId) => api.get(`/api/live/${stationId}`)
export const getPlaylists   = () => api.get("/api/spotify/playlists")
export const saveTrack      = (title, artist, playlistId) => api.post("/api/spotify/save", { title, artist, playlist_id: playlistId })
export const getSpotifyStatus = () => api.get("/api/spotify/status")
// A page the browser is sent to, not a request: Spotify shows its own login
export const SPOTIFY_LOGIN_URL = "/api/spotify/login"
export const getDefaults    = () => api.get("/api/spotify/defaults")
export const setDefault     = (stationId, playlistId) => api.post("/api/spotify/defaults", { station_id: stationId, playlist_id: playlistId })
export const playOnSpotify = (title, artist) => api.post("/api/spotify/play", { title, artist })
export const setActiveStation = (stationId) => api.post("/api/active", { station_id: stationId })
export const sendHeartbeat = () => api.post("/api/heartbeat")
export const getRecentAll = () => api.get("/api/recent-all")
export const getBeogradRecent  = () => api.get("/api/beograd/recent")
export const recognizeBeograd  = () => api.post("/api/beograd/recognize")
export const getRecentTracks   = (stationId) => api.get(`/api/recent/${stationId}`)
export const getLyrics = (title, artist) =>
  api.get("/api/lyrics", { params: { title, artist } })
export const getCustomStations = () => api.get("/api/custom-stations")
export const recognizeCustom   = (stationId) => api.post(`/api/custom/${stationId}/recognize`)
export const getCustomRecent   = (stationId) => api.get(`/api/custom/${stationId}/recent`)
export const getRpChannels  = () => api.get("/api/rp/channels")
export const getRpLive      = (chan) => api.get(`/api/rp/live/${chan}`)
export const getRpRecent    = (chan) => api.get(`/api/rp/recent/${chan}`)
export const getRpRecentAll = () => api.get("/api/rp/recent-all")

// One song's Spotify cover and links, asked for when its card comes into view
export const lookupSpotify = (title, artist) =>
  api.get("/api/spotify/lookup", { params: { title, artist } })
export const getSomaChannels  = () => api.get("/api/soma/channels")
export const getSomaLive      = (cid) => api.get(`/api/soma/live/${cid}`)
export const getSomaRecent    = (cid) => api.get(`/api/soma/recent/${cid}`)
export const getSomaRecentAll = () => api.get("/api/soma/recent-all")

export const getLinnChannels  = () => api.get("/api/linn/channels")
export const getLinnLive      = (cid) => api.get(`/api/linn/live/${cid}`)
export const getLinnRecent    = (cid) => api.get(`/api/linn/recent/${cid}`)
export const getLinnRecentAll = () => api.get("/api/linn/recent-all")

// Liked songs: kept by the server, and put in the Spotify playlist picked for them
export const getLikes   = () => api.get("/api/likes")
export const likeSong   = (song) => api.post("/api/likes", song)
export const unlikeSong = (id) => api.post("/api/likes/remove", { id })
export const setLikesPlaylist = (playlistId, name) => api.post("/api/likes/playlist", { playlist_id: playlistId, name })
export const syncLikes  = () => api.post("/api/likes/sync")
// From the top, or starting at one liked song
export const playLikes  = (trackUri) => api.post("/api/likes/play", { track_uri: trackUri })
