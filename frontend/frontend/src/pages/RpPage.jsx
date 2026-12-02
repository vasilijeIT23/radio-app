import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getRpChannels, getRpLive, getRpRecent, getRpRecentAll } from "../api"
import PlayerControls from "../components/PlayerControls"
import PlayerLayout from "../components/PlayerLayout"
import StreamPlayer from "../components/StreamPlayer"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"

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
      player={channel
        ? <StreamPlayer key={channel.chan} station={channel} autoPlay />
        : <PlayerControls disabled />}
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
