import { useNavigate } from "react-router-dom"

const TABS = [
  { id: "radios", path: "/",      label: "Radios" },
  { id: "liked",  path: "/liked", label: "Liked" },
]

// The bar docked at the bottom of the home page on a phone: the radios, or the liked songs
function HomeDock({ tab }) {
  const navigate = useNavigate()
  return (
    <nav className="home-dock" aria-label="Home">
      {TABS.map(t => (
        <button
          key={t.id}
          className={`home-tab${t.id === tab ? " on" : ""}`}
          aria-current={t.id === tab ? "page" : undefined}
          // Tabs, not pages: Back leaves the home page whichever tab is open
          onClick={() => { if (t.id !== tab) navigate(t.path, { replace: true }) }}
        >
          {t.label}
        </button>
      ))}
    </nav>
  )
}

export default HomeDock
