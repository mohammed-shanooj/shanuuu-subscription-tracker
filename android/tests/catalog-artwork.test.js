const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const web=path.join(__dirname,"../app/src/main/assets/web"),ctx=vm.createContext({});
for(const file of ["catalog.js","brand-extra.js","brand-maintenance.js"])vm.runInContext(fs.readFileSync(path.join(web,file),"utf8"),ctx);
const results=JSON.parse(vm.runInContext('JSON.stringify(Object.values(serviceCatalog).flatMap(rows=>rows.map(r=>({name:r[0],logo:!!(brandPaths[r[1]]||fullBrandLogos[r[1]]||brandArtwork[r[1]])}))))',ctx));
assert.equal(results.length,1627);
assert.ok(results.filter(x=>x.logo).length>=464);
for(const name of ["Amazon Prime Video","Disney+","Hulu","Adobe Creative Cloud","Google Meet","DeepSeek","LinkedIn Premium","Plex Pass","Airtel"])assert.ok(results.find(x=>x.name===name)?.logo,name);
assert.ok(fs.readFileSync(path.join(web,"brand-artwork-notice.txt"),"utf8").includes("Simple Icons"));
console.log("Catalog: "+results.filter(x=>x.logo).length+" entries use a bundled brand mark; remaining entries use initials.");
