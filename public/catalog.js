const $ = (selector) => document.querySelector(selector)
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]))
const labels = ['متاحة', 'محجوزة', 'مباعة']
const state = {projects: [], project: '', status: -1, view: 'cards', pending: {floor: '', rooms: ''}}
const digits = (value) => String(value).replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
const number = (value) => new Intl.NumberFormat('ar-SA', {maximumFractionDigits: 2}).format(value)

function currentProject() { return state.projects.find((project) => project.id === state.project) }
function allUnits() { return state.projects.flatMap((project) => project.units.map((unit) => ({...unit, project}))) }
function currentUnits() { return allUnits().filter(({project}) => !state.project || state.project === project.id) }
function scopeLabel() { const project = currentProject(); return project ? `في مشروع ${project.name}` : 'في جميع المشاريع' }
function areaInvalid() {
  const min = $('#area-min').value
  const max = $('#area-max').value
  return min !== '' && max !== '' && Number(min) > Number(max)
}
function filteredUnits() {
  if (areaInvalid()) return []
  const query = digits($('#unit-search').value.trim())
  const floor = $('#floor').value
  const rooms = $('#rooms').value
  const min = $('#area-min').value === '' ? -Infinity : Number($('#area-min').value)
  const max = $('#area-max').value === '' ? Infinity : Number($('#area-max').value)
  return currentUnits().filter((unit) =>
    (state.status === -1 || unit.s === state.status) &&
    (!query || String(unit.n).includes(query)) &&
    (!floor || unit.f === Number(floor)) &&
    (!rooms || unit.r === Number(rooms)) && unit.a >= min && unit.a <= max
  )
}
function updateUrl() {
  const url = new URL(location.href)
  if (state.project) url.searchParams.set('project', state.project)
  else url.searchParams.delete('project')
  if (state.status >= 0) url.searchParams.set('status', String(state.status))
  else url.searchParams.delete('status')
  for (const id of ['unit-search','floor','rooms','area-min','area-max']) {
    const value = $(`#${id}`).value
    const key = id === 'unit-search' ? 'unit' : id
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  history.replaceState(null, '', url)
}
function applyUrlState() {
  const params = new URLSearchParams(location.search)
  state.project = state.projects.some((project) => project.id === params.get('project')) ? params.get('project') : ''
  state.status = ['0','1','2'].includes(params.get('status')) ? Number(params.get('status')) : -1
  $('#unit-search').value = params.get('unit') || ''
  $('#area-min').value = params.get('area-min') || ''
  $('#area-max').value = params.get('area-max') || ''
  state.pending = {floor: params.get('floor') || '', rooms: params.get('rooms') || ''}
  render()
}
function renderProjects() {
  const search = $('#project-search').value.trim().toLocaleLowerCase('ar')
  const projects = state.projects.filter((project) => `${project.name} ${project.district} ${project.id}`.toLocaleLowerCase('ar').includes(search))
  $('#project-list').innerHTML = `<button type="button" data-project="" aria-pressed="${!state.project}">جميع المشاريع<small>${number(allUnits().length)} وحدة</small></button>` + projects.map((project) => `<button type="button" data-project="${escapeHtml(project.id)}" aria-pressed="${project.id === state.project}">${escapeHtml(project.name)}<small>${escapeHtml(project.id)} · ${number(project.units.length)} وحدة</small></button>`).join('')
  $('#project-list').querySelectorAll('button').forEach((button) => button.addEventListener('click', () => {
    state.project = button.dataset.project
    state.status = -1
    updateUrl()
    render()
  }))
}
function renderFilters() {
  const units = currentUnits()
  for (const [id, key, label] of [['floor','f','كل الأدوار'], ['rooms','r','الكل']]) {
    const select = $(`#${id}`)
    const previous = select.value
    const values = [...new Set(units.map((unit) => unit[key]))].sort((a, b) => a - b)
    select.innerHTML = `<option value="">${label}</option>` + values.map((value) => `<option value="${value}">${id === 'floor' ? `الدور ${number(value)}` : `${number(value)} ${value === 1 ? 'غرفة' : value === 2 ? 'غرفتان' : 'غرف'}`}</option>`).join('')
    const requested = previous || state.pending[id === 'floor' ? 'floor' : 'rooms']
    select.value = values.includes(Number(requested)) && requested !== '' ? requested : ''
  }
  state.pending = {floor: '', rooms: ''}
}
function renderStats() {
  const units = currentUnits()
  $('#status-filters').innerHTML = [-1,0,1,2].map((status) => `<button type="button" data-status="${status}" aria-pressed="${state.status === status}"><strong>${number(status < 0 ? units.length : units.filter((unit) => unit.s === status).length)}</strong>${status < 0 ? 'الإجمالي' : labels[status]}</button>`).join('')
  $('#stats-scope').textContent = `أعداد الحالات ${scopeLabel()}، قبل تطبيق باقي الفلاتر.`
  $('#status-filters').querySelectorAll('button').forEach((button) => button.addEventListener('click', () => {
    state.status = Number(button.dataset.status)
    updateUrl()
    renderStats()
    renderUnits()
  }))
}
function unitCard(unit) {
  const projectName = escapeHtml(unit.project.name)
  const projectUrl = `/?project=${encodeURIComponent(unit.project.id)}`
  const message = encodeURIComponent(`مرحبًا، أرغب بالاستفسار عن الوحدة رقم ${unit.n} في مشروع ${unit.project.name} (${unit.project.id}). هل هي متاحة؟`)
  return `<article class="unit-card"><div class="unit-top"><div><h3>وحدة ${escapeHtml(unit.n)}</h3><small>مشروع ${escapeHtml(unit.project.id)}</small></div><span class="badge s${unit.s}">${labels[unit.s]}</span></div><p class="unit-project">${projectName}</p><dl class="unit-details"><div><dt>الدور</dt><dd>${number(unit.f)}</dd></div><div><dt>عدد الغرف</dt><dd>${number(unit.r)}</dd></div><div><dt>المساحة</dt><dd>${number(unit.a)} م²</dd></div><div><dt>الواجهة</dt><dd>${escapeHtml(unit.d) || 'غير محددة'}</dd></div>${unit.roof ? `<div><dt>مساحة السطح</dt><dd>${number(unit.roof)} م²</dd></div>` : ''}</dl><div class="unit-actions"><a href="${projectUrl}">مخطط المشروع</a>${unit.project.floorPlans?.[unit.f] ? `<a href="${escapeHtml(unit.project.floorPlans[unit.f])}" target="_blank" rel="noopener noreferrer">مخطط الدور</a>` : ''}${unit.plan ? `<a href="${escapeHtml(unit.plan)}" target="_blank" rel="noopener noreferrer">مخطط الوحدة</a>` : ''}${unit.s === 0 ? `<a href="https://wa.me/966539871839?text=${message}" target="_blank" rel="noopener noreferrer">استفسر عن الوحدة</a>` : ''}</div></article>`
}
function setBound(input, name, value) {
  if (value === '') input.removeAttribute(name)
  else input.setAttribute(name, value)
}
function syncAreaFields() {
  const min = $('#area-min')
  const max = $('#area-max')
  const invalid = areaInvalid()
  for (const input of [min, max]) input.setAttribute('aria-invalid', String(invalid))
  setBound(min, 'max', max.value)
  setBound(max, 'min', min.value)
  $('#area-error').hidden = !invalid
}
function renderUnits() {
  const units = filteredUnits()
  const invalid = areaInvalid()
  syncAreaFields()
  $('#units').classList.toggle('list', state.view === 'list')
  $('#result-count').textContent = `عرض ${number(units.length)} من ${number(currentUnits().length)} وحدة ${scopeLabel()}`
  $('#units').innerHTML = units.length
    ? units.map(unitCard).join('')
    : `<div class="empty"><h3>${invalid ? 'نطاق المساحة غير صحيح' : 'لا توجد وحدات مطابقة'}</h3><p>${invalid ? 'الحد الأدنى للمساحة أكبر من الحد الأقصى. عدّل القيمتين ثم أعد المحاولة.' : 'جرّب تعديل الفلاتر أو اختيار مشروع آخر.'}</p><button type="button" data-reset>إعادة ضبط الفلاتر</button></div>`
}
function render() {
  const project = currentProject()
  $('#project-title').textContent = project ? project.name : 'جميع المشاريع'
  $('#district-label').textContent = project?.district || 'مشاريع سكنية في جدة'
  $('#project-plan').hidden = !project
  if (project) $('#project-plan').href = `/?project=${encodeURIComponent(project.id)}`
  renderProjects()
  renderFilters()
  renderStats()
  renderUnits()
  updateUrl()
}
function resetFilters() {
  for (const id of ['unit-search','area-min','area-max','floor','rooms','project-search']) $(`#${id}`).value = ''
  state.status = -1
  state.pending = {floor: '', rooms: ''}
  updateUrl()
  render()
}
async function load() {
  $('#units').setAttribute('aria-busy', 'true')
  $('#units').innerHTML = '<div class="empty"><h3>جارٍ تحميل الوحدات…</h3></div>'
  try {
    // The public API exposes current GitHub data when configured; otherwise use the deployed snapshot.
    let data
    let fromApi = false
    try {
      const response = await fetch('/api/projects', {cache:'no-store', signal: AbortSignal.timeout(8000)})
      if (response.ok) {
        data = (await response.json()).data
        fromApi = Array.isArray(data)
      }
    } catch { /* Static/local hosting can have no API. */ }
    if (!Array.isArray(data)) {
      const response = await fetch('/projects.json', {cache:'no-store', signal: AbortSignal.timeout(8000)})
      if (!response.ok) throw Error('Failed to load project data')
      data = await response.json()
    }
    if (!Array.isArray(data) || !data.every((project) => Array.isArray(project.units))) throw Error('Invalid project data')
    $('#data-source').textContent = fromApi ? 'البيانات مأخوذة من سجل المشاريع عند فتح الصفحة؛ يرجى تأكيد التوفر قبل الحجز.' : 'نسخة منشورة قد لا تتضمن أحدث تغييرات الوحدات؛ يرجى تأكيد التوفر قبل الحجز.'
    state.projects = data.filter((project) => /^\d+$/.test(project.id) && project.id !== '222')
    if (!state.projects.length) throw Error('No public projects')
    applyUrlState()
  } catch {
    $('#result-count').textContent = 'تعذر تحميل بيانات الوحدات'
    $('#units').innerHTML = '<div class="empty" role="alert"><h3>تعذر عرض الوحدات الآن</h3><p>تحقق من اتصالك ثم أعد المحاولة.</p><button id="retry" type="button">إعادة المحاولة</button></div>'
    $('#retry').addEventListener('click', load)
  } finally {
    $('#units').setAttribute('aria-busy', 'false')
  }
}
$('#project-search').addEventListener('input', renderProjects)
for (const id of ['unit-search','area-min','area-max','floor','rooms']) $(`#${id}`).addEventListener(id === 'floor' || id === 'rooms' ? 'change' : 'input', () => { updateUrl(); renderUnits() })
$('#reset').addEventListener('click', resetFilters)
window.addEventListener('popstate', () => { if (state.projects.length) applyUrlState() })
$('#units').addEventListener('click', (event) => { if (event.target.closest('[data-reset]')) resetFilters() })
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  state.view = button.dataset.view
  document.querySelectorAll('[data-view]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)))
  renderUnits()
}))
load()
