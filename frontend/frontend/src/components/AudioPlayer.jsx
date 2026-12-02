import { useRef, useState, useEffect } from "react"
import { useVolume } from "../hooks/useVolume"
import PlayerControls from "./PlayerControls"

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
  FIP_SACREFRANCAIS:  "https://icecast.radiofrance.fr/fipsacrefrancais-midfi.mp3",
}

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
