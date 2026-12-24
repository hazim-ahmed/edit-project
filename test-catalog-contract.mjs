import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Guard the public catalog's filter, URL and status contracts without requiring a browser DOM dependency.
const js = await readFile(new URL('./public/catalog.js', import.meta.url), 'utf8')
const html = await readFile(new URL('./public/catalog.html', import.meta.url), 'utf8')
const css = await readFile(new URL('./public/catalog.css', import.meta.url), 'utf8')

for (const id of ['unit-search', 'floor', 'rooms', 'area-min', 'area-max', 'reset', 'stats-scope', 'status-filters', 'result-count', 'units']) {
  assert.match(html, new RegExp(`id="${id}"`), `catalog.html should define #${id}`)
  assert.match(js, new RegExp(`['"#]${id}['"]?`), `catalog.js should reference #${id}`)
}

assert.match(js, /function updateUrl\(\)/, 'filters should be written to the URL')
assert.match(js, /searchParams\.set\(key, value\)/, 'non-empty filters should be written to the URL')
assert.match(js, /searchParams\.delete\(key\)/, 'empty filters should be removed from the URL')
assert.match(js, /function applyUrlState\(\)/, 'filters should be restored from the URL on load')
assert.match(js, /applyUrlState\(\)\s*\n\s*\} catch/, 'URL state should be applied after data loads')
assert.match(js, /window\.addEventListener\('popstate'/, 'back/forward should re-apply URL filters')
assert.match(js, /state\.pending = \{floor: '', rooms: ''\}/, 'pending URL filters should be cleared after use')
assert.match(js, /function resetFilters\(\)/, 'reset should use one shared routine')
assert.match(js, /\$\('#reset'\)\.addEventListener\('click', resetFilters\)/, 'reset button should clear all filters')
assert.match(js, /data-reset/, 'empty state should offer a reset action')
assert.match(js, /function areaInvalid\(\)/, 'area range should be validated')
assert.match(js, /نطاق المساحة غير صحيح/, 'invalid area range should show a clear message')
assert.match(js, /function scopeLabel\(\)/, 'result counts should state their scope')
assert.match(js, /\$\('#stats-scope'\)\.textContent/, 'status counts should explain their scope')
assert.doesNotMatch(js, /\b\d{2,}\s*(?:ريال|SAR)/, 'catalog code must not hardcode prices')

assert.match(css, /\.unit-actions a:focus-visible/, 'links should have a visible focus style')
assert.match(css, /\.stats-scope\{/, 'scope note should be styled')

console.log('Catalog contract checks passed')
