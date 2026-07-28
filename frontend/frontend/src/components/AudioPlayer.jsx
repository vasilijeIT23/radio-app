import { useRef, useState, useEffect } from "react"

const STREAM_URLS = {
  FIP:                "https://icecast.radiofrance.fr/fip-midfi.mp3",
  FIP_ROCK:           "https://icecast.radiofrance.fr/fiprock-midfi.mp3",
  FIP_JAZZ:           "https://icecast.radiofrance.fr/fipjazz-midfi.mp3",
  FIP_GROOVE:         "https://icecast.radiofrance.fr/fipgroove-midfi.mp3",
  FIP_WORLD:          "https://icecast.radiofrance.fr/fipworld-midfi.mp3",
  FIP_REGGAE:         "https://icecast.radiofrance.fr/fipreggae-midfi.mp3",
  FIP_ELECTRO:        "https://icecast.radiofrance.fr/fipelectro-midfi.mp3",
  FIP_METAL:          "https://icecast.radiofrance.fr/fipmetal-midfi.mp3",
  FIP_POP:            "https://icecast.radiofrance.fr/fippop-midfi.mp3",
  FIP_HIP_HOP:        "https://icecast.radiofrance.fr/fiphiphop-midfi.mp3",
  FIP_CULTES:         "https://icecast.radiofrance.fr/fipcultes-midfi.mp3",
  FIP_NOUVEAUTES:     "https://icecast.radiofrance.fr/fipnouveautes-midfi.mp3",
  FIP_SACRE_FRANCAIS: "https://icecast.radiofrance.fr/fipsacrefrancais-midfi.mp3",
}

function AudioPlayer({ stationId }) {
  const audioRef          = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume]   = useState(0.8)

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.load()
      audioRef.current.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false))  // autoplay may be blocked on first load
    }
  }, [stationId])

  const toggle = () => {
    if (!audioRef.current) return
    if (playing) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setPlaying(!playing)
  }

  const handleVolume = (e) => {
    const val = parseFloat(e.target.value)
    setVolume(val)
    if (audioRef.current) audioRef.current.volume = val
  }

  const volumeIcon = volume === 0 ? "🔇" : volume < 0.4 ? "🔈" : volume < 0.7 ? "🔉" : "🔊"

  const streamUrl = STREAM_URLS[stationId]
  if (!streamUrl) return null

  return (
    <div style={{ width: "100%" }}>
      <audio ref={audioRef} src={streamUrl} />
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button className="play-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? "⏸" : "▶"}
        </button>
        <div className="volume-control">
          <span className="volume-icon">{volumeIcon}</span>
          <input
            type="range"
            className="volume-slider"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolume}
          />
        </div>
      </div>
    </div>
  )
}

export default AudioPlayer
