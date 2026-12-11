import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { LEGACY_YEARS, FEST_START } from '../../data/fest.js'

/*
  The 3D background behind the whole site (replaces the old dot field). The scene lives in scene3d.js.
  three.js is a separate download that starts when the browser is idle, so the hero paints first.
  If WebGL is not available the page simply keeps its plain red gradient.
*/
export default function FxField() {
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  useEffect(() => {
    let dead = false
    const start = () => {
      import('./scene3d.js').then((m) => {
        if (dead || !canvasRef.current) return
        try {
          sceneRef.current = m.createScene(canvasRef.current, { years: LEGACY_YEARS, festStart: FEST_START })
          sceneRef.current.setPath(pathRef.current)
        } catch (err) { console.warn('3D background off:', err) }
      }).catch((err) => console.warn('3D background off:', err))
    }
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 400)
    return () => {
      dead = true
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle)
      sceneRef.current?.dispose(); sceneRef.current = null
    }
  }, [])

  // A new page: the scene changes its path and its fade-in rule (the home page waits for its hero to scroll away).
  useEffect(() => { sceneRef.current?.setPath(pathname) }, [pathname])

  return <canvas ref={canvasRef} className="fx3d" aria-hidden="true" />
}
