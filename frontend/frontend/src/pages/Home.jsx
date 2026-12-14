import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getCustomStations } from "../api"
import HomeDock from "../components/HomeDock"
import LikedTile from "../components/LikedTile"
import NowPlayingBar from "../components/NowPlayingBar"
import RadioLogo from "../components/RadioLogo"
import SpotifyConnect from "../components/SpotifyConnect"
import { PHONE, useMediaQuery } from "../hooks/useScreen"
import { RADIOS, stationLogo } from "../radios"
import LikedPage from "./LikedPage"
import LikedTab from "./LikedTab"

// A radio: its logo on the left, then its name
function RadioCard({ name, art, onClick }) {
  return (
    <button className="radio-card" onClick={onClick}>
      {art}
      <h2 className="radio-card-title">{name}</h2>
    </button>
  )
}

// withLiked: Liked songs as the first card, where there is no Liked tab
function RadiosTab({ withLiked }) {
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
        {withLiked && <RadioCard name="Liked songs" art={<LikedTile />} onClick={() => navigate("/liked")} />}
        {RADIOS.map(r => (
          <RadioCard key={r.path} name={r.name} art={<RadioLogo logo={r.logo} name={r.name} />} onClick={() => navigate(r.path)} />
        ))}
        {stations.map(s => (
          <RadioCard
            key={s.id}
            name={s.name}
            art={<RadioLogo logo={stationLogo(s.id)} name={s.name} />}
            onClick={() => navigate(`/station/${s.id}`)}
          />
        ))}
      </div>
    </div>
  )
}

// The home page. On a phone: the radios or the liked songs, picked in a bar
// docked at the bottom. On a bigger screen: the radios with Liked songs as one
// more card, which opens the liked songs page. Below them, what is playing.
function Home({ tab = "radios" }) {
  const phone = useMediaQuery(PHONE)
  if (tab === "liked" && !phone) return <LikedPage />
  return (
    <div className="screen home-screen">
      {/* A new scroll box per tab, so each opens at the top */}
      <div className="scroll" key={tab}>
        {tab === "liked" ? <LikedTab /> : <RadiosTab withLiked={!phone} />}
      </div>
      <NowPlayingBar />
      {phone && <HomeDock tab={tab} />}
    </div>
  )
}

export default Home
