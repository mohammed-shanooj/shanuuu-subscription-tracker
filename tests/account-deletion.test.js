const {test}=require("node:test"),assert=require("node:assert/strict");
const id="a0000000-0000-4000-8000-000000000001",other="a0000000-0000-4000-8000-000000000002";
const user={id,email:"test@example.invalid",email_confirmed_at:"2026-12-27",is_anonymous:false};
async function fixture(overrides={},enabled=true){
 const {makeHandler}=await import("../supabase/functions/account-deletion/handler.mjs");const calls=[];
 const fn=makeHandler({base:"https://test.invalid",anon:"anon",service:"secret",enabled,fetcher:async(url,req)=>{
  const path=url.split("/auth/v1/")[1];calls.push({path,req});
  const v=overrides[path]||{user:[200,user],otp:[200,{}],verify:[200,{user,access_token:"fresh"}],"logout?scope=global":[204,null],["admin/users/"+id]:[200,{}]}[path];
  if(!v)throw Error("unexpected path "+path);return new Response(v[0]===204?null:JSON.stringify(v[1]),{status:v[0]});
 }});
 const send=(data,auth="Bearer signed",origin="https://shanuuu.xyz")=>fn(new Request("https://test.invalid",{method:"POST",headers:{Authorization:auth,Origin:origin},body:JSON.stringify(data)}));
 return {calls,send};
}
test("disabled, missing token and hostile origin fail before auth calls",async()=>{let x=await fixture({},false);assert.equal((await x.send({action:"request"})).status,503);assert.equal(x.calls.length,0);x=await fixture();assert.equal((await x.send({action:"request"},"")).status,401);assert.equal((await x.send({action:"request"},"Bearer signed","https://other.invalid")).status,403);assert.equal(x.calls.length,0)});
test("request sends OTP only to verified session email; caller cannot supply a target",async()=>{const x=await fixture();assert.equal((await x.send({action:"request",user_id:other})).status,400);assert.equal(x.calls.length,0);assert.equal((await x.send({action:"request"})).status,200);assert.deepEqual(JSON.parse(x.calls[1].req.body),{email:user.email,create_user:false});assert.equal(x.calls.length,2)});
test("invalid confirmation, identity mismatch and failed revocation cannot delete",async()=>{let x=await fixture();assert.equal((await x.send({action:"confirm",confirmation:"wrong",code:"123456"})).status,400);assert.equal(x.calls.length,1);x=await fixture({verify:[200,{user:{...user,id:other},access_token:"fresh"}]});assert.equal((await x.send({action:"confirm",confirmation:"DELETE",code:"123456"})).status,403);assert.ok(!x.calls.some(c=>c.path.startsWith("admin/")));x=await fixture({"logout?scope=global":[500,{}]});assert.equal((await x.send({action:"confirm",confirmation:"DELETE",code:"123456"})).status,502);assert.ok(!x.calls.some(c=>c.path.startsWith("admin/")))});
test("only the current verified user's record is deleted after revocation",async()=>{const x=await fixture();const r=await x.send({action:"confirm",confirmation:"DELETE",code:"123456"});assert.equal(r.status,200);assert.deepEqual(await r.json(),{deleted:true});assert.deepEqual(x.calls.map(c=>c.path),["user","verify","user","logout?scope=global","admin/users/"+id]);assert.equal(x.calls.at(-1).req.headers.Authorization,"Bearer secret")});
