import { getStations, setActiveStation } from "../api"
import { useNavigate } from "react-router-dom"
import NowPlaying from "../components/NowPlaying"
import StationSwitcher from "../components/StationSwitcher"
import UnsavedTracksPanel from "../components/UnsavedTracksPanel"
import "../App.css"
import { sendHeartbeat, getRecentAll } from "../api"
import { useRef, useLayoutEffect, useState, useEffect } from "react"

function FipPage() {
  const [stations, setStations]     = useState([])
  const [station, setStation]       = useState(
    () => localStorage.getItem("lastStation") || "FIP_CULTES"
  )
  const [showRecent, setShowRecent] = useState(false)
  const navigate = useNavigate()
  const [lastPlayed, setLastPlayed] = useState({})

  const leftColRef = useRef(null)
const [rightHeight, setRightHeight] = useState(null)

useLayoutEffect(() => {
  if (!leftColRef.current) return
  const update = () => {
    const h = leftColRef.current.offsetHeight
    console.log("Left column height:", h)
    setRightHeight(h)
  }
  update()
  const observer = new ResizeObserver(update)
  observer.observe(leftColRef.current)
  return () => observer.disconnect()
}, [])

  useEffect(() => {
    getRecentAll().then(res => setLastPlayed(res.data)).catch(() => {})
  }, [station])  // refresh when station changes

  useEffect(() => {
    sendHeartbeat()  // immediate
    const interval = setInterval(sendHeartbeat, 30000)  // every 30s
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    getStations().then(res => setStations(res.data))
  }, [])

  useEffect(() => {
    setActiveStation(station)
  }, [station])

  return (
    <div className="app">
      <header className="app-header">
        <button className="back-btn" onClick={() => navigate('/')}>← Back</button>
        <span className="app-logo">FIP</span>
      </header>

      <main className="app-main">
        <div className="two-col">
          <div className="col-left" ref={leftColRef}>
            <NowPlaying stationId={station} />
          </div>

          <div className="col-right" style={rightHeight ? { height: `${rightHeight}px` } : undefined}>
            <StationSwitcher
              stations={stations}
              selected={station}
              lastPlayed={lastPlayed}
              onSelect={(s) => {
                setStation(s)
                localStorage.setItem("lastStation", s)
                setShowRecent(false)
              }}
            />
          </div>
        </div>

        <button
          className="unsaved-toggle"
          onClick={() => setShowRecent(!showRecent)}
        >
          {showRecent ? "▲ Hide recent" : "▼ Recently played"}
        </button>

        {showRecent && <UnsavedTracksPanel stationId={station} />}
      </main>
    </div>
  )
}

export default FipPage
