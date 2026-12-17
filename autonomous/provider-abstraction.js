export const PROVIDERS=Object.freeze({OPENROUTER:"openrouter",LOCAL:"local",CLOUDFLARE:"cloudflare"});
export class AIProviderRouter{
 constructor({providers={}}={}){this.providers=providers}
 register(name,provider){if(provider?.generate)this.providers[name]=provider}
 async generate({preferred="openrouter",fallback="local",...input}){
  for(const name of [preferred,fallback]){const p=this.providers[name];if(!p)continue;const started=Date.now();try{const r=await p.generate(input);return {ok:true,provider:name,result:r,durationMs:Date.now()-started}}catch(e){if(name===fallback)return {ok:false,error:String(e),provider:name,durationMs:Date.now()-started}}}
  return {ok:false,error:"nenhum provedor disponível"}
 }
}
