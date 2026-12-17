const KEY="isaac-idempotency-v1";
function read(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}}
function write(x){try{localStorage.setItem(KEY,JSON.stringify(x))}catch{}}
export function idempotencyKey({operation,resource,id,params={}}={}){return [operation,resource,id,JSON.stringify(params)].join("|")}
export function begin(key){const x=read();if(x[key]?.status==="done")return {duplicate:true,result:x[key].result};if(x[key]?.status==="running")return {duplicate:true,running:true};x[key]={status:"running",startedAt:new Date().toISOString()};write(x);return {duplicate:false}}
export function finish(key,result){const x=read();x[key]={status:"done",finishedAt:new Date().toISOString(),result};write(x);return result}
export function fail(key,error){const x=read();x[key]={status:"failed",failedAt:new Date().toISOString(),error:String(error)};write(x)}
