const pw=require('playwright');
require('node:fs').mkdirSync('tests/output',{recursive:true});
(async()=>{
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try {
 const phone=process.argv.includes('phone')
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:768},isMobile:phone,hasTouch:phone});
 page.on('pageerror',e=>console.log(e));page.on('console',m=>console.log(m.type(),m.text().substring(0,900)))
 await page.route('http://valley.test/**',r=>{const path=new URL(r.request().url()).pathname.slice(1)||'index.html'; if(!require('fs').existsSync(path)) return r.fulfill({status:404});return r.fulfill({path})});
  const local=require("url").pathToFileURL(require("path").resolve("毕棚沟·和你再走一次.html")).href;
 await page.goto(process.argv.includes("file")?local:"http://valley.test/");
 const shot=async file=>{await page.screenshot({path:'tests/output/'+(phone?'mobile-':'')+file+'.jpg',quality:90,timeout:18000})}
 const wait=t=>page.waitForTimeout(t);
 const click=s=>page.locator(s).click({timeout:12000})
 await wait(400);await shot(phone?'phone':'screen');
 if(process.argv.includes('walk')){
 await click('#begin-button');await wait(3300);require('node:assert/strict').equal(await page.locator('#flat').isVisible(),false); await shot(phone?'phone3d':'scene');
 if(process.argv.includes('all')){
 for(let i=0;i<3;i++){
  console.log("travel",i,Date.now());
  await click('#go');await page.waitForSelector('#memory-dialog[open]',{timeout:45000});await wait(500);
  if(i===0)await shot('first');await click('#collect-memory');await wait(950);await shot('stop'+i);
 }
 await click('#go');await wait(2900);await shot('wish');
 const w=await page.locator('#wish-button').boundingBox();
  if(phone){
  const cdp=await page.context().newCDPSession(page);
  const hold=async ms=>{
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:w.x+w.width/2,y:w.y+w.height/2}]});
   await wait(ms);await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})
  };
  await hold(160);await wait(130);
  console.log("release",await page.locator("body").getAttribute("data-phase"));
  await hold(2450);
 }else{
  await page.mouse.move(w.x+15,w.y+18);await page.mouse.down();await wait(2250);await page.mouse.up();
 }await wait(2400);await shot('letter');
 require('node:assert/strict').equal(await page.locator('body').getAttribute('data-phase'),'letter');console.log('OK');
 } 
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
