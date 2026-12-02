import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import FipPage from './pages/FipPage'
import StationPage from './pages/StationPage'
import './index.css'
import './App.css'
import RpPage from './pages/RpPage'
import LinnPage from './pages/LinnPage'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/"        element={<Home />} />
        <Route path="/fip"     element={<FipPage />} />
        <Route path="/linn" element={<LinnPage />} />
        <Route path="/rp" element={<RpPage />} />
        <Route path="/station/:stationId" element={<StationPage />} />      
      </Routes>
    </BrowserRouter>
  </StrictMode>
)