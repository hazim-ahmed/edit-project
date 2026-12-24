import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'

// Runs public/catalog.js against a minimal in-memory DOM and a stubbed fetch, without installing packages.
const js = await readFile(new URL('./public/catalog.js', import.meta.url), 'utf8')
const html = await readFile(new URL('./public/catalog.html', import.meta.url), 'utf8')

// Area inputs stay type=number: Arabic/Hindi digits are not accepted there, which is documented in catalog.html.
assert.match(html, /id="area-min" type="number"/, 'area-min must stay type=number')
assert.match(html, /id="area-max" type="number"/, 'area-max must stay type=number')
assert.match(html, /id="area-error"[^>]*role="alert"[^>]*hidden/, 'area error should be a hidden alert tied to the inputs')
assert.match(html, /id="area-min"[^>]*aria-describedby="area-error"/, 'area-min should reference the area error')

const projects = [{
  id: '101', name: 'برج اختبار', district: 'حي الاختبار',
  units: [
    {n: 1, f: 1, r: 2, a: 80, s: 0, d: 'شمال'},
    {n: 2, f: 1, r: 3, a: 120, s: 1, d: 'جنوب'},
    {n: 3, f: 2, r: 2, a: 60, s: 2, d: 'شرق'},
  ],
  floorPlans: {},
}]

function makeEnvironment({apiOk = true, staticOk = true, pageUrl = 'https://example.test/catalog.html'} = {}) {
  const elements = new Map()
  const element = (selector) => {
    if (!selector.startsWith('#')) return null
    const id = selector.slice(1)
    if (!elements.has(id)) {
      const listeners = {}
      const attrs = {}
      elements.set(id, {
        id, value: '', textContent: '', hidden: false, dataset: {}, listeners, attrs,
        innerHTML: '',
        classList: {toggle() {}},
        setAttribute(name, value) { attrs[name] = String(value) },
        getAttribute(name) { return name in attrs ? attrs[name] : null },
        removeAttribute(name) { delete attrs[name] },
        addEventListener(type, fn) { (listeners[type] ||= []).push(fn) },
        querySelectorAll() { return [] },
        querySelector() { return null },
      })
    }
    return elements.get(id)
  }
  const fire = (id, type) => {
    for (const fn of element(`#${id}`).listeners[type] || []) fn({target: element(`#${id}`)})
  }
  const requests = []
  const fetch = async (url) => {
    requests.push(url)
    if (url === '/api/projects') {
      if (!apiOk) throw new Error('network down')
      return {ok: true, json: async () => ({data: projects})}
    }
    if (url === '/projects.json') {
      if (!staticOk) return {ok: false}
      return {ok: true, json: async () => projects}
    }
    throw new Error(`unexpected request ${url}`)
  }
  const location = {href: pageUrl, search: ''}
  const history = {replaceState(_state, _title, url) { location.href = String(url); location.search = new URL(location.href).search }}
  const context = {
    document: {querySelector: element, querySelectorAll: () => []},
    location, history, fetch, URL, URLSearchParams, AbortSignal,
    addEventListener() {},
    window: {addEventListener() {}},
    console,
  }
  context.window = context
  return {context, element, fire, requests}
}

const settle = () => new Promise((resolve) => setImmediate(resolve))

async function run(options) {
  const env = makeEnvironment(options)
  vm.runInNewContext(js, env.context, {filename: 'catalog.js'})
  await settle()
  await settle()
  return env
}

// Loading state is set synchronously before the fetch resolves.
{
  const env = makeEnvironment()
  vm.runInNewContext(js, env.context, {filename: 'catalog.js'})
  assert.equal(env.element('#units').attrs['aria-busy'], 'true', 'units should be busy while loading')
  assert.match(env.element('#units').innerHTML, /جارٍ تحميل الوحدات/, 'loading message should be shown')
  await settle(); await settle()
  assert.equal(env.element('#units').attrs['aria-busy'], 'false', 'busy flag should clear after load')
  assert.match(env.element('#units').innerHTML, /وحدة 1/, 'units should render after load')
  assert.deepEqual(env.requests, ['/api/projects'], 'API should be tried first when it succeeds')
}

// Valid range hides the error; an inverted range shows it and bounds the other input.
{
  const env = await run()
  env.element('#area-min').value = '50'
  env.element('#area-max').value = '40'
  env.fire('area-max', 'input')
  assert.equal(env.element('#area-error').hidden, false, 'inverted range should show the error')
  assert.equal(env.element('#area-min').attrs['aria-invalid'], 'true')
  assert.equal(env.element('#area-max').attrs['aria-invalid'], 'true')
  assert.equal(env.element('#area-min').attrs.max, '40', 'min input should be bounded by max')
  assert.equal(env.element('#area-max').attrs.min, '50', 'max input should be bounded by min')
  assert.match(env.element('#units').innerHTML, /نطاق المساحة غير صحيح/, 'results should explain the invalid range')
  assert.match(env.element('#result-count').textContent, /^عرض ٠ من/, 'no units should match an invalid range')

  env.element('#area-min').value = '30'
  env.element('#area-max').value = '100'
  env.fire('area-max', 'input')
  assert.equal(env.element('#area-error').hidden, true, 'fixing the range should hide the error')
  assert.equal(env.element('#area-min').attrs['aria-invalid'], 'false')
  assert.equal(env.element('#area-min').attrs.max, '100')
  assert.equal(env.element('#area-max').attrs.min, '30')
  assert.match(env.element('#units').innerHTML, /وحدة 1/, 'units should return once the range is valid')
}

// Clearing one bound removes its constraint on the other input.
{
  const env = await run()
  env.element('#area-min').value = '50'
  env.element('#area-max').value = '40'
  env.fire('area-max', 'input')
  env.element('#area-min').value = ''
  env.fire('area-min', 'input')
  assert.equal(env.element('#area-max').attrs.min, undefined, 'empty min should remove max input constraint')
  assert.equal(env.element('#area-error').hidden, true)
}

// If the API and the static snapshot both fail, the error state is announced and busy is cleared.
{
  const env = await run({apiOk: false, staticOk: false})
  assert.match(env.element('#units').innerHTML, /تعذر عرض الوحدات الآن/, 'error message should be shown')
  assert.match(env.element('#units').innerHTML, /role="alert"/, 'error should be announced')
  assert.match(env.element('#units').innerHTML, /id="retry"/, 'retry button should be offered')
  assert.equal(env.element('#units').attrs['aria-busy'], 'false', 'busy flag should clear after failure')
  assert.deepEqual(env.requests, ['/api/projects', '/projects.json'])
}

// Falls back to the static snapshot when the API is unavailable.
{
  const env = await run({apiOk: false})
  assert.match(env.element('#units').innerHTML, /وحدة 1/, 'static snapshot should render when API fails')
  assert.deepEqual(env.requests, ['/api/projects', '/projects.json'])
}

// Retry reloads the data after a failure.
{
  const env = await run({apiOk: false, staticOk: false})
  env.element('#retry').listeners.click.forEach((fn) => fn({}))
  await settle(); await settle()
  assert.deepEqual(env.requests.slice(2), ['/api/projects', '/projects.json'], 'retry should request data again')
}

console.log('Catalog behavior checks passed')
