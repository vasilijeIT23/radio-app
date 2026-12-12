import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getStations, getLiveTrack, getRecentAll, getRecentTracks, setActiveStation, sendHeartbeat } from "../api"
import AudioPlayer from "../components/AudioPlayer"
import PlayerLayout from "../components/PlayerLayout"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"

const LIVE_OPTIONS = { noTimingDelay: 60000, keepLast: true }

function FipPage() {
  const navigate = useNavigate()
  const [stations, setStations] = useState([])
  const [station, setStation]   = useState(
    () => localStorage.getItem("lastStation") || "FIP_CULTES"
  )

  const { track, status } = useLiveTrack(station, getLiveTrack, LIVE_OPTIONS)
  const refreshKey = `${station}|${songKey(track)}`
  const recent     = useRecent(station, getRecentTracks, refreshKey, 30000)
  const lastPlayed = useLastPlayed(getRecentAll, refreshKey)

  useEffect(() => {
    const beat = () => sendHeartbeat().catch(() => {})
    beat()  // immediate
    const interval = setInterval(beat, 30000)  // every 30s
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    getStations().then(res => setStations(res.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setActiveStation(station).catch(() => {})
  }, [station])

  return (
    <PlayerLayout
      name="FIP"
      onBack={() => navigate("/")}
      label={LIVE_LABELS[status]}
      track={track}
      player={<AudioPlayer stationId={station} />}
      stationId={station}
      recent={recent}
      channels={{
        channels: stations,
        selected: station,
        lastPlayed,
        onSelect: (id) => {
          setStation(id)
          localStorage.setItem("lastStation", id)
        },
      }}
    />
  )
}

export default FipPage
