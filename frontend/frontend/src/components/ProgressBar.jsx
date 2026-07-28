import { useState, useEffect } from "react"

function ProgressBar({ startsAt, endsAt }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!startsAt || !endsAt) return

    const update = () => {
      const now     = Date.now() / 1000
      const total   = endsAt - startsAt
      const elapsed = now - startsAt
      setProgress(Math.min(Math.max(elapsed / total, 0), 1))
    }

    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [startsAt, endsAt])

  if (!startsAt || !endsAt) return null

  return (
    <div className="progress-bar-track">
      <div className="progress-bar-fill" style={{ width: `${progress * 100}%` }} />
    </div>
  )
}

export default ProgressBar
