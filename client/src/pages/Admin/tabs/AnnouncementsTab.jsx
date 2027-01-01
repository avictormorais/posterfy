import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { IoAdd, IoClose } from 'react-icons/io5'
import { supportedLanguages } from '../../../i18n/i18n'
import service from '../../../services/announcementAdminService'
import { emptyTranslations, localizedContent } from '../../../services/announcementState'
import AnnouncementModal from '../../../components/Common/AnnouncementModal'
import AnnouncementPublicationDialog from '../../../components/Common/AnnouncementPublicationDialog'
import AnnouncementJsonDialog from '../../../components/Common/AnnouncementJsonDialog'
import { announcementJsonData, parseAnnouncementJson } from '../../../services/announcementJson'
import { safeAction } from '../../../services/announcementState'
import { TabHeader, TabTitle, FilterButton, Table, Th, Td, Tr } from '../AdminStyles'

const Content = styled.div`
  display: grid; gap: 28px;
  > ${TabHeader} { margin: 0; }
  p { margin: 0; line-height: 1.65; }
  .hint { color: var(--textSecondary); font-size: .85rem; }
  .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .table-scroll { overflow-x: auto; }
  td { padding-block: 18px; }
  td.actions { white-space: normal; min-width: 250px; max-width: 360px; }
  td .tools { gap: 8px; }
  .empty { padding: 24px 12px; color: var(--textSecondary); }
  .pagination { justify-content: flex-end; gap: 16px; }
  form { display: grid; gap: 32px; padding-top: 28px; border-top: 1px solid var(--borderColor); }
  h3 { margin: 0; font-size: 1.15rem; }
  fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 20px; font-size: .95rem; font-weight: 700; }
  .fields { display: grid; gap: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 20px 24px; }
  label { display: grid; gap: 9px; font-size: .88rem; font-weight: 500; }
  input:not([type=checkbox]), textarea, select { box-sizing: border-box; width: 100%; min-height: 44px; padding: 11px 13px; border: 1px solid var(--borderColor); border-radius: 8px; background: transparent; color: var(--textColor); font: inherit; }
  select option { background: var(--backgroundColor); }
  input:focus-visible, textarea:focus-visible, select:focus-visible { outline: none; }
  button:focus-visible { outline: 2px solid var(--AccentColor); outline-offset: 2px; }
  textarea { min-height: 140px; resize: vertical; line-height: 1.6; }
  .check { display: flex; align-items: center; gap: 10px; font-weight: 400; line-height: 1.5; }
  .check input { width: 17px; height: 17px; accent-color: var(--AccentColor); flex-shrink: 0; }
  .language-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
  .language-tab { display: flex; align-items: center; border-bottom: 2px solid transparent; padding-bottom: 6px; gap: 4px; }
  .language-tab.active { border-color: var(--AccentColor); color: var(--AccentColor); }
  .language-tab button { border: 0; background: transparent; color: inherit; cursor: pointer; min-height: 36px; padding: 6px 8px; font: inherit; }
  .language-tab button:first-child { font-weight: 600; }
  .language-tab button:last-child:not(:first-child) { display: grid; place-items: center; width: 32px; padding: 4px; opacity: .65; }
  .language-tab button:hover { opacity: 1; }
  .add-language { width: auto; max-width: 240px; }
  .action-editors { display: grid; gap: 24px; }
  .action-editor { display: grid; gap: 16px; padding: 20px; border: 1px solid var(--borderColor); border-radius: 10px; }
  .action-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .form-actions { padding-top: 24px; border-top: 1px solid var(--borderColor); }
  .form-actions .save-action { min-height: 46px; padding: 12px 22px; font-weight: 700; border: 2px solid var(--AccentColor); }
  .form-actions .publish-action { background: var(--AccentColor); color: #fff; }
  .editor-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .editor-tools { display: flex; flex-wrap: wrap; gap: 10px; }
  .format-toolbar { display: flex; gap: 8px; }
  .format-button { min-width: 38px; padding-inline: 10px; }
  button:disabled { opacity: .45; cursor: default; }
  .add-button { display: inline-flex; align-items: center; gap: 7px; }
  @media (min-width: 901px) { .action-editors { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 640px) { gap: 24px; form { gap: 28px; } .editor-heading { align-items: flex-start; flex-direction: column; } .form-actions > button { flex: 1 1 140px; } }
`
const states = ['draft', 'scheduled', 'published', 'paused', 'archived']
const empty = () => ({ status: 'draft', startsAt: '', endsAt: '', imageUrl: '', dismissible: true, content: emptyTranslations(supportedLanguages), primaryAction: null, secondaryAction: null })
const localDate = value => {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const imageCanLoad = url => new Promise(resolve => {
  const image = new Image()
  const timeout = setTimeout(() => { image.src = ''; resolve(false) }, 10000)
  const finish = result => { clearTimeout(timeout); image.onload = null; image.onerror = null; resolve(result) }
  image.onload = () => finish(true)
  image.onerror = () => finish(false)
  image.src = url
})
const editable = item => ({
  ...Object.fromEntries(Object.keys(empty()).map(key => [key, item[key] ?? empty()[key]])),
  content: Object.fromEntries(Object.entries(item.content).map(([locale, value]) => [locale, {
    ...value, primaryLabel: value.primaryLabel || item.primaryAction?.label || '', secondaryLabel: value.secondaryLabel || item.secondaryAction?.label || '',
  }])),
  startsAt: localDate(item.startsAt), endsAt: localDate(item.endsAt),
})

export default function AnnouncementsTab() {
  const { i18n } = useTranslation()
  const pt = i18n.language.startsWith('pt')
  const tr = (en, br) => pt ? br : en
  const languageNames = new Intl.DisplayNames([i18n.language], { type: 'language' })
  const localeName = locale => languageNames.of(locale) || locale
  const labels = { draft: tr('Draft', 'Rascunho'), scheduled: tr('Scheduled', 'Agendado'), published: tr('Published', 'Publicado'), paused: tr('Paused', 'Pausado'), archived: tr('Archived', 'Arquivado') }
  const [items, setItems] = useState([]), [status, setStatus] = useState(''), [page, setPage] = useState(1), [hasMore, setHasMore] = useState(false)
  const [form, setForm] = useState(null), [id, setId] = useState(null), [language, setLanguage] = useState('en')
  const [reannounce, setReannounce] = useState(false), [preview, setPreview] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0), [loading, setLoading] = useState(false)
  const saving = useRef(false)
  const [publication, setPublication] = useState(null), [jsonDialog, setJsonDialog] = useState(false)
  const bodyRef = useRef(null)
  useEffect(() => {
    let live = true
    setLoading(true)
    service.list(status, page).then(data => { if (live) { setItems(data.announcements); setHasMore(data.hasMore) } }).catch(err => { if (live) setError(err.message) }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [status, page, refresh])
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }))
  const translation = (key, value) => setForm(current => ({ ...current, content: { ...current.content, [language]: { ...current.content[language], [key]: value } } }))
  const open = (item, duplicate = false) => {
    const next = item ? { ...editable(item), ...(duplicate ? { status: 'draft' } : {}) } : empty()
    setId(duplicate ? null : item?._id || null)
    setForm(next)
    setLanguage(next.content[i18n.language.split('-')[0]] ? i18n.language.split('-')[0] : Object.keys(next.content)[0])
    setReannounce(false); setError(''); setNotice('')
  }
  const perform = async work => {
    if (saving.current) return
    saving.current = true; setBusy(true); setError(''); setNotice('')
    try { const result = await work(); if (result !== false) { setRefresh(value => value + 1); setNotice(tr('Saved successfully.', 'Salvo com sucesso.')) } }
    catch (err) { setError(err.status === 409 && err.message.includes('period') ? tr('Another announcement already uses this period. Pause it or change the dates.', 'Outro anúncio já ocupa esse período. Pause-o ou altere as datas.') : err.message) }
    finally { saving.current = false; setBusy(false) }
  }
  const save = (nextStatus, dates = {}) => perform(async () => {
    if (form.imageUrl && !safeAction({ type: 'url', value: form.imageUrl })) throw new Error(tr('Enter a valid HTTP or HTTPS image URL.', 'Informe uma URL de imagem HTTP ou HTTPS vÃ¡lida.'))
    for (const kind of ['primary', 'secondary']) {
      const action = form[`${kind}Action`]
      if (action && !safeAction(action)) throw new Error(tr(`Enter a valid destination for the ${kind} button.`, `Informe um destino vÃ¡lido para o botÃ£o ${kind === 'primary' ? 'principal' : 'secundÃ¡rio'}.`))
    }
    if (nextStatus !== 'draft') {
      const completed = Object.values(form.content).some(value => value?.title?.trim() && value?.body?.trim())
      if (!completed) throw new Error(tr('Fill in a title and text in at least one language before publishing.', 'Preencha um tÃ­tulo e um texto em pelo menos um idioma antes de publicar.'))
      const incomplete = Object.entries(form.content).filter(([, value]) => !value?.title?.trim() || !value?.body?.trim()).map(([locale]) => localeName(locale))
      if (incomplete.length && !window.confirm(tr(`These languages have incomplete translations: ${incomplete.join(', ')}. Publish anyway?`, `Estes idiomas estÃ£o com traduÃ§Ãµes incompletas: ${incomplete.join(', ')}. Publicar mesmo assim?`))) return
      if (form.imageUrl && !(await imageCanLoad(form.imageUrl))) throw new Error(tr('The image could not be loaded. Check the URL before publishing.', 'NÃ£o foi possÃ­vel carregar a imagem. Verifique a URL antes de publicar.'))
    }
    const body = { ...form, status: nextStatus, reannounce,
      startsAt: nextStatus === 'scheduled' && dates.startsAt ? new Date(dates.startsAt).toISOString() : null,
      endsAt: nextStatus !== 'draft' && dates.endsAt ? new Date(dates.endsAt).toISOString() : null }
    for (const kind of ['primary', 'secondary']) {
      const action = body[`${kind}Action`]
      if (action) body[`${kind}Action`] = { type: action.type, value: action.value }
      if (nextStatus !== 'draft' && action && Object.values(body.content).some(value => !value[`${kind}Label`]?.trim())) throw new Error(tr('Fill in each button translation in every enabled language.', 'Preencha a tradução de cada botão em todos os idiomas habilitados.'))
    }
    if (nextStatus !== 'draft' && (!body.endsAt || new Date(body.endsAt) <= new Date() || (body.startsAt && new Date(body.endsAt) <= new Date(body.startsAt)))) throw new Error(tr('The end must be in the future and after publication.', 'O fim deve estar no futuro e ser posterior à publicação.'))
    if (body.status === 'scheduled' && (!body.startsAt || new Date(body.startsAt) <= new Date())) throw new Error(tr('Choose a future start date.', 'Escolha uma data inicial futura.'))
    const result = await service.save(id, body)
    setId(result.announcement._id); setForm(editable(result.announcement)); setReannounce(false); setPublication(null)
  })
  const action = (item, name) => {
    if (name === 'publish') { open(item); setPublication('published'); return }
    if (name === 'delete' && !window.confirm(tr('Permanently delete this archived announcement? This cannot be undone.', 'Excluir definitivamente este anúncio arquivado? Não é possível desfazer.'))) return
    perform(async () => { await service.action(item._id, name, name === 'delete' ? { confirm: true } : {}); if (id === item._id) setForm(null) })
  }
  const exportJson = async () => {
    const value = JSON.stringify(announcementJsonData(form, supportedLanguages), null, 2)
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value)
      else {
        const textarea = document.createElement('textarea')
        textarea.value = value; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0'
        document.body.appendChild(textarea); textarea.select()
        const copied = document.execCommand('copy')
        textarea.remove()
        if (!copied) throw new Error('Clipboard unavailable')
      }
      setError(''); setNotice(tr('JSON copied to clipboard.', 'JSON copiado para a área de transferência.'))
    } catch { setError(tr('Could not copy the JSON to the clipboard.', 'Não foi possível copiar o JSON para a área de transferência.')) }
  }
  const importJson = raw => {
    try {
      setForm(current => parseAnnouncementJson(raw, current, supportedLanguages))
      setJsonDialog(false); setError(''); setNotice(tr('JSON imported into the form.', 'JSON importado para o formulário.'))
    } catch (err) { setError(err.message) }
  }
  const formatBody = type => {
    const textarea = bodyRef.current
    if (!textarea) return
    const value = textarea.value
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selected = value.slice(start, end)
    let replacement
    if (type === 'bold') replacement = `**${selected || tr('texto', 'texto')}**`
    else if (type === 'italic') replacement = `*${selected || tr('texto', 'texto')}*`
    else {
      const url = window.prompt(tr('External URL', 'URL externa'), 'https://')
      if (!url) return
      if (!safeAction({ type: 'url', value: url })) { setError(tr('Enter a valid HTTP or HTTPS URL.', 'Informe uma URL HTTP ou HTTPS válida.')); return }
      replacement = `[${selected || tr('link', 'link')}](${url})`
    }
    const next = `${value.slice(0, start)}${replacement}${value.slice(end)}`
    translation('body', next)
    requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(start, start + replacement.length) })
  }
  const removeLanguage = locale => {
    const content = { ...form.content }
    if (Object.keys(content).length === 1) return
    delete content[locale]
    set('content', content)
    if (language === locale) setLanguage(Object.keys(content)[0])
  }
  const stateLabel = item => {
    if (['published', 'scheduled'].includes(item.status)) {
      if (item.endsAt && new Date(item.endsAt) <= new Date()) return tr('Expired', 'Expirado')
      if (item.startsAt && new Date(item.startsAt) > new Date()) return labels.scheduled
      return tr('Active', 'Ativo')
    }
    return labels[item.status]
  }
  const activeButtons = form ? ['primary', 'secondary'].filter(kind => form[`${kind}Action`]) : []
  return <Content>
    <TabHeader><TabTitle>{tr('Announcements', 'Anúncios')}</TabTitle><FilterButton disabled={busy} onClick={() => open()}>{tr('New announcement', 'Novo anúncio')}</FilterButton></TabHeader>
    <p className="hint">{tr('Only one announcement can be active at a time. Dates use your local time zone.', 'Apenas um anúncio pode ficar ativo por vez. As datas usam seu fuso horário local.')}</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="tools">{['', ...states].map(value => <FilterButton key={value} $active={status === value} onClick={() => { setStatus(value); setPage(1) }}>{value ? labels[value] : tr('All', 'Todos')}</FilterButton>)}</div>
    {loading ? <p role="status">{tr('Loading…', 'Carregando…')}</p> : <div className="table-scroll"><Table><thead><Tr>{[tr('Title', 'Título'), 'Status', tr('Dates', 'Datas'), tr('Created / edited by', 'Criado / editado por'), tr('Actions', 'Ações')].map(label => <Th key={label}>{label}</Th>)}</Tr></thead><tbody>
      {items.map(item => <Tr key={item._id}>
        <Td>{localizedContent(item, i18n.language).title || tr('Untitled', 'Sem título')}<br /><small>v{item.revision}</small></Td>
        <Td>{stateLabel(item)}</Td>
        <Td>{item.startsAt ? new Date(item.startsAt).toLocaleString() : '—'}<br />{item.endsAt ? new Date(item.endsAt).toLocaleString() : '—'}</Td>
        <Td>{item.createdBy?.name || item.createdBy?.username || '—'}<br />{item.updatedBy?.name || item.updatedBy?.username || '—'}</Td>
        <Td className="actions"><div className="tools">
          {item.status !== 'archived' && <FilterButton disabled={busy} onClick={() => open(item)}>{tr('Edit', 'Editar')}</FilterButton>}
          <FilterButton disabled={busy} onClick={() => open(item, true)}>{tr('Duplicate', 'Duplicar')}</FilterButton>
          {(item.status === 'archived' ? ['restore', 'delete'] : ['publish', 'pause', 'archive']).map(name => <FilterButton key={name} disabled={busy} onClick={() => action(item, name)}>{{ publish: tr('Publish now', 'Publicar agora'), pause: tr('Pause', 'Pausar'), archive: tr('Archive', 'Arquivar'), restore: tr('Restore draft', 'Restaurar rascunho'), delete: tr('Delete permanently', 'Excluir definitivamente') }[name]}</FilterButton>)}
        </div></Td>
      </Tr>)}
    </tbody></Table>{!items.length && <p className="empty">{tr('No announcements.', 'Nenhum anúncio.')}</p>}</div>}
    {(hasMore || page > 1) && <div className="tools pagination"><FilterButton disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>{tr('Previous', 'Anterior')}</FilterButton><span>{page}</span><FilterButton disabled={!hasMore || loading} onClick={() => setPage(page + 1)}>{tr('Next', 'Próxima')}</FilterButton></div>}
    {form && <form noValidate onSubmit={event => { event.preventDefault(); save('draft') }}>
      <div className="editor-heading"><h3>{id ? tr('Edit announcement', 'Editar anúncio') : tr('Create announcement', 'Criar anúncio')}</h3><div className="editor-tools"><FilterButton type="button" onClick={exportJson}>{tr('Export JSON', 'Exportar JSON')}</FilterButton><FilterButton type="button" onClick={() => setJsonDialog(true)}>{tr('Import JSON', 'Importar JSON')}</FilterButton></div></div>
      <fieldset disabled={busy}><legend>{tr('Translations', 'Traduções')}</legend><div className="fields">
        <div className="language-tabs">{Object.keys(form.content).map(locale => <div key={locale} className={`language-tab${language === locale ? ' active' : ''}`}>
          <button type="button" aria-pressed={language === locale} onClick={() => setLanguage(locale)}>{localeName(locale)}</button>
          <button type="button" aria-label={`${tr('Remove language', 'Remover idioma')}: ${localeName(locale)}`} disabled={Object.keys(form.content).length === 1} onClick={() => removeLanguage(locale)}><IoClose /></button>
        </div>)}</div>
        {supportedLanguages.some(locale => !form.content[locale]) && <select className="add-language" aria-label={tr('Add language', 'Adicionar idioma')} value="" onChange={event => { const locale = event.target.value; set('content', { ...form.content, ...emptyTranslations([locale]) }); setLanguage(locale) }}><option value="" disabled>{tr('Add language', 'Adicionar idioma')}</option>{supportedLanguages.filter(locale => !form.content[locale]).map(locale => <option key={locale} value={locale}>{localeName(locale)}</option>)}</select>}
        <p className="hint">{tr('Blank translations fall back to English or the first completed language. Keep at least one language.', 'Traduções vazias usam o inglês ou o primeiro idioma preenchido. Mantenha ao menos um idioma.')}</p>
        <label>{tr('Title', 'Título')}<input maxLength={180} value={form.content[language]?.title || ''} onChange={event => translation('title', event.target.value)} /></label>
        <label>{tr('Body', 'Texto')}<div className="format-toolbar" role="toolbar" aria-label={tr('Text formatting', 'Formatação do texto')}>
          <FilterButton className="format-button" type="button" title={tr('Bold', 'Negrito')} aria-label={tr('Bold', 'Negrito')} onMouseDown={event => event.preventDefault()} onClick={() => formatBody('bold')}><strong>B</strong></FilterButton>
          <FilterButton className="format-button" type="button" title={tr('Italic', 'Itálico')} aria-label={tr('Italic', 'Itálico')} onMouseDown={event => event.preventDefault()} onClick={() => formatBody('italic')}><em>I</em></FilterButton>
          <FilterButton className="format-button" type="button" title={tr('External link', 'Link externo')} aria-label={tr('External link', 'Link externo')} onMouseDown={event => event.preventDefault()} onClick={() => formatBody('link')}>↗</FilterButton>
        </div><textarea ref={bodyRef} maxLength={5000} value={form.content[language]?.body || ''} onChange={event => translation('body', event.target.value)} /></label>
      </div></fieldset>
      <fieldset disabled={busy}><legend>{tr('Presentation', 'Apresentação')}</legend><div className="fields">
        <label>{tr('Public image URL (optional)', 'URL pública da imagem (opcional)')}<input type="url" maxLength={2048} value={form.imageUrl} onChange={event => set('imageUrl', event.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={form.dismissible} onChange={event => set('dismissible', event.target.checked)} />{tr('Allow closing with X / Escape / backdrop', 'Permitir fechar por X / Escape / fundo')}</label>
      </div></fieldset>
      <fieldset disabled={busy}><legend>{tr('Buttons (optional)', 'Botões (opcionais)')}</legend><div className="fields">
        <div className="action-editors">{activeButtons.map(kind => { const key = `${kind}Action`, value = form[key]; return <div key={kind} className="action-editor">
          <div className="action-heading"><strong>{kind === 'primary' ? tr('Primary button', 'Botão principal') : tr('Secondary button', 'Botão secundário')}</strong><FilterButton type="button" onClick={() => set(key, null)}>{tr('Remove button', 'Remover botão')}</FilterButton></div>
          <div className="grid">
            <label>{tr('Action', 'Ação')}<select value={value.type} onChange={event => set(key, { ...value, type: event.target.value, value: '' })}><option value="dismiss">{tr('Close', 'Fechar')}</option><option value="route">{tr('Internal link', 'Link interno')}</option><option value="url">{tr('External link', 'Link externo')}</option></select></label>
          </div>
          {value.type !== 'dismiss' && <label>{tr('Destination', 'Destino')}<input required type={value.type === 'url' ? 'url' : 'text'} placeholder={value.type === 'route' ? '/' : 'https://'} maxLength={2048} value={value.value} onChange={event => set(key, { ...value, value: event.target.value })} /></label>}
          <label>{kind === 'primary' ? tr('Primary button translation', 'Tradução do botão principal') : tr('Secondary button translation', 'Tradução do botão secundário')}<input maxLength={80} value={form.content[language]?.[`${kind}Label`] || ''} onChange={event => translation(`${kind}Label`, event.target.value)} /></label>
        </div> })}
        </div>
        {activeButtons.length < 2 && <div><FilterButton className="add-button" type="button" onClick={() => set(form.primaryAction ? 'secondaryAction' : 'primaryAction', { type: 'dismiss', value: '' })}><IoAdd />{activeButtons.length ? tr('Add second button (optional)', 'Adicionar segundo botão (opcional)') : tr('Add button', 'Adicionar botão')}</FilterButton></div>}
      </div></fieldset>
      {id && <label className="check"><input disabled={busy} type="checkbox" checked={reannounce} onChange={event => setReannounce(event.target.checked)} />{tr('Show again to browsers that already saw it (new revision)', 'Mostrar novamente nos navegadores que já viram (nova revisão)')}</label>}
      <div className="tools form-actions">
        <FilterButton className="save-action" disabled={busy} type="submit">{tr('Save as draft', 'Salvar como rascunho')}</FilterButton>
        <FilterButton className="save-action publish-action" disabled={busy} type="button" onClick={() => { setError(''); setPublication('published') }}>{tr('Publish', 'Publicar')}</FilterButton>
        <FilterButton className="save-action" disabled={busy} type="button" onClick={() => { setError(''); setPublication('scheduled') }}>{tr('Schedule', 'Agendar')}</FilterButton>
        <FilterButton type="button" disabled={busy} onClick={() => setPreview(true)}>{tr('Preview', 'Prévia')}</FilterButton>
        <FilterButton type="button" disabled={busy} onClick={() => setForm(null)}>{tr('Close editor', 'Fechar editor')}</FilterButton>
      </div>
    </form>}
    {preview && form && <AnnouncementModal announcement={form} language={language} preview onDismiss={() => setPreview(false)} />}
    {publication && form && <AnnouncementPublicationDialog mode={publication} initial={form} tr={tr} busy={busy} error={error} onCancel={() => setPublication(null)} onConfirm={dates => save(publication, dates)} />}
    {jsonDialog && form && <AnnouncementJsonDialog initialValue={JSON.stringify(announcementJsonData(form, supportedLanguages), null, 2)} tr={tr} onCancel={() => setJsonDialog(false)} onImport={importJson} />}
  </Content>
}
