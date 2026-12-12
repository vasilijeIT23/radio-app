import { useRef, useState, useEffect } from "react"
import { useVolume } from "../hooks/useVolume"
import PlayerControls from "./PlayerControls"
import { STREAM_URLS } from "../radioFrance"

function AudioPlayer({ stationId }) {
  const audioRef          = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume]   = useVolume(0.8)

  // Before the effect below, so it never starts louder than the slider shows
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume, stationId])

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
    setVolume(parseFloat(e.target.value))
  }

  const streamUrl = STREAM_URLS[stationId]
  if (!streamUrl) return <PlayerControls disabled />

  return (
    <>
      <audio ref={audioRef} src={streamUrl} />
      <PlayerControls playing={playing} onToggle={toggle} volume={volume} onVolume={handleVolume} />
    </>
  )
}

export default AudioPlayer
