const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
test("automated deletion endpoint is not shipped",()=>assert.equal(fs.existsSync(path.join(root,"supabase/functions/account-deletion")),false));
test("native automated deletion is removed and support remains",()=>{const swift=fs.readFileSync(path.join(root,"Shanuuu/AppDelegate.swift"),"utf8");assert.doesNotMatch(swift,/deleteOnline|deletionAction|\/functions\/v1\/account-deletion/);assert.match(swift,/case "deleteRequest"/)});
test("web UI has only support deletion",()=>{const web=fs.readFileSync(path.join(root,"Shanuuu/Web/v2.js"),"utf8");assert.doesNotMatch(web,/deleteOnline|Verify online deletion/);assert.match(web,/data-v2-action="deleteRequest"/)});
