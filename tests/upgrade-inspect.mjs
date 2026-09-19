import {chromium} from 'playwright';
const b=await chromium.launch({args:['--no-sandbox']});
for(const [width,height] of [[1440,960],[1024,768],[768,1024],[390,844],[320,640],[844,390]]){
 const p=await b.newPage({viewport:{width,height}});p.on('pageerror',e=>console.log('ERROR',width,e.message));p.on('console',e=>{if(e.type()==='error')console.log('CONSOLE',e.text())});await p.goto('http://localhost:3000');await p.locator('.cm-content').waitFor();await p.waitForTimeout(350);
 console.log(width,height,'overflow',await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight,innerHeight]),'preview',await p.locator('.preview-panel').isVisible(),'sidebar',await p.locator('.sidebar').isVisible());
 await p.screenshot({path:`tests/workspace-${width}.png`});
 await p.getByRole('button',{name:/^Design/}).click();await p.screenshot({path:`tests/themes-${width}.png`});
 await p.getByRole('tab',{name:'Layout',exact:true}).click();await p.getByRole('button',{name:'Two columns',exact:true}).click();await p.screenshot({path:`tests/layout-${width}.png`});
 await p.getByRole('tab',{name:'Custom CSS',exact:true}).click();await p.getByRole('button',{name:'Start with an example'}).click();await p.screenshot({path:`tests/css-${width}.png`});
 await p.close();
}
await b.close();
