import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { getSomaChannels, getSomaLive, getSomaRecent, getSomaRecentAll } from "../api"
import PlayerLayout from "../components/PlayerLayout"
import { useLiveTrack, songKey, LIVE_LABELS } from "../hooks/useLiveTrack"
import { useRecent, useLastPlayed } from "../hooks/useHistory"
import { logoOf } from "../radios"

const FIRST_CHANNEL = "groovesalad"
// SomaFM gives when a song started but not its length; the server adds the
// length from Spotify, and without it the song is checked every 20 s
const LIVE_OPTIONS = { pastEndDelay: 5000 }

const GENRE_LABELS = { hiphop: "Hip-hop", bossanova: "Bossa nova" }
const genreLabel = (g) => GENRE_LABELS[g] || g.charAt(0).toUpperCase() + g.slice(1)

// The genres of the stations, the ones with most stations first
function genresOf(channels) {
  const count = {}
  for (const c of channels) for (const g of c.genres || []) count[g] = (count[g] || 0) + 1
  return Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b))
}

function SomaPage() {
  const navigate = useNavigate()
  const [channels, setChannels] = useState([])
  const [cid, setCid]           = useState(() => localStorage.getItem("lastSomaChan") || FIRST_CHANNEL)
  const [picked, setPicked]     = useState(() => localStorage.getItem("lastSomaGenre"))

  useEffect(() => {
    getSomaChannels().then(res => setChannels(res.data)).catch(() => {})
  }, [])

  const genres = useMemo(() => genresOf(channels), [channels])
  // A genre remembered from before that no station has any more means all
  const genre  = genres.includes(picked) ? picked : null
  const shown  = genre ? channels.filter(c => c.genres?.includes(genre)) : channels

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
      stream={channel ? {
        stream_url:  channel.stream_url,
        stream_type: channel.stream_type,
        live:        { id: cid, load: getSomaLive, options: LIVE_OPTIONS },
        logo:        logoOf("/somafm"),
      } : null}
      stationId={`SOMA_${cid}`}
      recent={recent}
      channels={{
        channels: shown.map(c => ({ id: c.id, title: c.title })),
        selected: cid,
        lastPlayed,
        onSelect: (id) => {
          setCid(id)
          localStorage.setItem("lastSomaChan", id)
        },
      }}
      filter={genres.length ? {
        label: "genres",
        options: [{ value: null, label: "All" }, ...genres.map(g => ({ value: g, label: genreLabel(g) }))],
        selected: genre,
        onSelect: (g) => {
          setPicked(g)
          if (g) localStorage.setItem("lastSomaGenre", g)
          else localStorage.removeItem("lastSomaGenre")
        },
      } : undefined}
    />
  )
}

export default SomaPage
