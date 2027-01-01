/* eslint-disable react/prop-types */
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IoClose } from 'react-icons/io5'
import Icon from '../svgs/icon'
import { localizedContent, localizedActionLabel, safeAction } from '../../services/announcementState.js'
import { renderAnnouncementMarkdown } from '../../services/announcementMarkdown.js'
import './announcement.css'

export function AnnouncementContent({ announcement, language, onAction, onDismiss }) {
  const [failedImage, setFailedImage] = useState(null)
  const content = localizedContent(announcement, language)
  const id = useId()
  const pt = language?.startsWith('pt')
  const actions = ['secondary', 'primary'].filter(kind => safeAction(announcement[`${kind}Action`]))
  return <>
    <div className="announcement-header">
      <span className="announcement-brand" aria-hidden="true"><Icon width={25} height={25} fill="var(--AccentColor)" /></span>
      <h2 id={`${id}-title`} data-announcement-title>{content.title}</h2>
      {announcement.dismissible && <button className="announcement-close" type="button" aria-label={pt ? 'Fechar anúncio' : 'Close announcement'} onClick={onDismiss}><IoClose /></button>}
    </div>
    <div className="announcement-divider" />
    <p id={`${id}-body`} data-announcement-body>{renderAnnouncementMarkdown(content.body)}</p>
    {announcement.imageUrl && failedImage !== announcement.imageUrl && <img className="announcement-image" src={announcement.imageUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedImage(announcement.imageUrl)} />}
    {actions.length > 0 && <div className="announcement-actions">
      {actions.map(kind => {
        const action = announcement[`${kind}Action`]
        if (!action || !safeAction(action)) return null
        const label = localizedActionLabel(announcement, language, kind)
        return action.type === 'url'
          ? <a key={kind} className={`announcement-button ${kind}`} href={action.value} target="_blank" rel="noopener noreferrer" onClick={() => onAction(kind, action)}>{label}</a>
          : <button key={kind} className={`announcement-button ${kind}`} type="button" onClick={() => onAction(kind, action)}>{label}</button>
      })}
    </div>}
  </>
}

export default function AnnouncementModal({ announcement, onDismiss, onAction, onVisible, scrollEvent, preview = false, language: previewLanguage }) {
  const { i18n } = useTranslation()
  const navigate = useNavigate()
  const ref = useRef(null)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef(null)
  const callbacks = useRef({ onDismiss, onVisible })
  callbacks.current = { onDismiss, onVisible }
  const requestDismiss = useCallback(() => {
    if (closeTimer.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return callbacks.current.onDismiss()
    setClosing(true)
    closeTimer.current = setTimeout(() => callbacks.current.onDismiss(), 300)
  }, [])
  useEffect(() => () => clearTimeout(closeTimer.current), [])
  useEffect(() => {
    const dialog = ref.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    const title = dialog.querySelector('[data-announcement-title]')
    const body = dialog.querySelector('[data-announcement-body]')
    dialog.setAttribute('aria-labelledby', title.id)
    dialog.setAttribute('aria-describedby', body.id)
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    if (scrollEvent) window.dispatchEvent(new CustomEvent(scrollEvent, { detail: { locked: true } }))
    const focusable = () => [...dialog.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')]
    ;(focusable()[0] || dialog).focus()
    const keydown = event => {
      if (event.key === 'Escape' && announcement.dismissible) { event.preventDefault(); event.stopPropagation(); requestDismiss() }
      if (event.key === 'Tab') {
        const nodes = focusable(), first = nodes[0], last = nodes.at(-1)
        if (!first) { event.preventDefault(); dialog.focus() }
        else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    dialog.addEventListener('keydown', keydown)
    const visible = () => { if (document.visibilityState === 'visible') callbacks.current.onVisible?.() }
    const frame = requestAnimationFrame(visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visible)
      dialog.removeEventListener('keydown', keydown)
      document.body.style.overflow = previousOverflow
      document.documentElement.style.overflow = previousRootOverflow
      if (scrollEvent) window.dispatchEvent(new CustomEvent(scrollEvent, { detail: { locked: previousOverflow === 'hidden' } }))
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [announcement.id, announcement.revision, announcement.dismissible, preview, scrollEvent, requestDismiss])
  return createPortal(<div className={`announcement-overlay${closing ? ' is-closing' : ''}`} data-lenis-prevent onClick={event => { if (event.target === event.currentTarget && announcement.dismissible) requestDismiss() }}>
    <section ref={ref} className="announcement-dialog" role="dialog" aria-modal="true" tabIndex={-1}>
      <AnnouncementContent announcement={announcement} language={previewLanguage || i18n.resolvedLanguage || i18n.language} onDismiss={requestDismiss} onAction={(kind, action) => {
        if (onAction) onAction(kind, action)
        else { requestDismiss(); if (action.type === 'route') navigate(action.value) }
      }} />
    </section>
  </div>, document.body)
}
