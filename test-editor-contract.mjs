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

assert.equal(validPlan('/api/plans?project=alpha&kind=floor&id=4&ext=pdf'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=unit&id=42&ext=png'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=floor&id=0&ext=pdf'), true)
assert.equal(validPlan('/api/plans?project=alpha&kind=other&id=4&ext=pdf'), false)

console.log('Editor behavior contract checks passed')
