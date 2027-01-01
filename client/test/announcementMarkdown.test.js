import test from 'node:test'
import assert from 'node:assert/strict'
import { renderAnnouncementMarkdown } from '../src/services/announcementMarkdown.js'

test('announcement markdown renders safe formatting and line breaks', () => {
  const nodes = renderAnnouncementMarkdown('**Bold** and *italic*\n[Site](https://example.com) [Unsafe](javascript:alert(1))')
  assert.equal(nodes.some(node => node?.type === 'strong'), true)
  assert.equal(nodes.some(node => node?.props?.className === 'announcement-markdown-muted'), true)
  assert.equal(nodes.some(node => node?.type === 'em'), true)
  assert.equal(nodes.some(node => node?.type === 'br'), true)
  const link = nodes.find(node => node?.type === 'a')
  assert.equal(link.props.href, 'https://example.com')
  assert.equal(nodes.some(node => node?.props?.className === 'announcement-markdown-muted' && String(node.props.children).includes('javascript:')), true)
})
