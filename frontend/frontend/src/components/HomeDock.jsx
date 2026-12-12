import { useNavigate } from "react-router-dom"
import { HEART, RADIO } from "../icons"

// fill: the icon is filled in while its tab is open
const TABS = [
  { id: "radios", path: "/",      label: "Radios", icon: RADIO, fill: false },
  { id: "liked",  path: "/liked", label: "Liked",  icon: HEART, fill: true },
]

// The bar docked at the bottom of the home page: the radios, or the liked songs
function HomeDock({ tab }) {
  const navigate = useNavigate()
  return (
    <nav className="home-dock" aria-label="Home">
      {TABS.map(t => (
        <button
          key={t.id}
          className={`home-tab${t.id === tab ? " on" : ""}${t.fill ? " fill" : ""}`}
          aria-current={t.id === tab ? "page" : undefined}
          // Tabs, not pages: Back leaves the home page whichever tab is open
          onClick={() => { if (t.id !== tab) navigate(t.path, { replace: true }) }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
          {t.label}
        </button>
      ))}
    </nav>
  )
}

export default HomeDock
