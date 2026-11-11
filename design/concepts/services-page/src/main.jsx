import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import '../../../../src/index.css'
import Preview from './Preview.jsx'

createRoot(document.getElementById('root')).render(<BrowserRouter><Preview /></BrowserRouter>)
