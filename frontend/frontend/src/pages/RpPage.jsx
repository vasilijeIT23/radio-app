import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getRpChannels, getRpLive, getRpRecent, getRpRecentAll } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"
import { logoOf } from "../radios"

const LIVE_OPTIONS = { pastEndDelay: 5000 }

function RpPage() {
  const navigate = useNavigate()
  const [channels, setChannels] = useState([])
  const [chan, setChan]         = useState(() => localStorage.getItem("lastRpChan") || "3")

  useEffect(() => {
    getRpChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  const channel = channels.find(c => String(c.chan) === chan)

  const { track, status } = useLiveTrack(chan, getRpLive, LIVE_OPTIONS)
  const refreshKey = `${chan}|${songKey(track)}`
  const recent     = useRecent(chan, getRpRecent, refreshKey)
  const lastPlayed = useLastPlayed(getRpRecentAll, refreshKey)

  return (
    <PlayerLayout
      name="RP"
      onBack={() => navigate("/")}
      label={LIVE_LABELS[status]}
      track={track}
      stream={channel ? {
        stream_url: channel.stream_url,
        live:       { id: chan, load: getRpLive, options: LIVE_OPTIONS },
        logo:       logoOf("/rp"),
      } : null}
      stationId={`RP_${chan}`}
      recent={recent}
      channels={{
        channels: channels.map(c => ({ id: String(c.chan), title: c.title })),
        selected: chan,
        lastPlayed,
        onSelect: (id) => {
          setChan(id)
          localStorage.setItem("lastRpChan", id)
        },
      }}
    />
  )
}

export default RpPage
