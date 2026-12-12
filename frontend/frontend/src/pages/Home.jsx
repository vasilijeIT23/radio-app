import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getCustomStations, getRecentAll } from "../api"
import Cover from "../components/Cover"
import LikedTile from "../components/LikedTile"
import SpotifyConnect from "../components/SpotifyConnect"
import { useLikes } from "../hooks/useLikes"
import { FIP, FRANCE_MUSIQUE } from "../radioFrance"

const GROUPS = [
  { path: FIP.path,            name: FIP.name,            prefix: FIP.id,            lastKey: FIP.lastKey,            toId: (v) => v },
  { path: FRANCE_MUSIQUE.path, name: FRANCE_MUSIQUE.name, prefix: FRANCE_MUSIQUE.id, lastKey: FRANCE_MUSIQUE.lastKey, toId: (v) => v },
  { path: "/rp",               name: "Radio Paradise",    prefix: "RP_",             lastKey: "lastRpChan",           toId: (v) => `RP_${v}` },
  { path: "/somafm",           name: "SomaFM",            prefix: "SOMA_",           lastKey: "lastSomaChan",         toId: (v) => `SOMA_${v}` },
  { path: "/linn",             name: "Linn",              prefix: "LINN",            lastKey: "lastLinnChan",         toId: (v) => v },
]

// A group card covers many channels: show the channel last listened to here,
// otherwise whichever channel has the newest song (Linn songs have no time).
function lastSongOfGroup(group, recent) {
  const last = localStorage.getItem(group.lastKey)
  if (last && recent[group.toId(last)]) return recent[group.toId(last)]

  return Object.entries(recent)
    .filter(([id, track]) => track && id.startsWith(group.prefix))
    .map(([, track]) => track)
    .sort((a, b) => (b.starts_at || 0) - (a.starts_at || 0))[0]
}

function HomeCard({ name, lastSong, onClick }) {
  const text = lastSong && [lastSong.artist, lastSong.title].filter(Boolean).join(" — ")
  return (
    <button className="radio-card" onClick={onClick}>
      <Cover track={lastSong?.image ? lastSong : null} />
      <div className="radio-card-body">
        <h2 className="radio-card-title">{name}</h2>
        <p className="radio-card-sub">{text ? `Last played: ${text}` : ""}</p>
      </div>
    </button>
  )
}

// First on the page, like Liked Songs in Spotify
function LikedCard({ onClick }) {
  const { status, songs } = useLikes()
  const last = songs[0]
  const text = status !== "ready" ? ""
    : last ? `${songs.length} song${songs.length === 1 ? "" : "s"} · last: ${[last.artist, last.title].filter(Boolean).join(" — ")}`
    : "Press the heart on a song to keep it here"
  return (
    <button className="radio-card" onClick={onClick}>
      <LikedTile />
      <div className="radio-card-body">
        <h2 className="radio-card-title">Liked songs</h2>
        <p className="radio-card-sub">{text}</p>
      </div>
    </button>
  )
}

function Home() {
  const navigate = useNavigate()
  const [stations, setStations] = useState([])
  const [recent, setRecent]     = useState({})

  useEffect(() => {
    getCustomStations().then(res => setStations(res.data)).catch(() => setStations([]))
    getRecentAll().then(res => setRecent(res.data || {})).catch(() => {})
  }, [])

  return (
    <div className="screen">
      <div className="scroll">
        <div className="app home">
          <header className="top">
            <span className="app-logo">Radio</span>
            <SpotifyConnect />
          </header>

          <div className="home-grid">
            <LikedCard onClick={() => navigate("/liked")} />

            {GROUPS.map(g => (
              <HomeCard
                key={g.path}
                name={g.name}
                lastSong={lastSongOfGroup(g, recent)}
                onClick={() => navigate(g.path)}
              />
            ))}

            {stations.map(s => (
              <HomeCard
                key={s.id}
                name={s.name}
                lastSong={recent[s.id]}
                onClick={() => navigate(`/station/${s.id}`)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Home
