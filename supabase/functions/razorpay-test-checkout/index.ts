// Test Mode only. No client-provided prices. Never writes tracker_members.
const PLANS = {
  trial: { price: 100, months: 0, name: "Plus 30-day trial verification" },
  monthly: { price: 7900, months: 1, name: "Plus 1 month" },
  quarterly: { price: 19900, months: 3, name: "Plus 3 months" },
  halfyearly: { price: 37900, months: 6, name: "Pro 6 months" },
  yearly: { price: 64900, months: 12, name: "Pro 1 year" },
  lifetime: { price: 99900, months: 0, name: "Lifetime Pro" }
} as const;
type Plan = keyof typeof PLANS;
type Row = {id:string;user_id:string;plan:Plan;billing_mode:string;amount_paise:number;status:string;provider_id?:string;provider_plan_id?:string;checkout_url?:string;payment_id?:string;provider_state?:string;paid_until?:string;verified_at?:string;refund_id?:string;created_at:string};
class Fault extends Error { code:string; status:number; constructor(code:string,status=400){super(code);this.code=code;this.status=status} }
const base = Deno.env.get("SUPABASE_URL") || "";
const role = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
const key = (Deno.env.get("RAZORPAY_TEST_KEY_ID")||"").trim();
const secret = (Deno.env.get("RAZORPAY_TEST_KEY_SECRET")||"").trim();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const validProviderId=(id:unknown,prefix:string):id is string=>typeof id==="string"&&new RegExp("^"+prefix+"_[A-Za-z0-9]+$").test(id);
function validURL(raw:unknown):raw is string {
  try { const u=new URL(String(raw)); return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="rzp.io"||u.hostname==="razorpay.com"||u.hostname.endsWith(".razorpay.com")); } catch{return false}
}
async function gateway(path:string,method="GET",body?:unknown,headers:Record<string,string>={}):Promise<any>{
  if(!key.startsWith("rzp_test_")||!secret)throw new Fault("test_credentials_missing",503);
  const r=await fetch("https://api.razorpay.com/v1/"+path,{method,headers:{Authorization:"Basic "+btoa(key+":"+secret),"Content-Type":"application/json",...headers},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok){await r.body?.cancel();throw new Fault("razorpay_request_failed_"+r.status,502)}
  return r.json();
}
async function db(path:string,method="GET",body?:unknown):Promise<any>{
  if(!role||!base)throw new Fault("server_configuration_missing",503);
  const r=await fetch(base+"/rest/v1/razorpay_test_checkouts"+path,{method,headers:{apikey:role,Authorization:"Bearer "+role,"Content-Type":"application/json",Prefer:"return=representation"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok){await r.body?.cancel();throw new Fault(r.status===409?"checkout_already_exists":"checkout_storage_error",r.status===409?409:502)}
  return r.json();
}
async function user(req:Request):Promise<string>{
  const auth=req.headers.get("Authorization")||"";
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||!anon)throw new Fault("sign_in_required",401);
  const r=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw new Fault("sign_in_required",401);
  const identity=await r.json();
  if(!uuid.test(identity.id)||identity.is_anonymous||!identity.email_confirmed_at)throw new Fault("verified_account_required",403);
  return identity.id;
}
function pub(row:Row){
  const active=row.status==="verified"&&(row.plan==="lifetime"||Date.parse(row.paid_until||"")>Date.now());
  return {id:row.id,plan:row.plan,billing_mode:row.billing_mode,amount_paise:row.amount_paise,status:row.status,provider_state:row.provider_state||"",paid_until:row.paid_until||null,active,refund_id:row.plan==="trial"?row.refund_id||null:null,checkout_url:row.status==="open"&&validURL(row.checkout_url)?row.checkout_url:null};
}
async function update(row:Row,patch:Record<string,unknown>):Promise<Row>{
  const rows=await db("?id=eq."+row.id+"&user_id=eq."+row.user_id,"PATCH",{...patch,updated_at:new Date().toISOString()});
  if(rows.length!==1)throw new Fault("checkout_storage_error",502);
  return rows[0];
}
function endDate(start:number,plan:Plan):string|null{
  if(plan==="lifetime")return null;
  const d=new Date(start);
  if(plan==="trial")d.setUTCDate(d.getUTCDate()+30);
  else {const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+PLANS[plan].months);const days=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,days));}
  return d.toISOString();
}
async function create(uid:string,plan:Plan,mode:string):Promise<Row>{
  if(!Object.prototype.hasOwnProperty.call(PLANS,plan)||!["prepaid","auto_renew"].includes(mode)||(["trial","lifetime"].includes(plan)&&mode!=="prepaid"))throw new Fault("invalid_plan");
  const rows:Row[]=await db("?user_id=eq."+uid+"&order=created_at.desc&limit=30");
  const pending=rows.find(r=>["creating","open","refund_pending"].includes(r.status));
  if(pending){
    if(pending.status==="open"&&pending.plan===plan&&pending.billing_mode===mode)return pending;
    throw new Fault("finish_existing_checkout",409);
  }
  if(plan==="trial"&&rows.some(r=>r.plan==="trial"&&r.status==="verified"))throw new Fault("trial_already_used",409);
  if(rows.some(r=>r.billing_mode==="auto_renew"&&r.status==="verified"&&!["cancelled","completed","expired"].includes(r.provider_state||"")))throw new Fault("cancel_existing_test_renewal_first",409);
  if(rows.filter(r=>Date.parse(r.created_at)>Date.now()-86400000).length>=8)throw new Fault("test_checkout_limit",429);
  const amount=PLANS[plan].price;
  let row:Row=(await db("","POST",{user_id:uid,plan,billing_mode:mode,amount_paise:amount}))[0];
  try {
    const notes={checkout_id:row.id,mode:"test"};
    let item:any;
    let providerPlanId:string|null=null;
    const expires=Math.floor(Date.now()/1000)+3600;
    if(mode==="auto_renew"){
      const p=await gateway("plans","POST",{period:plan==="yearly"?"yearly":"monthly",interval:plan==="yearly"?1:PLANS[plan].months,item:{name:"Shanuuu TEST "+PLANS[plan].name,amount,currency:"INR"},notes});
      if(!validProviderId(p.id,"plan"))throw new Fault("invalid_provider_plan",502);
      providerPlanId=p.id;
      item=await gateway("subscriptions","POST",{plan_id:p.id,total_count:Math.max(2,12/PLANS[plan].months),quantity:1,customer_notify:0,expire_by:expires,notes});
    } else {
      item=await gateway("payment_links","POST",{amount,currency:"INR",accept_partial:false,reference_id:row.id,description:"Shanuuu TEST "+PLANS[plan].name,expire_by:expires,notify:{sms:false,email:false},reminder_enable:false,notes});
    }
    if(!validProviderId(item.id,mode==="auto_renew"?"sub":"plink")||!validURL(item.short_url))throw new Fault("invalid_checkout_response",502);
    row=await update(row,{status:"open",provider_id:item.id,provider_plan_id:providerPlanId,checkout_url:item.short_url,provider_state:item.status});
    return row;
  }catch(e){try{await update(row,{status:"failed"});}catch{/* no entitlement granted */}throw e}
}
async function verify(row:Row):Promise<Row>{
  if(!row.provider_id||["failed","expired","cancelled"].includes(row.status))return row;
  if(row.billing_mode==="auto_renew"){
    const s=await gateway("subscriptions/"+row.provider_id);
    if(s.id!==row.provider_id||s.plan_id!==row.provider_plan_id||s.quantity!==1||s.notes?.checkout_id!==row.id)throw new Fault("subscription_mismatch",502);
    const state=String(s.status||"unknown");
    if(Number(s.paid_count)>0&&Number(s.current_end)>0){
      // Provider attestation is for simulation only, not a production entitlement.
      const end=new Date(Number(s.current_end)*1000).toISOString();
      return update(row,{status:"verified",provider_state:state,paid_until:end,verified_at:row.verified_at||new Date().toISOString()});
    }
    return update(row,{provider_state:state,status:["cancelled","expired","completed"].includes(state)?"cancelled":"open"});
  }
  if(row.status==="verified")return row;
  const link=await gateway("payment_links/"+row.provider_id);
  if(link.id!==row.provider_id||link.reference_id!==row.id||link.currency!=="INR"||link.amount!==row.amount_paise)throw new Fault("payment_link_mismatch",502);
  if(link.status!=="paid"||link.amount_paid!==row.amount_paise){
    return update(row,{provider_state:link.status,status:["cancelled","expired"].includes(link.status)?link.status:"open"});
  }
  const paymentId=link.payments?.find((p:any)=>p.amount===row.amount_paise&&validProviderId(p.payment_id,"pay"))?.payment_id;
  if(!validProviderId(paymentId,"pay"))throw new Fault("captured_payment_not_found",409);
  const p=await gateway("payments/"+paymentId);
  if(p.id!==paymentId||p.amount!==row.amount_paise||p.currency!=="INR"||!(p.captured===true||["captured","refunded"].includes(p.status)))throw new Fault("payment_not_captured",409);
  const start=Number(p.created_at)*1000;
  if(!Number.isFinite(start)||start<=0)throw new Fault("payment_date_invalid",502);
  const verifiedAt=new Date(start).toISOString();
  if(row.plan==="trial"){
    row=await update(row,{status:"refund_pending",payment_id:paymentId,verified_at:verifiedAt,provider_state:"captured"});
    if(p.amount_refunded===100)return update(row,{status:"verified",provider_state:"refunded",paid_until:endDate(start,row.plan)});
    let refund:any;
    try {
      refund=row.refund_id?await gateway("payments/"+paymentId+"/refunds/"+row.refund_id):await gateway("payments/"+paymentId+"/refund","POST",{amount:100,receipt:row.id},{"X-Refund-Idempotency":row.id});
    } catch(e){throw new Fault("trial_refund_pending",409)}
    if(!validProviderId(refund.id,"rfnd")||refund.payment_id!==paymentId||refund.amount!==100)throw new Fault("refund_mismatch",502);
    return update(row,{refund_id:refund.id,status:refund.status==="processed"?"verified":"refund_pending",provider_state:"refund_"+refund.status,paid_until:refund.status==="processed"?endDate(start,row.plan):null});
  }
  if(Number(p.amount_refunded||0)>0)throw new Fault("payment_refunded",409);
  return update(row,{status:"verified",provider_state:"captured",payment_id:paymentId,verified_at:verifiedAt,paid_until:endDate(start,row.plan)});
}
async function cancel(row:Row):Promise<Row>{
  if(!row.provider_id||!["open","verified"].includes(row.status))throw new Fault("checkout_not_cancellable",409);
  if(row.billing_mode==="auto_renew"){
    const s=await gateway("subscriptions/"+row.provider_id+"/cancel","POST",{cancel_at_cycle_end:0});
    if(s.id!==row.provider_id||s.status!=="cancelled")throw new Fault("cancellation_not_confirmed",409);
    return update(row,{provider_state:"cancelled",status:row.status==="verified"?"verified":"cancelled"});
  }
  if(row.status!=="open")throw new Fault("paid_checkout_not_cancellable",409);
  const p=await gateway("payment_links/"+row.provider_id+"/cancel","POST");
  if(p.id!==row.provider_id||p.status!=="cancelled")throw new Fault("cancellation_not_confirmed",409);
  return update(row,{provider_state:"cancelled",status:"cancelled"});
}
Deno.serve(async(req:Request)=>{
  if(req.method!=="POST")return json({error:"method_not_allowed"},405);
  try{
    const raw=await req.text();if(raw.length>4096)throw new Fault("request_too_large",413);
    let b:any;try{b=JSON.parse(raw)}catch{throw new Fault("invalid_request")}
    if(!b||typeof b!=="object")throw new Fault("invalid_request");
    if(b.action==="health"){
      const keys=[role];
      try{for(const value of Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}")))if(typeof value==="string")keys.push(value)}catch{}
      const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]||"";
      const apiKey=req.headers.get("apikey")||"";
      if(!keys.some(k=>k.length>20&&(k===token||k===apiKey)))throw new Fault("administrator_required",403);
      await db("?select=id&limit=0");
      await gateway("payments?count=1");
      return json({mode:"test",connected:true,ledger_ready:true,charge_created:false});
    }
    const uid=await user(req);
    if(b.action==="create")return json({mode:"test",checkout:pub(await create(uid,b.plan,b.billing_mode))});
    if(b.action==="list"){
      const rows:Row[]=await db("?user_id=eq."+uid+"&order=created_at.desc&limit=30");
      return json({mode:"test",checkouts:rows.filter(r=>r.status!=="failed").map(pub)});
    }
    if(!["status","cancel"].includes(b.action)||!uuid.test(b.checkout_id||""))throw new Fault("invalid_request");
    const rows:Row[]=await db("?id=eq."+b.checkout_id+"&user_id=eq."+uid);
    if(rows.length!==1)throw new Fault("checkout_not_found",404);
    return json({mode:"test",checkout:pub(b.action==="status"?await verify(rows[0]):await cancel(rows[0]))});
  }catch(e){return json({mode:"test",error:e instanceof Fault?e.code:"checkout_service_unavailable"},e instanceof Fault?e.status:502)}
});
