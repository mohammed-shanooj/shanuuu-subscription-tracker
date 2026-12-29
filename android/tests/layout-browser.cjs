const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs');const {pathToFileURL}=require('node:url');
const web=path.resolve(process.argv[2]),output=path.resolve(process.argv[3]);fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:393,height:780},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{
 const handlers={};for(const n of ['trackerAuth','syncReminders','savePlans','requestNotifications','testNotification','openSettings','settingsAction','shareFile','contactSupport','startTrial'])handlers[n]={postMessage:(value)=>{(window.__mockCalls??=[]).push({name:n,value})}};
 window.webkit={messageHandlers:handlers};
 });
 await page.goto(pathToFileURL(path.join(web,'index.html')).href);
 await page.waitForFunction(()=>typeof enterTracker==='function'&&typeof settingsV2==='function');
 await page.evaluate(()=>{
  const now=new Date();const make=(id,name,amount,type,days,category)=>({id,name,amount,type,currency:'INR',cycle:'monthly',date:plusDays(today(),days),anchor:plusDays(today(),days),auto:type==='recurring',renewal:0,notes:'',remind:true,category});
  enterTracker({id:'preview-account',email:'preview@example.invalid',name:'Demo',memberId:'sbt-11111',provider:'email'}, {items:[make('a','JioHotstar',40,'manual',26,'Entertainment'),make('b','Apple Music',239,'recurring',27,'Music'),make('c','YouTube Premium',299,'recurring',28,'Entertainment')],currency:'INR',demo:false},Date.now()-6*86400000);
  window.receiveReminderStatus({authorization:'authorized',pending:25,total:25,nextReminder:Date.now()+25*86400000,errors:0,alertsEnabled:true});
 });
 await page.screenshot({path:path.join(output,'home.png')});
 await page.locator('.home-upcoming').scrollIntoViewIfNeeded();
 await page.screenshot({path:path.join(output,'upcoming.png')});
 await page.evaluate(()=>window.scrollTo(0,0));
 const home=await page.evaluate(()=>({membership:document.querySelector('.membership-banner').getBoundingClientRect().top,estimate:document.querySelector('.home-estimate').getBoundingClientRect().top,upcoming:document.querySelector('.home-upcoming').getBoundingClientRect().top,tiles:document.querySelector('.quick-grid').getBoundingClientRect().top,tabs:document.querySelectorAll('#mobileNav button').length,width:document.documentElement.scrollWidth,viewport:innerWidth}));
 if(!(home.membership<home.estimate&&home.estimate<home.upcoming&&home.upcoming<home.tiles&&home.tabs===4&&home.width<=home.viewport))throw Error(JSON.stringify(home));
 await page.locator('#mobileNav [data-tab="plans"]').click();
 await page.locator('.plans-add').scrollIntoViewIfNeeded();
 await page.screenshot({path:path.join(output,'plans.png')});
 const plan=await page.evaluate(()=>({rows:document.querySelector('#planRows').getBoundingClientRect().bottom,button:document.querySelector('.plans-add').getBoundingClientRect().top,center:document.querySelector('.plans-add').getBoundingClientRect().x+document.querySelector('.plans-add').getBoundingClientRect().width/2,viewport:innerWidth}));
 if(!(plan.rows<plan.button&&Math.abs(plan.center-plan.viewport/2)<2))throw Error(JSON.stringify(plan));
 await page.locator('.plans-add').click();await page.waitForSelector('#planForm');
 await page.evaluate(()=>closeSheet());
 await page.locator('#mobileNav [data-tab="settings"]').click();await page.locator('[data-v2-page="notifications"]').click();
 await page.locator('#repairReminders').scrollIntoViewIfNeeded();
 await page.screenshot({path:path.join(output,'notifications.png')});
 await page.locator('#repairReminders').click();
 const calls=await page.evaluate(()=>window.__mockCalls.filter(c=>c.name==='syncReminders'));
 if(!calls.at(-1).value.repair||!calls.at(-1).value.events.some(x=>x.name==='JioHotstar'))throw Error('Repair bridge not invoked');
 console.log(JSON.stringify({home,plan,mockRepair:true,jsErrors:errors}));if(errors.length)throw Error(errors.join(';'));
 await browser.close();
})();
