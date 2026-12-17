const KEY="isaac-sovereign-audit-v1";
export function audit(e){try{const a=JSON.parse(localStorage.getItem(KEY)||"[]");a.push({...e,time:e.time||new Date().toISOString(),auditVersion:"1.0"});localStorage.setItem(KEY,JSON.stringify(a.slice(-1000)))}catch{}}
export function getAudit(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}} export function clearAudit(){try{localStorage.removeItem(KEY)}catch{}}
