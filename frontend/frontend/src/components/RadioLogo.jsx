// A radio's logo, or the first letters of its name when there is none
function RadioLogo({ logo, name }) {
  if (logo) return <img className="radio-logo" src={logo} alt="" />
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase()
  return <span className="radio-logo none" aria-hidden="true">{letters}</span>
}

export default RadioLogo
