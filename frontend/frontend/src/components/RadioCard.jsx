const STATION_META = {
  FIP:                { emoji: "🎵", short: "Main" },
  FIP_ROCK:           { emoji: "🎸", short: "Rock" },
  FIP_JAZZ:           { emoji: "🎷", short: "Jazz" },
  FIP_GROOVE:         { emoji: "🕺", short: "Groove" },
  FIP_WORLD:          { emoji: "🌍", short: "Monde" },
  FIP_NOUVEAUTES:     { emoji: "✨", short: "Nouveautés" },
  FIP_REGGAE:         { emoji: "🌿", short: "Reggae" },
  FIP_ELECTRO:        { emoji: "⚡", short: "Electro" },
  FIP_METAL:          { emoji: "🤘", short: "Metal" },
  FIP_POP:            { emoji: "🎤", short: "Pop" },
  FIP_HIP_HOP:        { emoji: "🎧", short: "Hip-Hop" },
  FIP_CULTES:         { emoji: "👑", short: "Cultes" },
  FIP_SACRE_FRANCAIS: { emoji: "🇫🇷", short: "Sacré fr." },
}

function RadioCard({ station, selected, lastTrack, onSelect }) {
  const meta = STATION_META[station.id] || { emoji: "📻", short: station.title.replace("FIP ", "") }

  return (
    <button
      className={`radio-card-item ${station.id === selected ? "active" : ""}`}
      onClick={() => onSelect(station.id)}
    >
      {lastTrack?.image && (
        <img className="radio-card-bg" src={lastTrack.image} alt="" />
      )}
      <span className="radio-card-item-name">{meta.short}</span>
      {lastTrack && (
        <span className="radio-card-item-track">
          {lastTrack.artist} — {lastTrack.title}
        </span>
      )}
    </button>
  )
}

export default RadioCard
