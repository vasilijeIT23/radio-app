import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { getCustomStations, getCustomRecent } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import { songKey } from "../hooks/useLiveTrack"
import { useRecent } from "../hooks/useHistory"
import { stationLogo } from "../radios"
import { RECOGNITION_LABELS, useRecognition } from "../recognizer"

// A station of the server's stations.json. Its songs are found by listening
// to it while it plays (recognizer.js), so it waits for play to be pressed.
function StationPage() {
  const { stationId } = useParams()
  const navigate = useNavigate()

  const [station, setStation] = useState(null)
  const [problem, setProblem] = useState(null)   // why the station can't be shown
  const { status, track } = useRecognition(stationId)
  const recent = useRecent(stationId, getCustomRecent, songKey(track))

  useEffect(() => {
    getCustomStations()
      .then(res => {
        const found = res.data.find(s => s.id === stationId) || null
        setStation(found)
        setProblem(found ? null : "Station not found")
      })
      .catch(() => setProblem("Couldn't load the station"))
  }, [stationId])

  if (!station) {
    return (
      <div className="screen">
        <div className="scroll">
          <div className="app station single">
            <header className="top">
              <button className="back-btn" onClick={() => navigate("/")}>← Back</button>
            </header>
            <p className="page-note">{problem || "Loading station…"}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <PlayerLayout
      name={station.name}
      onBack={() => navigate("/")}
      label={RECOGNITION_LABELS[status]}
      track={track}
      stream={{
        stream_url:  station.stream_url,
        stream_type: station.stream_type,
        recognize:   station.id,
        logo:        stationLogo(station.id),
      }}
      autoPlay={false}
      stationId={stationId}
      recent={recent}
    />
  )
}

export default StationPage
