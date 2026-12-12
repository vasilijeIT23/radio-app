import { useRef, useEffect } from "react"
import { slideWithKeys } from "../slide"
import ArrowButton from "./ArrowButton"

// Buttons that narrow the stations to one kind (SomaFM's genres), in a row
// that slides like the stations. options: [{ value, label }], value null = all
function FilterRow({ label, options, selected, onSelect }) {
  const listRef = useRef(null)

  // Bring the chosen one into view when the buttons arrive (when they slide)
  useEffect(() => {
    const list = listRef.current
    const button = list?.querySelector("[aria-pressed=true]")
    if (!button) return
    list.scrollTo({ left: button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2 })
  }, [options.length])

  return (
    <div className="filters-row">
      <ArrowButton dir={-1} target={listRef} label={`Previous ${label}`} />
      <nav className="filters" ref={listRef} aria-label={label} onKeyDown={slideWithKeys}>
        {options.map(o => (
          <button
            key={o.value ?? ""}
            className="filter"
            aria-pressed={o.value === selected}
            onClick={() => onSelect(o.value)}
          >
            {o.label}
          </button>
        ))}
      </nav>
      <ArrowButton dir={1} target={listRef} label={`More ${label}`} />
    </div>
  )
}

export default FilterRow
