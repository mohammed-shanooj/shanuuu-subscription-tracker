"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const root=path.resolve(__dirname,".."),web=path.join(root,"Shanuuu/Web");
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(web,"catalog.js"),"utf8")+"\nthis.catalog=serviceCatalog;this.paths=brandPaths;this.full=fullBrandLogos;",ctx);
const normalize=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\+/g,"plus").replace(/&/g,"and").replace(/[^a-z0-9]/g,"");
const aliases=Object.fromEntries(Object.entries({
 "Amazon Prime Video":"primevideo","Amazon Prime":"amazon","YouTube Premium":"youtube","YouTube Music Premium":"youtubemusic","LinkedIn Premium":"linkedin","LinkedIn Learning":"linkedin","iCloud+":"icloud","ChatGPT":"openai","ChatGPT Plus":"openai","ChatGPT Pro":"openai","Microsoft 365":"microsoft365","Microsoft Copilot":"microsoftcopilot","Copilot Pro":"microsoftcopilot","Apple iWork":"apple","Apple TV+":"appletv","Disney+":"disneyplus","Discovery+":"discoveryplus","Paramount+":"paramountplus","Xbox Game Pass":"xbox","PlayStation Plus":"playstation","Nintendo Switch Online":"nintendoswitch","Amazon Music":"amazonmusic","Google AI Pro":"googlegemini","Google AI Ultra":"googlegemini","Google Gemini":"googlegemini","Gemini Advanced":"googlegemini","Adobe Creative Cloud":"adobecreativecloud","Adobe Acrobat":"adobeacrobatreader","Adobe Photoshop":"adobephotoshop","Adobe Lightroom":"adobelightroom","Adobe Firefly":"adobe","Mistral Le Chat":"mistralai","DeepSeek":"deepseek","Hugging Face Pro":"huggingface","DALL-E":"openai","Claude Pro":"anthropic","Claude Max":"anthropic","Coursera Plus":"coursera","Udemy Business":"udemy","Duolingo Super":"duolingo","Duolingo Max":"duolingo","Quizlet Plus":"quizlet","SoundCloud Go+":"soundcloud","TuneIn Premium":"tunein","Warp Plus":"cloudflare","Cloudflare WARP+":"cloudflare","Google Cloud Storage":"googlecloud","Amazon S3":"amazons3","AWS Backup":"amazonaws","Azure Blob Storage":"microsoftazure","Oracle Cloud Storage":"oracle","Hetzner Storage Box":"hetzner","Mullvad VPN":"mullvad","AdGuard VPN":"adguard","Proton VPN":"protonvpn","Proton Pass":"proton","Proton Mail":"protonmail","NordVPN":"nordvpn","Norton VPN":"norton","McAfee Secure VPN":"mcafee","Kaspersky VPN":"kaspersky","AVG Secure VPN":"avg","Avast SecureLine VPN":"avast","Bitdefender VPN":"bitdefender","Avira Phantom VPN":"avira","Flipkart Plus":"flipkart","Flipkart VIP":"flipkart","Myntra Insider":"myntra","Swiggy One":"swiggy","Zomato Gold":"zomato","Zepto Pass":"zepto","Uber One":"uber","BigBasket bbstar":"bigbasket","Ola Select":"ola","Tata Neu":"tataneu","Notion Plus":"notion","Obsidian Sync":"obsidian","Logseq Sync":"logseq","Dropbox Sign":"dropbox","JioTV+":"jiotv","Apple One":"apple","GitHub Pro":"github","GitHub Copilot":"githubcopilot","GitHub Copilot Pro":"githubcopilot","Google Workspace":"googleworkspace","Google Drive":"googledrive","Microsoft OneDrive":"microsoftonedrive","OneDrive":"microsoftonedrive","Microsoft Teams":"microsoftteams","OneNote":"microsoftonenote","Microsoft OneNote":"microsoftonenote","Microsoft Excel":"microsoftexcel","Microsoft Word":"microsoftword","Microsoft PowerPoint":"microsoftpowerpoint","Zoom Workplace":"zoom","Zoom Pro":"zoom","Slack Pro":"slack","Canva Pro":"canva","Perplexity Pro":"perplexity","Spotify Premium":"spotify","Grammarly Premium":"grammarly","QuillBot Premium":"quillbot","You.com":"youcom","Fal.ai":"falai","Replicate":"replicate","Midjourney":"midjourney","Freepik AI":"freepik","Luma Dream Machine":"lumaai","Kling AI":"klingai","Picsart":"picsart","Baidu Wangpan":"baidu","Tencent Weiyun":"tencent","Yandex Disk":"yandex","Baidu Cloud":"baidu","Snapchat+":"snapchat","Telegram Premium":"telegram","Reddit Premium":"reddit","X Premium":"x","X Premium+":"x","Instagram Verified":"instagram","Meta Verified":"meta","Discord Nitro":"discord","Patreon Membership":"patreon","Flickr Pro":"flickr","Strava Premium":"strava","Dropbox Plus":"dropbox","Dropbox Professional":"dropbox","iDrive":"idrive","Zoho Workplace":"zoho","Zoho One":"zoho","Zoho CRM":"zoho","Freshdesk":"freshdesk","Microsoft Defender":"microsoftdefender"
}).map(([k,v])=>[normalize(k),normalize(v)]));
const icons=new Map(),artwork=new Map(),siteArtwork=new Map(),full=new Map();
for(const dir of process.argv.slice(2).filter(x=>x&&fs.existsSync(x)&&fs.statSync(x).isDirectory())){
 for(const file of fs.readdirSync(dir)){
  if(!file.endsWith(".svg"))continue;
  const svg=fs.readFileSync(path.join(dir,file),"utf8"),d=svg.match(/<path\b[^>]*\bd="([^"]+)"/)?.[1],title=svg.match(/<title>([^<]+)<\/title>/)?.[1];
  if(!d||!/^[0-9a-zA-Z.,+\-\s]+$/.test(d)||!title)continue;
  const icon={slug:file.slice(0,-4),d};
  for(const k of [normalize(icon.slug),normalize(title.replace(/&amp;/g,"&"))])if(!icons.has(k))icons.set(k,icon);
 }
}
for(const file of process.argv.slice(2).filter(x=>x&&fs.existsSync(x)&&fs.statSync(x).isFile())){
 try{
  const src=JSON.parse(fs.readFileSync(file,"utf8"));
  for(const [name,icon] of Object.entries(src.icons||{})){
    const body=icon.body,w=icon.width||src.width||24,h=icon.height||src.height||24;
    // No external resources, event handlers, scripts, links or foreign content.
    if(typeof body!=="string"||body.length>200000||/<(?:script|foreignObject|image|style|iframe|a)\b|\bon\w+\s*=|\b(?:href|src)\s*=|url\(\s*(?!#)|<!/i.test(body))continue;
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)continue;
    full.set(normalize(name),{slug:name,svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'});
  }
 }catch{}
}
try{for(const [name,file] of Object.entries(JSON.parse(fs.readFileSync(path.join(web,"app-artwork.json"),"utf8")))){if(/^brand-marks\/app-\d+\.(png|jpg)$/.test(file)&&fs.existsSync(path.join(web,file)))artwork.set(normalize(name),file)}}catch{}
try{for(const [name,file] of Object.entries(JSON.parse(fs.readFileSync(path.join(web,"site-artwork.json"),"utf8")))){if(/^brand-marks\/site-[a-f0-9]{16}\.(png|jpg|ico)$/.test(file)&&fs.existsSync(path.join(web,file)))siteArtwork.set(normalize(name),file)}}catch{}
const candidates=name=>{
 const n=normalize(name),out=[aliases[n],n].filter(Boolean);
 // Only remove recognizable plan names, not part of brand names.
 const base=name.replace(/\s+(?:premium\+?|pro\+?|plus|business|professional|ultimate|family|individual|student|enterprise|teams|annual|monthly|membership)$/i,"").trim();
 if(base!==name&&base.length>=3)out.push(aliases[normalize(base)]||normalize(base));
 return [...new Set(out)];
};
let total=0,existing=0,added=0,photo=0,site=0; const entries=[],artMap={};
const per={};
for(const [cat,list] of Object.entries(ctx.catalog))for(const [name,slug] of list){
 total++;per[cat]??={total:0,logos:0};per[cat].total++;
 const keys=candidates(name);
 const art=keys.map(k=>artwork.get(k)).find(Boolean);
 if(art){const id="art-"+art.match(/\d+/)[0];entries.push([cat,name,id,"art",art]);artMap[id]=art;photo++;per[cat].logos++;continue}
 if(ctx.paths[slug]||ctx.full[slug]){existing++;per[cat].logos++;continue}
 const keySet=[...keys,...keys.map(k=>k+"icon")];
 const logo=keySet.map(k=>full.get(k)).find(Boolean);
 if(logo){entries.push([cat,name,"logos-"+logo.slug,"full",logo.svg]);added++;per[cat].logos++;continue}
 const icon=keys.map(k=>icons.get(k)).find(Boolean);
 if(icon){entries.push([cat,name,"si-"+icon.slug,"path",icon.d]);added++;per[cat].logos++;continue}
 const siteArt=siteArtwork.get(normalize(name));if(siteArt){const id="art-"+path.basename(siteArt);entries.push([cat,name,id,"art",siteArt]);artMap[id]=siteArt;site++;per[cat].logos++;}
}
fs.writeFileSync(path.join(web,"brand-extra.js"),"// Build-generated locally bundled brand assets. Marks remain property of their owners.\nconst brandArtwork="+JSON.stringify(artMap)+";\nfor(const [category,name,slug,kind,d] of "+JSON.stringify(entries)+"){const row=serviceCatalog[category].find(x=>x[0]===name);if(row){row[1]=slug;if(kind==='path')brandPaths[slug]=d;else if(kind==='full')fullBrandLogos[slug]=d;}}\n");
console.log("Catalog: "+total+" services; "+(existing+added+photo+site)+" with brand marks ("+added+" newly matched package marks, "+photo+" App Store artwork entries, "+site+" official-site icons); "+(total-existing-added-photo-site)+" initials fallbacks.");
console.log("Coverage by category:",JSON.stringify(per));
