import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { FournisseurLangue } from './i18n/Langue'
import './theme.css'

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <FournisseurLangue>
      <App />
    </FournisseurLangue>
  </StrictMode>,
)

// Appli installable (PWA) : le service worker ne sert qu'à l'installation et à l'ouverture
// hors ligne — il ne met jamais en cache les données Firebase (voir public/sw.js).
// Seulement sur le site construit : en `vite dev`, il masquerait les rechargements à chaud.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  })
}
