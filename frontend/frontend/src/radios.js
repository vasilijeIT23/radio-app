import { FIP, FRANCE_MUSIQUE } from "./radioFrance"

// The radios on the home page, with their logos (in public/logos)
export const RADIOS = [
  { path: FIP.path,            name: FIP.name,         logo: "/logos/fip.png" },
  { path: FRANCE_MUSIQUE.path, name: FRANCE_MUSIQUE.name, logo: "/logos/francemusique.png" },
  { path: "/rp",               name: "Radio Paradise", logo: "/logos/radioparadise.png" },
  { path: "/somafm",           name: "SomaFM",         logo: "/logos/somafm.png" },
  { path: "/linn",             name: "Linn",           logo: "/logos/linn.png" },
]

export const logoOf = (path) => RADIOS.find(r => r.path === path)?.logo

// The stations of the server's stations.json that have a logo here. The
// others show the first letters of their name.
const STATION_LOGOS = {
  BEOGRAD_202: "/logos/beograd202.png",
}

export const stationLogo = (id) => STATION_LOGOS[id]
