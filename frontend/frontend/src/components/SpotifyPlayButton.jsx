import { useState } from "react"
import { playOnSpotify } from "../api"
import { errorCode } from "../spotifyMessages"

const ERROR_LABELS = {
  not_found:      "Not on Spotify",
  no_device:      "No device",
  not_connected:  "Not connected",
  refused:        "Needs Premium",
  device_refused: "Device refused",
}

function SpotifyPlayButton({ track }) {
  const [status, setStatus] = useState(null)
  const [errorLabel, setErrorLabel] = useState("")

  const handle = async () => {
    setStatus("loading")
    try {
      await playOnSpotify(track.title, track.artist)
      setStatus("playing")
      setTimeout(() => setStatus(null), 3000)
    } catch (err) {
      setErrorLabel(ERROR_LABELS[errorCode(err)] || "Spotify error")
      setStatus("error")
      setTimeout(() => setStatus(null), 3000)
    }
  }

  return (
    <button className="save-btn" onClick={handle} disabled={!track || status === "loading"}>
      {status === "loading" ? "..."
        : status === "playing" ? "▶ Playing"
        : status === "error"   ? errorLabel
        : "▶ Play on Spotify"}
    </button>
  )
}

export default SpotifyPlayButton
