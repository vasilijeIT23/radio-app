import { useState, useEffect } from "react"
import { useSearchParams } from "react-router-dom"
import { getSpotifyStatus, SPOTIFY_LOGIN_URL } from "../api"

// The server sends the browser back with ?spotify=... when login didn't work
const LOGIN_PROBLEMS = {
  denied: "Login cancelled",
  failed: "Login failed, try again",
}

function SpotifyConnect() {
  const [connected, setConnected] = useState(null)  // null = not known
  const [params] = useSearchParams()

  useEffect(() => {
    let active = true
    getSpotifyStatus()
      .then(res => { if (active) setConnected(res.data.connected) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  // Only speak up when there is something to do
  if (connected !== false) return null

  const problem = LOGIN_PROBLEMS[params.get("spotify")]

  return (
    <span className="spotify-status">
      {problem && <span className="spotify-problem">{problem}</span>}
      <a className="spotify-connect" href={SPOTIFY_LOGIN_URL}>Connect Spotify</a>
    </span>
  )
}

export default SpotifyConnect
