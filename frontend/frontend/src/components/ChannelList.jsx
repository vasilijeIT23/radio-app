import { useRef, useEffect } from "react"
import { BIG, useMediaQuery } from "../hooks/useScreen"
import { slideWithKeys } from "../slide"
import ArrowButton from "./ArrowButton"
import RadioCard from "./RadioCard"

// A list on big screens, a row that slides left and right on smaller ones
function ChannelList({ channels, selected, lastPlayed, onSelect }) {
  const listRef  = useRef(null)
  const big      = useMediaQuery(BIG)
  const hasList  = channels.length > 0

  // Bring the selected station into view when the list arrives, and when the
  // screen switches between a list and a sliding row
  useEffect(() => {
    if (!hasList) return
    const list = listRef.current
    const card = list?.querySelector("[aria-pressed=true]")
    if (!card) return
    list.scrollTo({
      left: card.offsetLeft - (list.clientWidth - card.offsetWidth) / 2,
      top:  card.offsetTop - (list.clientHeight - card.offsetHeight) / 2,
    })
  }, [hasList, big])

  return (
    <div className="channels-row">
      <ArrowButton dir={-1} target={listRef} label="Previous stations" />
      <nav className="channels" ref={listRef} aria-label="Stations" onKeyDown={slideWithKeys}>
        {channels.map(c => (
          <RadioCard
            key={c.id}
            station={c}
            selected={selected}
            lastTrack={lastPlayed[c.id]}
            onSelect={onSelect}
          />
        ))}
      </nav>
      <ArrowButton dir={1} target={listRef} label="More stations" />
    </div>
  )
}

export default ChannelList
