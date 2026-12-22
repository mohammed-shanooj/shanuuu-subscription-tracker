"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const root=path.resolve(__dirname,".."),web=path.join(root,"Shanuuu/Web");
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(web,"catalog.js"),"utf8")+"\nthis.catalog=serviceCatalog;this.paths=brandPaths;this.full=fullBrandLogos;",ctx);
const normalize=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\+/g,"plus").replace(/&/g,"and").replace(/[^a-z0-9]/g,"");
const aliases={"amazonprimevideo":"primevideo","youtubepremium":"youtube","youtubemusicpremium":"youtubemusic","linkedinpremium":"linkedin","applemusic":"applemusic","icloudplus":"icloud","googleone":"googleone","chatgptplus":"openai","chatgptpro":"openai","microsoft365":"microsoft365","notionplus":"notion","canvapro":"canva","disneyplus":"disneyplus","githubcopilot":"githubcopilot","playstationplus":"playstation","xboxgamepass":"xbox","spotifypremium":"spotify","perplexitypro":"perplexity","sonyliv":"sonyliv","jiohotstar":"jiohotstar","amazonmusic":"amazonmusic","grammarlypremium":"grammarly","quillbotpremium":"quillbot"};
const icons=new Map(),dir=process.argv[2];
if(dir&&fs.existsSync(dir))for(const file of fs.readdirSync(dir)){
 if(!file.endsWith(".svg"))continue;
 const svg=fs.readFileSync(path.join(dir,file),"utf8"),d=svg.match(/<path\b[^>]*\bd="([^"]+)"/)?.[1],title=svg.match(/<title>([^<]+)<\/title>/)?.[1];
 if(!d||!/^[0-9a-zA-Z.,+\-\s]+$/.test(d)||!title)continue;
 const icon={slug:file.slice(0,-4),d};icons.set(normalize(icon.slug),icon);icons.set(normalize(title.replace(/&amp;/g,"&")),icon);
}
let total=0,existing=0,added=0; const entries=[];
for(const [cat,list] of Object.entries(ctx.catalog))for(const [name,slug] of list){
 total++;if(ctx.paths[slug]||ctx.full[slug]){existing++;continue}
 const n=normalize(name),icon=icons.get(normalize(aliases[n]||n));
 if(!icon)continue;entries.push([cat,name,"si-"+icon.slug,icon.d]);added++;
}
fs.writeFileSync(path.join(web,"brand-extra.js"),"// Build-generated Simple Icons marks (CC0; individual marks remain trademarks).\n"+"for(const [category,name,slug,d] of "+JSON.stringify(entries)+"){const row=serviceCatalog[category].find(x=>x[0]===name);if(row){row[1]=slug;brandPaths[slug]=d;}}\n");
console.log("Catalog: "+total+" services; "+existing+" existing branded entries; "+added+" new matching brand marks; "+(total-existing-added)+" initials fallbacks.");
