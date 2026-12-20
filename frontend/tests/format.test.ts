import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatDate,
  formatINR,
  getDeadlineMeta,
  getDaysLeft,
  isValidProductionApiUrl,
} from '../src/lib/formatUtils.ts'

test('formatINR formats Indian currency values cleanly', () => {
  assert.equal(formatINR(50000), '₹50,000')
  assert.equal(formatINR(150000), '₹1,50,000')
  assert.equal(formatINR(0), 'Fee Reimbursement / Variable')
  assert.equal(formatINR(null), '—')
  assert.equal(formatINR(undefined), '—')
})

test('formatDate handles null and ISO dates', () => {
  assert.equal(formatDate(null), 'Rolling / TBA')
  assert.match(formatDate('2027-03-31'), /2027/)
})

test('getDeadlineMeta classifies urgency tones accurately', () => {
  const base = new Date('2026-12-20T00:00:00')
  assert.deepEqual(getDeadlineMeta(null, base), { label: 'Open / TBA', tone: 'none' })
  assert.deepEqual(getDeadlineMeta('2026-12-19', base), { label: 'Closed', tone: 'closed' })
  assert.deepEqual(getDeadlineMeta('2026-12-20', base), { label: 'Due today', tone: 'urgent' })
  assert.deepEqual(getDeadlineMeta('2026-12-30', base), { label: '10d left', tone: 'urgent' })
  assert.deepEqual(getDeadlineMeta('2027-01-19', base), { label: '30d left', tone: 'soon' })
  assert.deepEqual(getDeadlineMeta('2027-03-20', base), { label: '90d left', tone: 'normal' })
  assert.equal(getDaysLeft('2026-12-25', base), 5)
})

test('isValidProductionApiUrl blocks empty and localhost URLs', () => {
  assert.equal(isValidProductionApiUrl(''), false)
  assert.equal(isValidProductionApiUrl('http://localhost:8000'), false)
  assert.equal(isValidProductionApiUrl('http://127.0.0.1:8000'), false)
  assert.equal(isValidProductionApiUrl('https://scholarconnect-api-dgud.onrender.com'), true)
})
