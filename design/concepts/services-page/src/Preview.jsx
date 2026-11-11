import { useEffect } from 'react'
import { useLocation } from 'react-router'
import Navbar from '../../../../src/components/Navbar.jsx'
import Footer from '../../../../src/components/Footer.jsx'
import Directory from './Directory.jsx'
import Chapters from './Chapters.jsx'
import Goal from './Goal.jsx'

const entryPath = window.location.pathname
const designs = { directory: Directory, chapters: Chapters, goal: Goal }

export default function Preview() {
  const { pathname, search } = useLocation()
  const name = new URLSearchParams(search).get('concept')
  const Design = Object.hasOwn(designs, name) ? designs[name] : Directory

  useEffect(() => {
    // The prototype has its own HTML entry. Follow site-wide links into the real app.
    if (pathname !== entryPath) window.location.reload()
  }, [pathname])
  if (pathname !== entryPath) return null

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" tabIndex={-1}><Design /></main>
      <Footer />
    </>
  )
}
