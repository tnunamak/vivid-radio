// Exercise the offline reviewer flow with real media. No answers are exported.
import {chromium} from "playwright-core"
import {resolve} from "node:path"
import {pathToFileURL} from "node:url"
import assert from "node:assert/strict"
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome"})
try{
  const page=await browser.newPage({viewport:{width:390,height:780},offline:true})
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  await page.goto(pathToFileURL(resolve(process.argv[2],"index.html")).href)
  assert.equal(await page.isDisabled("#tB"),true)
  await page.evaluate(()=>{document.querySelector("video").defaultPlaybackRate=8})
  for(const take of ["A","B","C"]){
    assert.ok(await page.isHidden("#s2"))
    await page.click("#t"+take)
    await page.waitForFunction(l=>{const v=document.querySelector("video");return v.dataset.l===l&&v.ended},take)
  }
  await page.fill("#obs","Automation check")
  await page.click("#cont")
  assert.ok(await page.isVisible("#s3"))
  assert.ok(await page.isDisabled("#next"))
  for(const name of ["on","pref","conf"])await page.locator("input[name="+name+"]").first().check()
  await page.click("#next")
  assert.ok(await page.isDisabled("#tB"))
  assert.ok(await page.isHidden("#s3"))
  assert.deepEqual(errors,[])
  console.log("Offline media, question order and second-case reset passed. No ballot submitted.")
}finally{await browser.close()}
