const KEY="isaac-sovereign-audit-v1";
const SECRET=/((api[_-]?key|token|password|passwd|secret|authorization)\s*[:=]\s*)[^\s,;]+/gi;
const EMAIL=/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
function redact(v){if(typeof v==="string")return v.replace(SECRET,"$1[REDACTED]").replace(EMAIL,"[EMAIL_REDACTED]");if(Array.isArray(v))return v.map(redact);if(v&&typeof v==="object")return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,redact(x)]));return v}
export function audit(e){try{const a=JSON.parse(localStorage.getItem(KEY)||"[]");a.push({...redact(e),time:e.time||new Date().toISOString(),auditVersion:"2.0"});localStorage.setItem(KEY,JSON.stringify(a.slice(-1500)))}catch{}}
export function getAudit(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
export function clearAudit(){try{localStorage.removeItem(KEY)}catch{}}
