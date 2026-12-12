import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getCustomStations } from "../api"
import HomeDock from "../components/HomeDock"
import SpotifyConnect from "../components/SpotifyConnect"
import { FIP, FRANCE_MUSIQUE } from "../radioFrance"
import LikedTab from "./LikedTab"

const GROUPS = [
  { path: FIP.path,            name: FIP.name },
  { path: FRANCE_MUSIQUE.path, name: FRANCE_MUSIQUE.name },
  { path: "/rp",               name: "Radio Paradise" },
  { path: "/somafm",           name: "SomaFM" },
  { path: "/linn",             name: "Linn" },
]

function RadioCard({ name, onClick }) {
  return (
    <button className="radio-card" onClick={onClick}>
      <h2 className="radio-card-title">{name}</h2>
    </button>
  )
}

function RadiosTab() {
  const navigate = useNavigate()
  const [stations, setStations] = useState([])

  useEffect(() => {
    getCustomStations().then(res => setStations(res.data)).catch(() => setStations([]))
  }, [])

  return (
    <div className="app home">
      <header className="top">
        <span className="app-logo">Radio</span>
        <SpotifyConnect />
      </header>

      <div className="home-grid">
        {GROUPS.map(g => <RadioCard key={g.path} name={g.name} onClick={() => navigate(g.path)} />)}
        {stations.map(s => <RadioCard key={s.id} name={s.name} onClick={() => navigate(`/station/${s.id}`)} />)}
      </div>
    </div>
  )
}

// The home page: the radios or the liked songs, picked in the bar at the bottom
function Home({ tab = "radios" }) {
  return (
    <div className="screen home-screen">
      {/* A new scroll box per tab, so each opens at the top */}
      <div className="scroll" key={tab}>
        {tab === "liked" ? <LikedTab /> : <RadiosTab />}
      </div>
      <HomeDock tab={tab} />
    </div>
  )
}

export default Home
