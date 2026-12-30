import './styles/theme.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// Une page rechargée a perdu ses brouillons : le moteur en compterait encore.
void window.bureau.fichiers.noterBrouillons(0)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
