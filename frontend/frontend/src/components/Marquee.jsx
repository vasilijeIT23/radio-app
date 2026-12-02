import { useRef, useState, useLayoutEffect } from "react"

// One line of text that slides back and forth if it doesn't fit its box
function Marquee({ text }) {
  const boxRef  = useRef(null)
  const textRef = useRef(null)
  const [over, setOver] = useState(0)

  useLayoutEffect(() => {
    const measure = () => {
      if (!boxRef.current || !textRef.current) return
      const extra = textRef.current.offsetWidth - boxRef.current.clientWidth
      setOver(extra > 2 ? extra : 0)
    }
    // Runs at once, then whenever the box or the text changes size
    const observer = new ResizeObserver(measure)
    observer.observe(boxRef.current)
    observer.observe(textRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <span
      className={over ? "marquee sliding" : "marquee"}
      style={over ? { "--shift": `${-over}px`, "--time": `${Math.max(4, over / 28)}s` } : undefined}
      ref={boxRef}
    >
      <span ref={textRef}>{text}</span>
    </span>
  )
}

export default Marquee
