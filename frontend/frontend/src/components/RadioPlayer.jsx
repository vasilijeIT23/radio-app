import { useEffect } from "react"
import { setVolume, toggle, tune, usePlayer } from "../player"
import PlayerControls from "./PlayerControls"

// The play button and volume of a station page. Opening the page plays its
// station, unless that is playing already; leaving the page doesn't stop it.
// station: see player.js, or null while there is nothing to play
function RadioPlayer({ station, autoPlay = true }) {
  const player = usePlayer()

  // Nothing happens while it is the station playing, so a new object each time is fine
  useEffect(() => {
    if (station) tune(station, { autoPlay })
  }, [station, autoPlay])

  if (!station) return <PlayerControls disabled />

  const mine = player.station?.key === station.key
  return (
    <PlayerControls
      playing={mine && player.playing}
      onToggle={() => mine ? toggle() : tune(station)}
      volume={player.volume}
      onVolume={(e) => setVolume(parseFloat(e.target.value))}
    />
  )
}

export default RadioPlayer
