import { useRef, useState, useEffect } from "react"
import { useVolume } from "../hooks/useVolume"
import PlayerControls from "./PlayerControls"

const BUFFER_DELAY_S = 15  // HLS only: sit 15s behind live so the card
                           // updates before you hear the song

const ignore = () => {}

function StreamPlayer({ station, onPlayingChange = ignore, autoPlay = false }) {
  const audioRef = useRef(null)
  const hlsRef   = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume]   = useVolume(0.5)

  // Before the effects below, so it never starts louder than the slider shows
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  // Kept in a ref so effects never need it as a dependency — the parent
  // redefines this callback every render, and depending on it directly
  // makes the autoplay effect re-fire in a loop.
  const onPlayingChangeRef = useRef(onPlayingChange)

  useEffect(() => {
    onPlayingChangeRef.current = onPlayingChange
  })

  useEffect(() => {
    if (!audioRef.current) return

    if (station.stream_type === "hls") {
      import("hls.js").then(({ default: Hls }) => {
        if (Hls.isSupported() && audioRef.current) {
          const hls = new Hls()
          hls.loadSource(station.stream_url)
          hls.attachMedia(audioRef.current)
          hlsRef.current = hls
        } else if (audioRef.current?.canPlayType("application/vnd.apple.mpegurl")) {
          audioRef.current.src = station.stream_url
        }
      })
    } else {
      audioRef.current.src = station.stream_url
    }

    const audio = audioRef.current

    return () => {
      hlsRef.current?.destroy()
      hlsRef.current = null
      audio?.pause()
      // Tell the page playback ended, so leaving the page stops recognition
      // the same way pressing pause does.
      onPlayingChangeRef.current(false)
    }
  }, [station.stream_url, station.stream_type])

  useEffect(() => {
    if (!autoPlay || !audioRef.current) return

    // Browsers block autoplay until the user has interacted with the page,
    // so this can legitimately reject — fall back to the paused state and
    // let them press play.
    const attempt = audioRef.current.play()
    if (attempt?.catch) {
      attempt
        .then(() => {
          setPlaying(true)
          onPlayingChangeRef.current(true)
        })
        .catch(() => {
          setPlaying(false)
          onPlayingChangeRef.current(false)
        })
    }
  }, [autoPlay, station.stream_url])

  const toggle = () => {
    if (!audioRef.current) return

    if (playing) {
      audioRef.current.pause()
      setPlaying(false)
      onPlayingChangeRef.current(false)
      return
    }

    if (station.stream_type === "hls") {
      const duration = audioRef.current.duration
      if (duration && isFinite(duration)) {
        audioRef.current.currentTime = Math.max(duration - BUFFER_DELAY_S, 0)
      }
    }
    audioRef.current.play()
    setPlaying(true)
    onPlayingChangeRef.current(true)
  }

  const handleVolume = (e) => {
    setVolume(parseFloat(e.target.value))
  }

  return (
    <>
      <audio ref={audioRef} preload="auto" />
      <PlayerControls playing={playing} onToggle={toggle} volume={volume} onVolume={handleVolume} />
    </>
  )
}

export default StreamPlayer