const KEY="isaac-autonomous-triggers-v1";

function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
function save(x){localStorage.setItem(KEY,JSON.stringify(x.slice(-100)))}

export function addTrigger(trigger){
  const all=load();
  const item={
    id:trigger.id||"trigger-"+Date.now(),
    type:trigger.type||"command",
    pattern:String(trigger.pattern||""),
    action:String(trigger.action||""),
    enabled:trigger.enabled!==false,
    createdAt:new Date().toISOString()
  };
  all.push(item);save(all);return item;
}
export function listTriggers(){return load()}
export function removeTrigger(id){save(load().filter(x=>x.id!==id))}
export function matchTriggers(event){
  return load().filter(t=>t.enabled&&(
    t.type==="always" ||
    (t.type==="command" && String(event.command||"").toLowerCase().includes(t.pattern.toLowerCase())) ||
    (t.type==="file" && String(event.fileName||"").toLowerCase().endsWith(t.pattern.toLowerCase()))
  ));
}
export function setTriggerEnabled(id,enabled){save(load().map(x=>x.id===id?{...x,enabled:Boolean(enabled)}:x))}
