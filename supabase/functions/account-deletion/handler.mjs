// Destructive actions are intentionally gated; never infer the target from a request body.
// Only a verified current session and a fresh email OTP for that same account can delete it.
const allowed = new Set(["https://shanuuu.xyz","https://shanuuu.firmseal128.chatgpt.site"]);
export function makeHandler({base,anon,service,enabled,fetcher=fetch}){
 function response(req,status,data){
  const origin=req.headers.get("origin"),headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
  if(origin&&allowed.has(origin))Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"});
  return new Response(status===204?null:JSON.stringify(data),{status,headers});
 }
 async function api(path,{method="GET",token=anon,key=anon,body}={}){
  const headers={apikey:key,Authorization:"Bearer "+token,"Accept":"application/json"};
  if(body!==undefined)headers["Content-Type"]="application/json";
  const result=await fetcher(base+"/auth/v1/"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000)});
  return {ok:result.ok,status:result.status,data:await result.json().catch(()=>({}))};
 }
 return async req=>{
  const send=(status,data)=>response(req,status,data);
  const origin=req.headers.get("origin");
  if(origin&&!allowed.has(origin))return send(403,{error:"origin_not_allowed"});
  if(req.method==="OPTIONS")return send(204,null);
  if(req.method!=="POST")return send(405,{error:"method_not_allowed"});
  if(!enabled||!base||!anon||!service)return send(503,{error:"account_deletion_unavailable"});
  const match=/^Bearer ([A-Za-z0-9_.-]+)$/.exec(req.headers.get("authorization")||"");
  if(!match)return send(401,{error:"sign_in_required"});
  try{
   const text=await req.text();if(text.length>2048)return send(413,{error:"request_too_large"});
   const body=JSON.parse(text), action=body.action;
   if(!["request","confirm"].includes(action)||Object.keys(body).some(k=>!["action","code","confirmation"].includes(k)))return send(400,{error:"invalid_request"});
   const auth=await api("user",{token:match[1]});
   const u=auth.data;
   if(!auth.ok||!u.email||!u.email_confirmed_at||u.is_anonymous||!/^[a-f0-9-]{36}$/i.test(u.id||""))return send(401,{error:"sign_in_required"});
   if(action==="request"){
    const otp=await api("otp",{method:"POST",body:{email:u.email,create_user:false}});
    return otp.ok?send(200,{code_sent:true}):send(otp.status===429?429:502,{error:"verification_code_unavailable"});
   }
   if(body.confirmation!=="DELETE"||typeof body.code!=="string"||!/^\d{6,10}$/.test(body.code))return send(400,{error:"confirmation_required"});
   const verified=await api("verify",{method:"POST",body:{email:u.email,token:body.code,type:"email"}});
   if(!verified.ok||verified.data.user?.id!==u.id||typeof verified.data.access_token!=="string")return send(403,{error:"verification_failed"});
   const fresh=await api("user",{token:verified.data.access_token});
   if(!fresh.ok||fresh.data.id!==u.id||fresh.data.email!==u.email)return send(403,{error:"verification_failed"});
   // Invalidate refresh sessions before deletion. Existing access tokens may last until expiry.
   const revoke=await api("logout?scope=global",{method:"POST",token:verified.data.access_token});
   if(!revoke.ok)return send(502,{error:"session_revocation_failed"});
   const deleted=await api("admin/users/"+encodeURIComponent(u.id),{method:"DELETE",token:service,key:service,body:{should_soft_delete:false}});
   return deleted.ok?send(200,{deleted:true}):send(502,{error:"deletion_failed_contact_support"});
  }catch{return send(400,{error:"request_failed"})}
 };
}
