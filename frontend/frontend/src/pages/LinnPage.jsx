import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getLinnChannels, getLinnLive, getLinnRecent, getLinnRecentAll } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"
import { logoOf } from "../radios"

// Linn gives no song times, so there's nothing to schedule against — just ask
// on a fixed interval.
const LIVE_OPTIONS = { noTimingDelay: 20000, errorDelay: 20000 }

function LinnPage() {
  const navigate = useNavigate()
  const [channels, setChannels] = useState([])
  const [cid, setCid]           = useState(() => localStorage.getItem("lastLinnChan") || "LINN")

  useEffect(() => {
    getLinnChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  const channel = channels.find(c => c.id === cid)

  const { track, status } = useLiveTrack(cid, getLinnLive, LIVE_OPTIONS)
  const refreshKey = `${cid}|${songKey(track)}`
  const recent     = useRecent(cid, getLinnRecent, refreshKey)
  const lastPlayed = useLastPlayed(getLinnRecentAll, refreshKey)

  return (
    <PlayerLayout
      name="LINN"
      onBack={() => navigate("/")}
      label={LIVE_LABELS[status]}
      track={track}
      stream={channel ? {
        stream_url:  channel.stream_url,
        stream_type: channel.stream_type,
        live:        { id: cid, load: getLinnLive, options: LIVE_OPTIONS },
        logo:        logoOf("/linn"),
      } : null}
      stationId={cid}
      recent={recent}
      channels={{
        channels: channels.map(c => ({ id: c.id, title: c.name })),
        selected: cid,
        lastPlayed,
        onSelect: (id) => {
          setCid(id)
          localStorage.setItem("lastLinnChan", id)
        },
      }}
    />
  )
}

export default LinnPage
