import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import styled from 'styled-components'

const Dialog = styled.dialog`
  position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
  width: min(680px, calc(100vw - 48px)); max-height: calc(100vh - 48px); overflow: auto; box-sizing: border-box; margin: 0;
  padding: 28px; border: 1px solid var(--borderColor); border-radius: 16px;
  background: var(--backgroundColor); color: var(--textColor);
  &::backdrop { background: #0008; backdrop-filter: blur(6px); }
  h3 { margin: 0 0 12px; }
  p { line-height: 1.6; }
  form { display: grid; gap: 20px; }
  textarea { box-sizing: border-box; width: 100%; min-height: 360px; padding: 12px; border: 1px solid var(--borderColor); border-radius: 8px; background: transparent; color: inherit; font: 13px/1.5 monospace; resize: vertical; }
  .actions { display: flex; justify-content: flex-end; gap: 12px; }
  button { padding: 12px 20px; border: 1px solid var(--borderColor); border-radius: 8px; cursor: pointer; font: inherit; font-weight: 700; color: inherit; background: transparent; }
  button[type=submit] { background: var(--AccentColor); color: #fff; }
  button:disabled { opacity: .5; cursor: default; }
  @media (max-width: 640px) { width: calc(100vw - 24px); padding: 20px; textarea { min-height: 280px; } .actions { flex-wrap: wrap; } }
`

export default function AnnouncementJsonDialog({ initialValue, tr, onCancel, onImport }) {
  const ref = useRef(null)
  const previous = useRef(null)
  useEffect(() => {
    previous.current = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    return () => { dialog?.close(); previous.current?.focus() }
  }, [])
  return createPortal(<Dialog ref={ref} aria-labelledby="announcement-json-title" onCancel={event => { event.preventDefault(); onCancel() }}>
    <h3 id="announcement-json-title">{tr('Import announcement JSON', 'Importar JSON do anúncio')}</h3>
    <p>{tr('Paste the exported JSON or the translated version returned by an AI, then import it into the form.', 'Cole o JSON exportado ou a versão traduzida por uma IA e importe para preencher o formulário.')}</p>
    <form onSubmit={event => { event.preventDefault(); onImport(event.currentTarget.elements.json.value) }}>
      <textarea name="json" aria-label={tr('Announcement JSON', 'JSON do anúncio')} defaultValue={initialValue} autoFocus spellCheck="false" />
      <div className="actions"><button type="button" onClick={onCancel}>{tr('Cancel', 'Cancelar')}</button><button type="submit">{tr('Import JSON', 'Importar JSON')}</button></div>
    </form>
  </Dialog>, document.body)
}
