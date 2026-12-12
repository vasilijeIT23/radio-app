import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getSomaChannels, getSomaLive, getSomaRecent, getSomaRecentAll } from "../api"
import PlayerControls from "../components/PlayerControls"
import PlayerLayout from "../components/PlayerLayout"
import StreamPlayer from "../components/StreamPlayer"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"

const FIRST_CHANNEL = "groovesalad"
// SomaFM gives when a song started but not its length; the server adds the
// length from Spotify, and without it the song is checked every 20 s
const LIVE_OPTIONS = { pastEndDelay: 5000 }

function SomaPage() {
  const navigate = useNavigate()
  const [channels, setChannels] = useState([])
  const [cid, setCid]           = useState(() => localStorage.getItem("lastSomaChan") || FIRST_CHANNEL)

  useEffect(() => {
    getSomaChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  const channel = channels.find(c => c.id === cid)

  const { track, status } = useLiveTrack(cid, getSomaLive, LIVE_OPTIONS)
  const refreshKey = `${cid}|${songKey(track)}`
  const recent     = useRecent(cid, getSomaRecent, refreshKey)
  const lastPlayed = useLastPlayed(getSomaRecentAll, refreshKey)

  return (
    <PlayerLayout
      name="SomaFM"
      onBack={() => navigate("/")}
      label={LIVE_LABELS[status]}
      track={track}
      player={channel
        ? <StreamPlayer key={channel.id} station={channel} autoPlay />
        : <PlayerControls disabled />}
      stationId={`SOMA_${cid}`}
      recent={recent}
      channels={{
        channels: channels.map(c => ({ id: c.id, title: c.title })),
        selected: cid,
        lastPlayed,
        onSelect: (id) => {
          setCid(id)
          localStorage.setItem("lastSomaChan", id)
        },
      }}
    />
  )
}

export default SomaPage
