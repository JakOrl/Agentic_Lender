//==================================================================
// Main (entry point)
// The first file the browser runs. Loads the global styles and mounts the
// App component into the #root element of index.html.
//==================================================================

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
