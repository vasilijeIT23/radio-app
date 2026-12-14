import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getStations, getLiveTrack, getRecentAll, getRecentTracks, setActiveStation, sendHeartbeat } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"
import { logoOf } from "../radios"

const LIVE_OPTIONS = { noTimingDelay: 60000, keepLast: true }

// One Radio France brand (FIP, France Musique): its channels and player.
// brand comes from radioFrance.js.
function RadioFrancePage({ brand }) {
  const navigate = useNavigate()
  const [stations, setStations] = useState([])
  const [station, setStation]   = useState(
    () => localStorage.getItem(brand.lastKey) || brand.firstStation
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
    // Only channels we have a stream for can be played
    getStations(brand.id)
      .then(res => setStations(res.data.filter(s => brand.streams[s.id])))
      .catch(() => {})
  }, [brand])

  useEffect(() => {
    setActiveStation(station).catch(() => {})
  }, [station])

  const streamUrl = brand.streams[station]

  return (
    <PlayerLayout
      name={brand.name}
      onBack={() => navigate("/")}
      label={LIVE_LABELS[status]}
      track={track}
      stream={streamUrl ? {
        stream_url: streamUrl,
        live:       { id: station, load: getLiveTrack, options: LIVE_OPTIONS },
        logo:       logoOf(brand.path),
        volume:     0.8,
        heartbeat:  true,
      } : null}
      stationId={station}
      recent={recent}
      channels={{
        channels: stations,
        selected: station,
        lastPlayed,
        onSelect: (id) => {
          setStation(id)
          localStorage.setItem(brand.lastKey, id)
        },
      }}
    />
  )
}

export default RadioFrancePage
