export class BudgetGuard{
 constructor({maxMs=120000,maxCalls=30,maxTokens=30000}={}){this.maxMs=maxMs;this.maxCalls=maxCalls;this.maxTokens=maxTokens;this.started=Date.now();this.calls=0;this.tokens=0}
 allow({tokens=0}={}){if(Date.now()-this.started>=this.maxMs)return {allowed:false,reason:"tempo"};if(this.calls>=this.maxCalls)return {allowed:false,reason:"chamadas"};if(this.tokens+tokens>this.maxTokens)return {allowed:false,reason:"tokens"};this.calls++;this.tokens+=tokens;return {allowed:true}}
 stats(){return {elapsedMs:Date.now()-this.started,calls:this.calls,tokens:this.tokens,limits:{maxMs:this.maxMs,maxCalls:this.maxCalls,maxTokens:this.maxTokens}}}
}
export function qualityScore({accuracy=0,conciseness=0,ruleCompliance=0,utility=0}={}){return Math.round((accuracy+conciseness+ruleCompliance+utility)/4)}
export function routeModel({complexity="medium",current=false,costSensitive=false}={}){if(costSensitive||complexity==="low")return "fast/economical";if(current||complexity==="high")return "deep/current";return "balanced"}
