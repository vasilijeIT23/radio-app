import RadioCard from "./RadioCard"

function StationSwitcher({ stations, selected, lastPlayed, onSelect }) {
  return (
    <nav className="station-list">
      {stations.map(s => (
        <RadioCard
          key={s.id}
          station={s}
          selected={selected}
          lastTrack={lastPlayed?.[s.id]}
          onSelect={onSelect}
        />
      ))}
    </nav>
  )
}

export default StationSwitcher
