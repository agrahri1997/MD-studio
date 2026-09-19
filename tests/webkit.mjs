import {webkit} from 'playwright';import assert from 'node:assert/strict';
const b=await webkit.launch();const errors=[];
for(const [width,height] of [[390,844],[820,1180],[1440,960]]){
 const p=await b.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});p.on('pageerror',e=>errors.push(`${width}: ${e.message}`));await p.goto('http://localhost:3000');await p.locator('[aria-label="Markdown editor"]').waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 await p.getByRole('button',{name:/^Design/}).click();await p.getByRole('button',{name:'Research Paper',exact:true}).click();await p.getByRole('tab',{name:'Custom CSS',exact:true}).click();await p.getByRole('button',{name:'Start with an example'}).click();await p.getByRole('button',{name:'View document',exact:true}).click();await p.waitForTimeout(200);assert.equal(await p.locator('.paper .document-body').evaluate(e=>getComputedStyle(e).columnCount),'2');assert.ok((await p.locator('.paper').boundingBox()).width<(await p.locator('.preview-scroll').boundingBox()).width);
 if(width===390){await p.getByRole('button',{name:'Export document',exact:true}).click();await p.getByRole('button',{name:/PDF quality preview/}).click();await p.locator('.pdf-canvas-stage canvas').waitFor({timeout:60000});await p.waitForFunction(()=>!document.querySelector('.pdf-render-status'));assert.ok((await p.locator('.pdf-canvas-stage canvas').getAttribute('width'))>0);await p.screenshot({path:'tests/webkit-mobile-pdf.png'});}
 console.log(`PASS WebKit ${width}×${height}: responsive layout, two columns, custom CSS${width===390?', PDF renderer':''}`);await p.close();
}
assert.deepEqual(errors,[]);await b.close();
