/* eslint-disable react/prop-types */
import { createContext, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import AnnouncementModal from '../components/Common/AnnouncementModal'
import { loadAnnouncements } from '../services/announcementService.js'
import { allowedAnnouncementLocation, chooseAnnouncement, readSeen, recordSeen } from '../services/announcementState.js'

const AnnouncementsContext = createContext(null)
const storageKey = 'posterfy:announcements:v2'
const scrollEvent = 'posterfy:scroll-lock'
let presentedThisLoad = false
let claimedThisLoad = false
const storage = { getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value) }

export function AnnouncementsProvider({ children }) {
  const { loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const selectedOnce = useRef(false)
  const allowed = allowedAnnouncementLocation(location)
  useEffect(() => {
    let live = true
    loadAnnouncements().then(data => { if (live) setItems(data.announcements) })
    return () => { live = false }
  }, [])
  useEffect(() => {
    if (loading || !allowed || selectedOnce.current || presentedThisLoad || claimedThisLoad || !items.length) return
    let frame
    // Mount the announcement while the boot loader is still present. The
    // announcement sits below that loader, so its fade reveals the modal.
    const observer = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(select) })
    function select() {
      if (claimedThisLoad || selectedOnce.current) { observer.disconnect(); return }
      if (document.querySelector('[aria-modal="true"], .route-transition')) return
      const next = chooseAnnouncement(items, readSeen(storage, storageKey))
      observer.disconnect()
      if (next) { claimedThisLoad = true; selectedOnce.current = true; setSelected(next) }
    }
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'aria-modal'] })
    frame = requestAnimationFrame(select)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [items, loading, allowed, location.key])
  useEffect(() => { if (!allowed) setSelected(null) }, [allowed])
  const close = useCallback((action = 'dismissed') => {
    if (selected) { presentedThisLoad = true; recordSeen(storage, storageKey, selected, action) }
    setSelected(null)
  }, [selected])
  return <AnnouncementsContext.Provider value={{ announcement: selected, dismiss: close }}>
    {children}
    {selected && allowed && !loading && <AnnouncementModal announcement={selected} scrollEvent={scrollEvent} onDismiss={() => close()} onAction={(kind, action) => { close(kind); if (action.type === 'route') navigate(action.value) }} />}
  </AnnouncementsContext.Provider>
}
