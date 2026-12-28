"use strict";
// Pure decision function, shared by both apps. First-time sync requires a manual
// baseline. It pauses on concurrent edits, remotely removed copies, or local bulk erasure.
function decideCloudSync(s) {
 if(!s.checked || !s.autoEnabled || !s.baselineDigest || !Number.isSafeInteger(s.baselineRevision) ) return "none";
 if(!Number.isSafeInteger(s.remoteRevision))return "conflict";
 const localChanged=s.localDigest!==s.baselineDigest, remoteChanged=s.remoteRevision!==s.baselineRevision;
 if(!localChanged&&!remoteChanged)return "none";
 if((localChanged&&remoteChanged)||s.remoteRevision<s.baselineRevision)return "conflict";
 if(localChanged && s.baselineCount>0 && s.localCount===0)return "conflict";
 if(s.baselineCount>0 && remoteChanged && s.remoteCount===0)return "conflict";
 if(s.demo||s.remoteDemo)return "conflict";
 return localChanged?"upload":"restore";
}
if(typeof module!=="undefined"&&module.exports)module.exports={decideCloudSync};
