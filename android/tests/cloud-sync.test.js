const {test}=require("node:test"),assert=require("node:assert/strict"),{decideCloudSync}=require("../app/src/main/assets/web/cloud-sync.js");
const baseline={checked:true,autoEnabled:true,baselineDigest:"x",localDigest:"x",baselineRevision:2,remoteRevision:2,baselineCount:2,localCount:2,remoteCount:2,demo:false,remoteDemo:false};
function check(patch,expected){assert.equal(decideCloudSync({...baseline,...patch}),expected)}
test("an explicit baseline and opt-in are required",()=>{check({baselineDigest:null},"none");check({autoEnabled:false},"none");check({checked:false},"none")});
test("unchanged, one-sided edits and simultaneous edits",()=>{check({},"none");check({localDigest:"new"},"upload");check({remoteRevision:3},"restore");check({localDigest:"new",remoteRevision:3},"conflict")});
test("protect local erasure, remote rollback and sample plans",()=>{check({localDigest:"new",localCount:0},"conflict");check({remoteRevision:1},"conflict");check({localDigest:"new",demo:true},"conflict");check({remoteRevision:null},"conflict");check({remoteRevision:3,remoteCount:0},"conflict");check({remoteRevision:3,remoteDemo:true},"conflict")});
