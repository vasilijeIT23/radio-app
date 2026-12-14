import { useNavigate } from "react-router-dom"
import { useLiveTrack, LIVE_LABELS } from "../hooks/useLiveTrack"
import { setVolume, toggle, usePlayer } from "../player"
import { RECOGNITION_LABELS, useRecognition } from "../recognizer"
import PlayerControls from "./PlayerControls"
import RadioLogo from "./RadioLogo"

const NO_LIVE = {}

// At the bottom of the home page: the station playing and its song. It opens
// the station's page; the button plays and pauses it. Bigger screens also get
// the volume.
function NowPlayingBar() {
  const { station, playing, volume, seen } = usePlayer()
  if (!station) return null
  return <Bar station={station} playing={playing} volume={volume} seen={seen} />
}

function Bar({ station, playing, volume, seen }) {
  const navigate = useNavigate()
  const live  = station.live || NO_LIVE
  const asked = useLiveTrack(live.id ?? null, live.load, live.options)
  const heard = useRecognition(station.recognize)

  // Until the first answer, the song the station's page showed
  const { track, label } = station.recognize
    ? { track: heard.track, label: RECOGNITION_LABELS[heard.status] }
    : { track: asked.status === "loading" ? seen : asked.track, label: LIVE_LABELS[asked.status] }

  return (
    <div className="now-bar">
      <button className="now-bar-open" onClick={() => navigate(station.page)}>
        <span className="now-bar-cover">
          {track?.image ? <img src={track.image} alt="" /> : <RadioLogo logo={station.logo} name={station.name} />}
        </span>
        <span className="now-bar-text">
          <span className="now-bar-station">{station.name}</span>
          {track
            ? <>
                <span className="now-bar-title">{track.title}</span>
                <span className="now-bar-artist">{track.artist}</span>
              </>
            : <span className="now-bar-label">{label}</span>}
        </span>
      </button>
      <div className="now-bar-player">
        <PlayerControls
          playing={playing}
          onToggle={toggle}
          volume={volume}
          onVolume={(e) => setVolume(parseFloat(e.target.value))}
        />
      </div>
    </div>
  )
}

export default NowPlayingBar
