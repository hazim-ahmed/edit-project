import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validPlan} from './public/schema.js'

// Guard the editor's key UI contracts without requiring a browser DOM dependency.
const app = await readFile(new URL('./public/app.js', import.meta.url), 'utf8')
assert.match(app, /const preview=\(\)=>/, 'project editor should build a live building preview')
assert.match(app, /editor-preview-floor/, 'preview should render individual floors')
assert.match(app, /refreshFloorPlans\(\)/, 'floor-plan rows should refresh when floor count changes')
assert.match(app, /bindFloorUploads\(\)/, 'newly-rendered floor upload buttons should be rebound')
assert.match(app, /uploadPlan\(file,'floor',f\)/, 'floor uploads should be associated with the selected floor')
assert.match(app, /picker\.click\(\)/, 'floor upload should not replace the unsaved editor form')
assert.match(app, /f>height\(x\|\|p\)/, 'new floor plans should require saving floor structure first')
assert.match(app, /floorPlans=\{\.\.\.next\[i\]\.floorPlans,\[f\]:url\}/, 'uploaded floor plan should be saved under its floor')
assert.match(app, /droppedPlans/, 'removing floors should account for linked floor plans')
assert.match(app, /type="submit" class="primary"/, 'save button should explicitly submit the editor form')
assert.match(app, /floors\.validity\.valid&&\+floors\.value<=200/, 'invalid floor counts should not create plan rows')
assert.match(app, /uploadPlan\(file,'unit',\+v\.n\)/, 'unit uploads should be associated with the unit number')
assert.match(app, /<h2 class="editor-modal-title">'\+esc\(title\)\+'<\/h2>/, 'modal title should be escaped')
assert.match(app, /form\.elements\.floors&&\+form\.elements\.floors\.value!==height\(x\|\|p\)/, 'floor upload should require unsaved floor-count changes to be saved first')
assert.match(app, /field\('n','رقم الوحدة',[^;]*'number','required min=1 max=99999'\)/, 'unit number should enforce schema bounds')
assert.match(app, /field\('a','المساحة بالمتر المربع',[^)]*'number','required min=0\.01 max=100000 step=any'\)/, 'unit area should enforce schema bounds')
assert.match(app, /field\('roof','مساحة السطح بالمتر المربع \(اختياري\)',[^)]*'number','min=0\.01 max=100000 step=any'\)/, 'unit roof area should enforce schema bounds')
assert.match(app, /field\('r','عدد الغرف',[^)]*'number','required min=1 max=100'\)/, 'unit rooms should enforce schema bounds')
assert.match(app, /await commit\(next,i\);if\(x\)x\.floorPlans=\{\.\.\.x\.floorPlans,\[f\]:url\}/, 'x.floorPlans should only update after commit succeeds')
assert.match(app, /const url=await uploadPlan\(file,'floor',f\);uploaded=true;next\[i\]\.floorPlans=\{\.\.\.next\[i\]\.floorPlans,\[f\]:url\};if\(!valid\(next\)\)/, 'bindFloorUploads should validate the updated plan before commit')
assert.match(app, /if\(!valid\(next\)\)throw Error\([^)]+\)\s+uploaded=file\?await uploadPlan\(file,'unit',\+v\.n\):null/, 'unit save should validate before uploading')
assert.match(app, /تم رفع المخطط ولكن تعذر حفظ البيانات؛ الملف قد يبقى دون ربط\. /, 'failed commit after upload should surface a clear message and orphan warning')

assert.equal(validPlan('/api/plans?project=alpha&kind=floor&id=4&ext=pdf'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=unit&id=42&ext=png'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=floor&id=0&ext=pdf'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=other&id=4&ext=pdf'), false)

console.log('Editor behavior contract checks passed')
