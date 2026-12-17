const TYPES=["PROPOSTA","EVIDENCIA","CRITICA","RISCO","PEDIDO","DECISAO","ACAO","VERIFICACAO","MEMORIA","ALERTA"];
export function makeMessage({from,to,type="PEDIDO",objective="",content="",status="novo",priority="MEDIO",cycle=0,traceId=""}){return Object.freeze({version:"1.0",id:"msg-"+Date.now()+"-"+Math.random().toString(36).slice(2,8),traceId:traceId||"trace-"+Date.now(),time:new Date().toISOString(),cycle,from,to,type:TYPES.includes(type)?type:"PEDIDO",objective,content,status,priority})}
export function validateMessage(m){return Boolean(m&&m.version&&m.id&&m.from&&m.to&&TYPES.includes(m.type)&&m.content)}
export function compact(messages=[],limit=80){return messages.slice(-limit)}
