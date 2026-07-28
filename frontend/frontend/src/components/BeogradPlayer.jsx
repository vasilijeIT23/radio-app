import { useRef, useState, useEffect } from "react"

const STREAM_URL = "https://rtsradio-live.morescreens.com/RTS_2_004/playlist.m3u8"
const BUFFER_DELAY = 15000  // 15 seconds

function BeogradPlayer() {
  const audioRef            = useRef(null)
  const hlsRef              = useRef(null)
  const [playing, setPlaying]     = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [volume, setVolume]       = useState(0.8)

  useEffect(() => {
    // Dynamically load hls.js
    import("hls.js").then(({ default: Hls }) => {
      if (Hls.isSupported() && audioRef.current) {
        const hls = new Hls()
        hls.loadSource(STREAM_URL)
        hls.attachMedia(audioRef.current)
        hlsRef.current = hls
      }
      // Safari supports HLS natively
      else if (audioRef.current?.canPlayType("application/vnd.apple.mpegurl")) {
        audioRef.current.src = STREAM_URL
      }
    })

    return () => {
      hlsRef.current?.destroy()
    }
  }, [])

const toggle = () => {
  if (!audioRef.current) return
  if (playing) {
    audioRef.current.pause()
    setPlaying(false)
  } else {
    // Seek to live edge minus 15s
    const duration = audioRef.current.duration
    if (duration && isFinite(duration)) {
      audioRef.current.currentTime = Math.max(duration - 15, 0)
    }
    audioRef.current.play()
    setPlaying(true)
  }
}

  const handleVolume = (e) => {
    const val = parseFloat(e.target.value)
    setVolume(val)
    if (audioRef.current) audioRef.current.volume = val
  }

  const volumeIcon = volume === 0 ? "🔇" : volume < 0.4 ? "🔈" : volume < 0.7 ? "🔉" : "🔊"

  return (
    <div style={{ width: "100%", marginBottom: "1rem" }}>
      <audio ref={audioRef} preload="auto" />
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          className="play-btn"
          onClick={toggle}
          disabled={buffering}
          aria-label={playing ? "Pause" : "Play"}
        >
          <span style={{ marginLeft: playing ? "0px" : "2px" }}>
            {buffering ? "⏳" : playing ? "⏸" : "▶"}
          </span>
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
      {buffering && (
        <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", color: "var(--text-dim)", marginTop: "0.5rem", letterSpacing: "0.08em" }}>
          Buffering 15s delay...
        </p>
      )}
    </div>
  )
}

export default BeogradPlayer
