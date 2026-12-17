const KEY="isaac-sovereign-backup-v1";
export function exportBackup(state){
 const payload={version:1,exportedAt:new Date().toISOString(),state};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="isaac-sovereign-backup-"+Date.now()+".json";a.click();URL.revokeObjectURL(url);
 return payload;
}
export async function validateBackup(file){
 if(!file||file.size>5_000_000)throw new Error("Backup ausente ou maior que 5 MB.");
 const text=await file.text(),data=JSON.parse(text);
 if(!data||typeof data!=="object"||!data.state)throw new Error("Estrutura de backup inválida.");
 return data;
}
export function saveBackupSnapshot(state){try{localStorage.setItem(KEY,JSON.stringify({savedAt:new Date().toISOString(),state}))}catch{}}
export function loadBackupSnapshot(){try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch{return null}}
