import { createElement } from 'react'
import { safeAction } from './announcementState.js'

const tokenPattern = /(\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\))/

function inline(value, keyPrefix) {
  const result = []
  const muted = text => createElement('span', { className: 'announcement-markdown-muted' }, text)
  let remaining = value
  let index = 0
  while (remaining) {
    const match = remaining.match(tokenPattern)
    if (!match) { result.push(muted(remaining)); break }
    const before = remaining.slice(0, match.index)
    if (before) result.push(muted(before))
    if (match[2]) result.push(createElement('strong', { key: `${keyPrefix}-bold-${index}` }, match[2]))
    else if (match[3]) result.push(createElement('em', { key: `${keyPrefix}-italic-${index}` }, match[3]))
    else if (safeAction({ type: 'url', value: match[5] })) result.push(createElement('a', { key: `${keyPrefix}-link-${index}`, href: match[5], target: '_blank', rel: 'noopener noreferrer' }, match[4]))
    else result.push(muted(match[0]))
    remaining = remaining.slice(match.index + match[0].length)
    index += 1
  }
  return result
}

export function renderAnnouncementMarkdown(value) {
  return String(value || '').split('\n').flatMap((line, index, lines) => [
    ...inline(line, `line-${index}`),
    ...(index < lines.length - 1 ? [createElement('br', { key: `line-break-${index}` })] : []),
  ])
}
