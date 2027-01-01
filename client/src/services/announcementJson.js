import { emptyTranslations } from './announcementState.js'

const actionTypes = ['dismiss', 'route', 'url']
const translationFields = ['title', 'body', 'primaryLabel', 'secondaryLabel']

const cleanText = (value, maxLength) => typeof value === 'string' ? value.slice(0, maxLength) : ''

function portableAction(action) {
  if (!action) return null
  return { type: action.type, value: typeof action.value === 'string' ? action.value : '' }
}

export function announcementJsonData(form, languages) {
  const empty = emptyTranslations(languages)
  const content = Object.fromEntries(languages.map(locale => {
    const value = { ...empty[locale], ...(form.content?.[locale] || {}) }
    return [locale, Object.fromEntries(translationFields.map(field => [field, cleanText(value[field], field === 'body' ? 5000 : field === 'title' ? 180 : 80)]))]
  }))
  return {
    format: 'announcement',
    version: 1,
    content,
    imageUrl: cleanText(form.imageUrl, 2048),
    dismissible: Boolean(form.dismissible),
    primaryAction: portableAction(form.primaryAction),
    secondaryAction: portableAction(form.secondaryAction),
    startsAt: form.startsAt || '',
    endsAt: form.endsAt || '',
  }
}

function inputAction(value, name) {
  if (value == null) return null
  if (!value || typeof value !== 'object' || !actionTypes.includes(value.type)) throw new Error(`Invalid ${name} in JSON.`)
  return { type: value.type, value: cleanText(value.value, 2048) }
}

export function parseAnnouncementJson(raw, current, languages) {
  let parsed
  try { parsed = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('The JSON is not valid.') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !parsed.content || typeof parsed.content !== 'object' || Array.isArray(parsed.content)) throw new Error('The JSON must contain a content object.')
  const content = Object.fromEntries(languages.map(locale => {
    const baseLocale = locale.split('-')[0]
    const value = parsed.content[locale] || parsed.content[baseLocale]
    const source = value && typeof value === 'object' ? value : {}
    return [locale, Object.fromEntries(translationFields.map(field => [field, cleanText(source[field], field === 'body' ? 5000 : field === 'title' ? 180 : 80)]))]
  }))
  const result = { ...current, content }
  for (const key of ['imageUrl', 'startsAt', 'endsAt']) if (Object.hasOwn(parsed, key)) result[key] = cleanText(parsed[key], key === 'imageUrl' ? 2048 : 32)
  if (Object.hasOwn(parsed, 'dismissible')) {
    if (typeof parsed.dismissible !== 'boolean') throw new Error('dismissible must be true or false.')
    result.dismissible = parsed.dismissible
  }
  if (Object.hasOwn(parsed, 'primaryAction')) result.primaryAction = inputAction(parsed.primaryAction, 'primaryAction')
  if (Object.hasOwn(parsed, 'secondaryAction')) result.secondaryAction = inputAction(parsed.secondaryAction, 'secondaryAction')
  return result
}
