import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getCustomStations } from "../api"

function Home() {
  const navigate = useNavigate()
  const [stations, setStations] = useState([])

  useEffect(() => {
    getCustomStations().then(res => setStations(res.data)).catch(() => setStations([]))
  }, [])

  return (
    <div className="home">
      <header className="app-header">
        <span className="app-logo">Radio</span>
      </header>

      <div className="home-grid">
        <button className="radio-card" onClick={() => navigate('/fip')}>
          <span className="radio-card-emoji"></span>
          <h2 className="radio-card-title">FIP</h2>
          <p className="radio-card-sub"></p>
        </button>
        <button className="radio-card" onClick={() => navigate('/rp')}>
          <span className="radio-card-emoji"></span>
          <h2 className="radio-card-title">Radio Paradise</h2>
          <p className="radio-card-sub"></p>
        </button>
        <button className="radio-card" onClick={() => navigate('/linn')}>
          <span className="radio-card-emoji"></span>
          <h2 className="radio-card-title">Linn</h2>
          <p className="radio-card-sub"></p>
        </button>

        {stations.map(s => (
          <button
            key={s.id}
            className="radio-card"
            onClick={() => navigate(`/station/${s.id}`)}
          >
            <span className="radio-card-emoji">{""}</span>
            <h2 className="radio-card-title">{s.name}</h2>
            <p className="radio-card-sub">{""}</p>
          </button>
        ))}
      </div>
    </div>
  )
}

export default Home