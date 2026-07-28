import { useState } from "react"
import { playOnSpotify } from "../api"

function SpotifyPlayButton({ track }) {
  const [status, setStatus] = useState(null)

  const handle = async () => {
    setStatus("loading")
    try {
      await playOnSpotify(track.title, track.artist)
      setStatus("playing")
      setTimeout(() => setStatus(null), 3000)
    } catch {
      setStatus("error")
      setTimeout(() => setStatus(null), 3000)
    }
  }

  return (
    <button className="save-btn" onClick={handle} disabled={status === "loading"}>
      {status === "loading" ? "..."
        : status === "playing" ? "▶ Playing"
        : status === "error"   ? "No device"
        : "▶ Play on Spotify"}
    </button>
  )
}

export default SpotifyPlayButton
