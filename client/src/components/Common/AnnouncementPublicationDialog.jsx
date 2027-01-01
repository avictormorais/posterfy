/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styled from 'styled-components'

const Dialog = styled.dialog`
  position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
  width: min(460px, calc(100vw - 48px)); max-height: calc(100vh - 48px); overflow: auto; box-sizing: border-box; margin: 0;
  padding: 28px; border: 1px solid var(--borderColor); border-radius: 16px;
  background: var(--backgroundColor); color: var(--textColor);
  &::backdrop { background: #0008; backdrop-filter: blur(6px); }
  h3 { margin: 0 0 12px; }
  p { line-height: 1.6; }
  form, label { display: grid; gap: 12px; }
  form { gap: 24px; }
  input { min-width: 0; padding: 12px; border: 1px solid var(--borderColor); border-radius: 8px; background: transparent; color: inherit; font: inherit; }
  .actions { display: flex; justify-content: flex-end; gap: 12px; }
  button { padding: 12px 20px; border: 1px solid var(--borderColor); border-radius: 8px; cursor: pointer; font: inherit; font-weight: 700; color: inherit; background: transparent; }
  button[type=submit] { background: var(--AccentColor); color: #fff; }
  button:disabled { opacity: .5; cursor: default; }
`

export default function AnnouncementPublicationDialog({ mode, initial, busy, error, tr, onCancel, onConfirm }) {
  const ref = useRef(null)
  const [startsAt, setStartsAt] = useState(initial.startsAt || '')
  const [endsAt, setEndsAt] = useState(initial.endsAt || '')
  const scheduled = mode === 'scheduled'
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement
    dialog.showModal()
    return () => { dialog.close(); previous?.focus() }
  }, [])
  return createPortal(<Dialog ref={ref} aria-labelledby="announcement-publication-title" onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h3 id="announcement-publication-title">{scheduled ? tr('Schedule announcement', 'Agendar anúncio') : tr('Publish announcement', 'Publicar anúncio')}</h3>
    <p>{scheduled ? tr('Choose the publication period in your local time zone.', 'Escolha o período de publicação no seu fuso horário local.') : tr('The announcement will be published immediately. Choose when it ends.', 'O anúncio será publicado imediatamente. Escolha quando ele termina.')}</p>
    <form onSubmit={event => { event.preventDefault(); onConfirm({ startsAt, endsAt }) }}>
      {scheduled && <label>{tr('Publication date and time', 'Data e hora de publicação')}<input autoFocus required disabled={busy} type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} /></label>}
      <label>{tr('End date and time', 'Data e hora de fim')}<input autoFocus={!scheduled} required disabled={busy} type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="actions"><button type="button" disabled={busy} onClick={onCancel}>{tr('Cancel', 'Cancelar')}</button><button type="submit" disabled={busy}>{scheduled ? tr('Schedule', 'Agendar') : tr('Publish', 'Publicar')}</button></div>
    </form>
  </Dialog>, document.body)
}
