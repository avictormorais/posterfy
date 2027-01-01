import { API_CONFIG } from '../config/api.js'
import { oncePerLoad } from './announcementState.js'

// Deliberately bypass API retry/auth flows: one anonymous request per document.
export const loadAnnouncements = oncePerLoad(async () => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${API_CONFIG.BASE_URL}/api/announcements/active`, { signal: controller.signal, credentials: 'omit' })
    if (!response.ok) throw new Error('Announcements unavailable')
    const data = await response.json()
    return { announcements: Array.isArray(data.announcements) ? data.announcements : [] }
  } finally { clearTimeout(timer) }
})
