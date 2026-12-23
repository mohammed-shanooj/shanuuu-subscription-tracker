/* Shanuuu’s Subscription Tracker: local, reviewable bulk import. Never reads device/account data silently. */
let scanText="", scanCandidates=[], scanMessage="";
const scanCycles=[["","Select period"],["weekly","Weekly"],["fortnightly","Every 2 weeks"],["monthly","Monthly"],["bimonthly","Every 2 months"],["quarterly","Every 3 months"],["biannual","Every 6 months"],["annual","Yearly"],["biennial","Every 2 years"]];
const scanTypes=[["","Select type"],["recurring","Auto-renewing"],["manual","Manual renewal"],["prepaid","Prepaid / fixed-term"],["trial","Free trial"],["complimentary","Free / complimentary"],["lifetime","One-time / lifetime"],["cancelled","Cancelled"]];
const MONTHS="jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
function scanDate(text, current=new Date()){
  const iso=text.match(/\b(\d{4}-\d{2}-\d{2})\b/);if(iso&&validDate(iso[1]))return {date:iso[1],inferred:false};
  let m=text.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\.?[,]?\s*(\d{4})?\b/);
  if(!m){const b=text.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s*(\d{4})?\b/);if(b)m=[b[0],b[2],b[1],b[3]]}
  if(m){const mo=MONTHS.indexOf(m[2].slice(0,3).toLowerCase());if(mo<0)return {date:"",inferred:false};let year=m[3]?Number(m[3]):current.getFullYear();let d=new Date(year,mo,Number(m[1]),12);if(!m[3]&&localDate(d)<localDate(current))d=new Date(++year,mo,Number(m[1]),12);return {date:d.getDate()===Number(m[1])&&d.getMonth()===mo?localDate(d):"",inferred:!m[3]}}
  return {date:"",inferred:false};
}
function scanMoney(text){
  if(/\b(?:free trial|complimentary|free plan|no charge)\b/i.test(text)&&!/(₹|\$|€|£|\bINR\b|\bUSD\b)\s*[\d]/.test(text))return {amount:0,currency:""};
  const m=text.match(/(?:\b(INR|USD|GBP|EUR|CAD|AUD|AED|SGD|JPY|US\$|CA\$|A\$|S\$|Rs\.?)(?:\s*))([\d,]+(?:\.\d{1,2})?)/i)||text.match(/(₹|\$|€|£|¥)\s*([\d,]+(?:\.\d{1,2})?)/);
  if(!m)return {amount:"",currency:""};const symbol=m[1].toUpperCase();
  return {amount:Number(m[2].replaceAll(",","")),currency:({"₹":"INR","RS":"INR","RS.":"INR","US$":"USD","CA$":"CAD","A$":"AUD","S$":"SGD","€":"EUR","£":"GBP","¥":"JPY","$":""})[symbol]??symbol};
}
function scanCycle(text){if(/(?:\/\s*(?:year|yr)|yearly|annual(?:ly)?|12\s*months?)/i.test(text))return "annual";if(/(?:6\s*months?|semiannual|biannual)/i.test(text))return "biannual";if(/(?:3\s*months?|quarterly)/i.test(text))return "quarterly";if(/(?:\/\s*(?:month|mo)|monthly|every\s+month|per\s+month)/i.test(text))return "monthly";return ""}
function scanType(text){if(/\b(?:free trial|trial ends)\b/i.test(text))return "trial";if(/\b(?:cancelled|canceled)\b/i.test(text))return "cancelled";if(/\b(?:prepaid|gift|complimentary|voucher|does not renew|non-renewing)\b/i.test(text))return "prepaid";if(/\b(?:renews?|renewal|auto-renew|billing cycle|subscription)\b/i.test(text)||scanCycle(text))return "recurring";return ""}
function scanCategory(n){if(/chatgpt|claude|perplexity|adobe|gamma|copilot/i.test(n))return "AI & Software";if(/spotify|apple music|youtube music|tidal/i.test(n))return "Music";if(/netflix|disney|youtube|prime video|crunchyroll/i.test(n))return "Entertainment";if(/icloud|dropbox|drive|onedrive/i.test(n))return "Cloud & Storage";if(/coursera|linkedin|udemy/i.test(n))return "Education";return "Other"}
function csvFields(line,sep){let arr=[],field="",quote=false;for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'){if(quote&&line[i+1]==='"'){field+='"';i++}else quote=!quote}else if(c===sep&&!quote){arr.push(field.trim());field=""}else field+=c}arr.push(field.trim());return arr}
function parseDelimited(text){
 const lines=text.split(/\r?\n/).filter(x=>x.trim());if(!lines.length)return null;
 const sep=lines[0].includes("\t")?"\t":",";const heads=csvFields(lines[0],sep).map(x=>x.toLowerCase().replace(/[\s_-]/g,""));
 const find=(...names)=>heads.findIndex(x=>names.includes(x));const nameIndex=find("name","service","subscription","servicename","product","app","title");
 if(nameIndex<0||heads.length<2)return null;
 const ix={amount:find("amount","price","cost","total"),currency:find("currency"),date:find("date","renewaldate","expirydate","enddate","nextbillingdate"),cycle:find("cycle","period","billingcycle","frequency"),type:find("type","plantype","status"),category:find("category")};
 return lines.slice(1,201).map(l=>{const f=csvFields(l,sep),g=k=>f[ix[k]]||"";const name=f[nameIndex]||"";let amount=g("amount"),currency=g("currency").toUpperCase(),d=scanDate(g("date")),a=scanMoney(amount);if(amount&&Number.isFinite(Number(amount.replaceAll(",",""))))amount=Number(amount.replaceAll(",",""));else amount=a.amount;return {name,amount,currency:currencies.includes(currency)?currency:a.currency,date:d.date,cycle:scanCycles.some(x=>x[0]===g("cycle").toLowerCase())?g("cycle").toLowerCase():scanCycle(g("cycle")),type:scanTypes.some(x=>x[0]===g("type").toLowerCase())?g("type").toLowerCase():scanType(g("type")),category:categories.includes(g("category"))?g("category"):scanCategory(name),inferred:d.inferred,source:"CSV / tabular import"}}).filter(x=>x.name);
}
function parseScan(text){
 let table=parseDelimited(text);if(table)return table;
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).filter(x=>!/^\s*(subscriptions?|active|inactive|expired|apple account|manage subscriptions|settings|see all|share with family|renewal receipts|payment methods|cancel subscription|subscription details|receipt|invoice|order id.*|total|tax|subtotal|thank you.*|privacy policy|terms of service)$/i.test(x));
 const candidates=[];let block=[];
 const isPrice=l=>/(?:₹|\$|€|£|\b(?:INR|USD|GBP|EUR|CAD|AUD|AED|SGD|JPY|Rs\.?))\s*[\d]/i.test(l);
 const isDate=l=>!!scanDate(l).date;
 const isMeta=l=>isPrice(l)||isDate(l)||/^(?:renews?|renewal|expires?|expired|cancell?ed|next bill|trial ends?|billed|billing|payment|amount|price|auto-renew|plan|monthly|yearly|annual|every |per |free trial|prepaid|complimentary|subscription)/i.test(l);
 function flush(){if(!block.length)return;const full=block.join("\n"),main=block.find(l=>!isMeta(l))||"";if(!main||!(/\b(?:renew|expires?|subscription|trial|prepaid|complimentary|monthly|yearly|annual|billing|cancelled)\w*/i.test(full)||isPrice(full)||scanDate(full).date)){block=[];return}
  const name=main.replace(/\s*(?:[|–—]|\s-\s).*$/,"").trim().slice(0,80);const dateLine=block.find(l=>/renews?|renewal|expires?|ends?|next bill|cancell?ed/i.test(l)&&isDate(l))||block.find(isDate)||"";let d=scanDate(dateLine),money=scanMoney(full),type=scanType(full);if(!type&&/\bexpires?\b/i.test(full))type="";if(type==="trial"&&money.amount==="")money.amount=0;
  if(name)candidates.push({name,amount:money.amount,currency:money.currency,date:d.date,cycle:scanCycle(full),type,category:scanCategory(name),inferred:d.inferred,source:"Copied subscription details"});
  block=[];
 }
 for(const line of lines){if(!isMeta(line)&&block.length){const complete=block.some(isPrice)&&block.some(isDate);const hasName=block.some(l=>!isMeta(l));if(complete||(!hasName&&block.length>4))flush();else if(hasName&&block.some(isDate)&&!isMeta(line))flush();}
  if(block.length<50)block.push(line);if(candidates.length>=200)break;
 }
 flush();return candidates.slice(0,200);
}
function scanPage(){
 const native=!!window.webkit?.messageHandlers?.scanPhotos;
 return intro("Scan & import","Find multiple subscriptions at once.")+'<div class="scan-root"><section class="panel"><div class="panel-head"><h2>Import subscription details</h2></div><p class="scan-note">On Android, open Google Play → profile → Payments & subscriptions → Subscriptions. Save screenshots and tap Scan screenshots to recognize their text on-device. You can also paste subscription receipts or upload a CSV.</p><div class="scan-actions"><a class="secondary" style="text-decoration:none" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer">Google Play subscriptions</a>'+(native?'<button class="secondary" id="nativeScan">Scan screenshots</button>':'')+'<button class="secondary" id="scanFileBtn">Upload CSV / text</button><input type="file" id="scanFile" accept=".csv,.tsv,.txt,text/plain,text/csv" hidden></div><label class="field" style="margin-top:14px"><span>Subscription details or receipts</span><textarea id="scanText" placeholder="Paste copied subscription names, prices and renewal dates here…">'+esc(scanText)+'</textarea></label><div class="scan-actions"><button class="primary" id="detectPlans">Detect subscriptions</button><button class="secondary" id="scanExample">See example format</button><button class="secondary" id="scanClear">Clear</button></div><p class="scan-note" style="margin-top:12px">Detection happens on your device. Android does not let third-party apps read your complete Google Play subscription list directly.</p></section><section class="panel" id="scanResults">'+scanResults()+'</section></div>';
}
function scanResults(){
 if(!scanCandidates.length)return '<div class="panel-head"><h2>Detected plans</h2></div><p class="scan-note">'+esc(scanMessage||"Paste your details and tap Detect subscriptions. Review the result before adding it.")+'</p>';
 return '<div class="panel-head"><h2>'+scanCandidates.length+' detected plan'+(scanCandidates.length===1?'':'s')+'</h2><button class="text-button" id="selectAllScans">Select all</button></div><p class="scan-note">Check the detected information. Missing details must be supplied; a copied receipt does not confirm a future renewal.</p><form id="scanForm">'+scanCandidates.map((x,i)=>'<div class="scan-card" data-candidate="'+i+'"><label class="pick"><input type="checkbox" name="include" '+(x.include===false?'':'checked')+'><h3>Include plan '+(i+1)+'</h3></label><label class="field"><span>Service name</span><input name="name" value="'+esc(x.name)+'" maxlength="80"></label><div class="pair"><label class="field"><span>Plan type</span><select name="type">'+options(scanTypes,x.type)+'</select></label><label class="field"><span>Billing period</span><select name="cycle">'+options(scanCycles,x.cycle)+'</select></label></div><div class="pair"><label class="field"><span>Price</span><input name="amount" type="number" min="0" max="999999999" step="0.01" inputmode="decimal" value="'+esc(x.amount)+'" placeholder="Unknown"></label><label class="field"><span>Currency</span><select name="currency">'+options([["","Select currency"],...currencies],x.currency)+'</select></label></div><label class="field"><span>Next renewal / expiry date</span><input name="date" type="date" value="'+esc(x.date)+'"></label>'+(x.inferred?'<p class="scan-warning">The year was inferred. Please confirm it.</p>':'')+'</div>').join("")+'<div class="scan-actions scan-review"><button type="submit" class="primary">Add selected plans</button></div><p class="scan-warning" id="scanError">'+esc(scanMessage)+'</p></form>';
}
function receiveScanText(text){scanText=String(text||"").slice(0,100000);scanMessage="";scanCandidates=parseScan(scanText);if(!scanCandidates.length)scanMessage="No subscription records detected. Try one service per block with its next renewal date and price, or a CSV with headers.";navigate("scan")}
window.receiveScanText=receiveScanText;
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
 if(b.id==="detectPlans"){receiveScanText(document.getElementById("scanText").value)}
 if(b.id==="scanExample"){let d=addMonths(today(),1),d2=addMonths(today(),12);scanText="name,amount,currency,type,cycle,date\nExample Streaming,199,INR,recurring,monthly,"+d+"\nExample Voucher,0,INR,prepaid,annual,"+d2;document.getElementById("scanText").value=scanText;scanMessage="Example format only — replace these sample entries with your subscription details.";scanCandidates=[];document.getElementById("scanResults").innerHTML=scanResults()}
 if(b.id==="scanClear"){scanText="";scanCandidates=[];scanMessage="";navigate("scan")}
 if(b.id==="selectAllScans")document.querySelectorAll('#scanForm input[name="include"]').forEach(x=>x.checked=true);
 if(b.id==="scanFileBtn")document.getElementById("scanFile").click();
 if(b.id==="nativeScan")window.webkit?.messageHandlers?.scanPhotos?.postMessage({});
});
document.addEventListener("input",e=>{if(e.target.id==="scanText")scanText=e.target.value});
document.addEventListener("change",async e=>{if(e.target.id!=="scanFile")return;const f=e.target.files?.[0];if(!f)return;if(f.size>5000000)return toast("Choose a CSV or text file under 5 MB.");try{receiveScanText(await f.text())}catch{toast("Could not read that file.")}});
document.addEventListener("submit",e=>{if(e.target.id!=="scanForm")return;e.preventDefault();if(!mayAdd())return;const result=[],errors=[];let duplicate=0;
 for(const row of e.target.querySelectorAll("[data-candidate]")){const get=n=>row.querySelector('[name="'+n+'"]'),idx=Number(row.dataset.candidate),x=scanCandidates[idx];if(!get("include").checked)continue;
 const name=get("name").value.trim(),type=get("type").value,cycle=get("cycle").value,currency=get("currency").value,date=get("date").value,amountRaw=get("amount").value,amount=Number(amountRaw);
 if(!name||!type||!currency||(!optionalDate(type)&&!validDate(date))||(date&&!validDate(date))||(amountRaw===""&&!["complimentary","trial"].includes(type))||!Number.isFinite(amount)||amount<0||(["recurring","manual"].includes(type)&&!cycle)){errors.push(name||"Plan "+(idx+1));continue;}
 if([...(!data.demo?data.items:[]),...result].some(i=>i.name.toLowerCase()===name.toLowerCase()&&i.type===type&&i.currency===currency)){duplicate++;continue;}
 result.push({id:uid(),name,type,cycle:cycle||"monthly",currency,amount:["trial","complimentary"].includes(type)?0:amount,renewal:type==="trial"?amount:0,date,auto:type==="recurring",remind:true,category:scanCategory(name),url:"",notes:"Imported from "+x.source+". Confirm renewal status with provider."});
 }
 const err=document.getElementById("scanError");if(errors.length){err.textContent="Complete the required fields for "+errors.join(", ")+". No records have been added yet.";return;}
 if(!result.length){err.textContent=duplicate?"These plans already exist. Rename a plan if it belongs to a different account.":"Select at least one plan to import.";return;}
 if(data.demo){if(!confirm("Replace the example plans with your imported subscriptions?"))return;data.items=[];data.demo=false}
 data.items.push(...result.map(i=>({...i,anchor:i.date,setupDate:today()})));save();scanText="";scanCandidates=[];scanMessage="";filter="all";query="";navigate("plans");toast(result.length+" subscriptions added"+(duplicate?"; "+duplicate+" duplicates skipped":""));
});
