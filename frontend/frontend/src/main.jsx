import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import RadioFrancePage from './pages/RadioFrancePage'
import { FIP, FRANCE_MUSIQUE } from './radioFrance'
import StationPage from './pages/StationPage'
import './index.css'
import './App.css'
import RpPage from './pages/RpPage'
import LinnPage from './pages/LinnPage'
import SomaPage from './pages/SomaPage'
import LikedPage from './pages/LikedPage'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/"        element={<Home />} />
        <Route path={FIP.path} element={<RadioFrancePage key={FIP.id} brand={FIP} />} />
        <Route path={FRANCE_MUSIQUE.path} element={<RadioFrancePage key={FRANCE_MUSIQUE.id} brand={FRANCE_MUSIQUE} />} />
        <Route path="/linn" element={<LinnPage />} />
        <Route path="/rp" element={<RpPage />} />
        <Route path="/somafm" element={<SomaPage />} />
        <Route path="/liked" element={<LikedPage />} />
        <Route path="/station/:stationId" element={<StationPage />} />      
      </Routes>
    </BrowserRouter>
  </StrictMode>
)