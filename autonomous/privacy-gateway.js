import {containsSensitiveData} from "./sovereign-policy.js";
export function anonymizeQuery(q=""){let s=String(q);s=s.replace(/(?:senha|password|token|api[_ -]?key|secret)\s*[:=]\s*[^\s,;]+/gi,"[DADO_REMOVIDO]");s=s.replace(/\b\d{11}\b/g,"[DOCUMENTO_REMOVIDO]");s=s.replace(/\+?\d[\d\s().-]{8,}\d/g,"[TELEFONE_REMOVIDO]");s=s.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"[EMAIL_REMOVIDO]");return s.trim()}
export function externalDataDecision(q){return{blocked:containsSensitiveData(q),sanitized:anonymizeQuery(q)}}
