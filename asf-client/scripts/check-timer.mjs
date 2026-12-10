// Offline check of getPhase in src/lib/festTimer.js (follows the live portal state). Run: npm run check:timer
import assert from 'node:assert/strict'
import { getPhase } from '../src/lib/festTimer.js'

const NOW = Date.parse('2026-12-10T12:00:00+06:00')
const FEST = { festStart: '2027-03-18T00:00:00+06:00', festEnd: '2027-03-20T23:59:59+06:00' }
const OPENS = '2027-01-05T10:00:00+06:00', CLOSES = '2027-02-20T23:59:00+06:00'
let n = 0
const t = (name, fn) => { fn(); n++; console.log('ok', name) }

t('scheduled portal: counts down to its opening', () => {
  const p = getPhase(NOW, { ...FEST, opens: OPENS, closes: CLOSES, state: 'coming_soon' })
  assert.equal(p.key, 'before-open'); assert.equal(p.target, Date.parse(OPENS))
})
t('soon with no date: counts to the festival, says dates are coming', () => {
  const p = getPhase(NOW, { ...FEST, opens: null, closes: null, state: 'coming_soon' })
  assert.equal(p.key, 'before-fest'); assert.match(p.caption, /announced soon/)
})
t('open with an end: counts down to closing', () => {
  const p = getPhase(NOW, { ...FEST, opens: null, closes: CLOSES, state: 'open' })
  assert.equal(p.key, 'open'); assert.equal(p.target, Date.parse(CLOSES))
})
t('open with no end: counts to the festival', () => {
  const p = getPhase(NOW, { ...FEST, opens: null, closes: null, state: 'open' })
  assert.equal(p.key, 'open'); assert.equal(p.target, Date.parse(FEST.festStart))
})
t('closed by hand: counts to the festival, says closed', () => {
  const p = getPhase(NOW, { ...FEST, opens: OPENS, closes: CLOSES, state: 'closed' })
  assert.equal(p.key, 'before-fest'); assert.equal(p.caption, 'Registration is closed.')
})
t('festival on / over', () => {
  assert.equal(getPhase(Date.parse('2027-03-19T10:00:00+06:00'), { ...FEST, state: 'closed' }).key, 'live')
  assert.equal(getPhase(Date.parse('2027-04-01T10:00:00+06:00'), { ...FEST, state: 'closed' }).key, 'over')
})
t('no state: old behaviour is unchanged (admin preview)', () => {
  assert.equal(getPhase(NOW, { ...FEST, opens: OPENS, closes: CLOSES }).key, 'before-open')
  assert.equal(getPhase(NOW, { ...FEST, opens: '', closes: '' }).key, 'before-fest')
  assert.equal(getPhase(Date.parse('2027-01-10T00:00:00+06:00'), { ...FEST, opens: OPENS, closes: CLOSES, paused: true }).key, 'paused')
})
console.log(`All ${n} checks passed.`)
