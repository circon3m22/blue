// Browser integration, staged castle room. Run against a local go2 HTTP server.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const base=process.argv[2]||'http://127.0.0.1:8137/'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:780,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}
  })
  // Expose only in this test document. After staging, every choice is native keyboard input.
  await page.route('**/keep.js*',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('return {stage,tick,',`
      window.fixture={get room(){return R?.id},get solved(){return save.flags.b1},open(){
        save.started=save.flags.cart=true;enter('b1','b5')
        save.flags['b1!']=true;collect(props.find(p=>p.kind==='p213'))
      }}
      return {stage,tick,`)
    await route.fulfill({response,body})
  })
  await page.goto(base+'index.html?chapterStart=select#castle',{waitUntil:'domcontentloaded',timeout:120000})
  await page.waitForFunction(()=>window.fixture?.room==='out'&&document.getElementById('goatBoot').dataset.state==='ready',null,{timeout:150000})
  assert.equal(await page.evaluate(()=>window.go2Portrait),false)
  await page.evaluate(()=>fixture.open())
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Центр')
  await page.keyboard.press('Shift')
  assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none')
  for(const key of ['Enter','Space','Tab','Tab','Enter'])await page.keyboard.press(key)
  assert.deepEqual(await page.evaluate(()=>[fixture.room,fixture.solved]),['b1',true])
  assert.deepEqual(errors,[])
}finally{await browser.close()}
