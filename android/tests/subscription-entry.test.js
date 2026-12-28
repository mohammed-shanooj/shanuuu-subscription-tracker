const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const web = path.join(__dirname, "../app/src/main/assets/web");

// Exercise the real render, delegated click, form submission and account-load
// code using a DOM/native bridge stub. No physical-device behavior is claimed.
const nodes = new Map(), clicks = [], saves = [];
const element = () => ({
  value: "", checked: false, innerHTML: "", textContent: "",
  classList: { add(){}, remove(){}, toggle(){}, contains(){return false} },
  addEventListener(type, callback){this[type] = callback},
  focus(){}
});
const fields = Object.fromEntries(["name", "category", "type", "amount", "currency", "cycle", "date", "auto", "renewal", "remind", "url", "notes"].map(name => [name, element()]));
const form = Object.assign(element(), fields, {elements:{namedItem:name => fields[name]}});
nodes.set("#planForm", form);
const query = selector => {
  if(!nodes.has(selector)) nodes.set(selector, element());
  return nodes.get(selector);
};
const ctx = vm.createContext({
  console, Date, Intl, crypto: require("node:crypto").webcrypto,
  document: {
    querySelector:query, getElementById:id=>query("#"+id), body:{style:{}},
    activeElement:element(),
    addEventListener(type, callback){ if(type==="click") clicks.push(callback) }
  },
  window:{webkit:{messageHandlers:{savePlans:{postMessage:value=>saves.push(value)}}},scrollTo(){}},
  navigator:{onLine:true}, requestAnimationFrame:fn=>fn(), clearTimeout(){}, setTimeout(){},
  confirm:()=>true,
  FormData: class {
    constructor(f){
      this.entries = Object.entries(fields).filter(([name,field])=>!["auto","remind"].includes(name)||field.checked)
        .map(([name,field])=>[name,["auto","remind"].includes(name)?"on":field.value]);
    }
    [Symbol.iterator](){return this.entries[Symbol.iterator]()}
  }
});
const run = source => vm.runInContext(source, ctx);
run('let v2SettingsPage="root",feedbackDraft={},v2Plan=3,v2BillingMode="prepaid"; function settingsV2(){return ""}; let trackerAuth={ready:true,user:null};');
for(const file of ["catalog.js","features.js"]) run(fs.readFileSync(path.join(web,file),"utf8"));
const app = fs.readFileSync(path.join(web,"app.js"),"utf8");
run(app.slice(0,app.indexOf("// On supported browsers")));
run('function updateConnection(){}; active="plans";');
const assertAdd = () => assert.match(run("plans()"), /<button[^>]+class="primary plans-add"[^>]+data-add[^>]*>[^<]*Add plan/);
assertAdd();
const home=run("dashboard()");
assert.ok(home.indexOf("membership-banner")<home.indexOf("home-estimate")&&home.indexOf("home-estimate")<home.indexOf("home-upcoming")&&home.indexOf("home-upcoming")<home.indexOf("quick-grid"));
assert.doesNotMatch(home,/Find subscriptions|scan-banner|Scan &amp; import/);
assert.equal(run('nav.length'),4);assert.equal(run('nav.some(([key])=>key==="scan")'),false);
assert.ok(run("plans()").indexOf('id="planRows"')<run("plans()").indexOf('class="plans-add-wrap"'));
assert.ok(run("plans()").includes('id="planRows"'));
for (let n=1;n<=15;n++){
  // Start with a restrictive filter and use the visible Add action, not a
  // direct mutation of the data array.
  run('filter="trial";query="not found"');
  assertAdd();
  const button={dataset:{add:""},hasAttribute(){return false}};
  for(const listener of clicks) listener({target:{closest:selector=>selector==="button"?button:null}});
  assert.equal(typeof form.submit,"function");
  Object.assign(fields.name,{value:"Regression "+n});
  Object.assign(fields.category,{value:"Other"});
  Object.assign(fields.type,{value:"prepaid"});
  Object.assign(fields.currency,{value:"INR"});
  Object.assign(fields.amount,{value:"10"});
  Object.assign(fields.cycle,{value:"monthly"});
  Object.assign(fields.date,{value:"2027-02-15"});
  Object.assign(fields.url,{value:""});
  Object.assign(fields.notes,{value:""});
  fields.remind.checked=true;
  form.submit({preventDefault(){}});
  assert.equal(run("data.items.length"),n);
  assert.equal(run("filter"),"all");
  assert.equal(run("query"),"");
  assert.equal(run("mayAdd()"),true);
  assertAdd();
}
assert.equal(new Set(JSON.parse(saves.at(-1)).items.map(x=>x.id)).size,15);
assert.equal(saves.length,15);
// Simulate reopening the same account with the native bridge's saved JSON.
const saved = saves.at(-1);
ctx.saved = saved;
run('window.clearTrackerAccount();');
assert.equal(run("data.items.length"),0);
run('switchTrackerAccount(saved,0); active="plans";');
assert.equal(run("data.items.length"),15);
assertAdd();
const finalList = run("plans()");
for(let n=1;n<=15;n++) assert.ok(finalList.includes("Regression "+n+"<"),"record "+n);
assert.match(run("dashboard()"),/data-quick="add"/);
console.log("Subscription entry: persistent Add button, 15 actual form submissions and simulated account reload passed (mock bridge only).");

// Native cloud restore preserves cloud record IDs and rejects stale/open-form restores.
run(app.slice(app.indexOf("// Cloud restores")));
run('$("#overlay").classList.contains=()=>true; trackerAuth.ready=true');
const expected=run('JSON.stringify(data)');
const beforeCloud=JSON.parse(expected);
const remote=JSON.parse(expected);remote.items=remote.items.slice(0,2);
assert.equal(run('window.restoreNativeCloudRecords('+JSON.stringify(remote)+',"stale")'),null);
assert.equal(run('JSON.stringify(data)'),expected);
run('$("#overlay").classList.contains=()=>false');
assert.equal(run('window.restoreNativeCloudRecords('+JSON.stringify(remote)+','+JSON.stringify(expected)+')'),null);
run('$("#overlay").classList.contains=()=>true');
const restored=JSON.parse(run('window.restoreNativeCloudRecords('+JSON.stringify(remote)+','+JSON.stringify(expected)+')'));
assert.deepEqual(restored.items.map(x=>x.id),beforeCloud.items.slice(0,2).map(x=>x.id));
assert.equal(restored.items.length,2);

const newExpected=run('JSON.stringify(data)');
const sample={...restored,demo:true};
assert.equal(run('window.restoreNativeCloudRecords('+JSON.stringify(sample)+','+JSON.stringify(newExpected)+')'),null);
const bad=JSON.parse(JSON.stringify(restored));bad.items[0].renewal="not an amount";
assert.equal(run('window.restoreNativeCloudRecords('+JSON.stringify(bad)+','+JSON.stringify(newExpected)+')'),null);
assert.equal(run('JSON.stringify(data)'),newExpected);
console.log("Cloud restore: stable IDs, stale/open-sheet protection, sample and malformed record rejection passed.");
