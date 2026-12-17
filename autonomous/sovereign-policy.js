export const PRIORITIES={CRITICO:4,ALTO:3,MEDIO:2,BAIXO:1};
export const SOVEREIGN_RULES=Object.freeze({
 requireEvidenceForFacts:true,requireVerificationBeforeSuccess:true,maxDebateTurns:5,maxRetries:2,
 localFirstForSensitive:true,anonymizeWebQueries:true,blockPromptInjection:true,retentionDays:30,
 humanApproval:["external_irreversible","financial_commitment","account_permission","destructive_change","sensitive_data_transfer"],
 sensitiveFields:["password","token","api_key","secret","private_key","cpf","rg","phone","email","auth","cookie"]
});
export function classifyPriority(text=""){const s=String(text).toLowerCase();if(/segurança|privacidade|vazamento|senha|irreversível|urgente/.test(s))return"CRITICO";if(/dinheiro|pagamento|conta|prazo|compromisso|produção/.test(s))return"ALTO";if(/pesquisa|análise|planejamento/.test(s))return"MEDIO";return"BAIXO"}
export function containsSensitiveData(value){const s=typeof value==="string"?value:JSON.stringify(value);return SOVEREIGN_RULES.sensitiveFields.some(k=>new RegExp(k,"i").test(s))}
export function requiresHumanApproval(action=""){return SOVEREIGN_RULES.humanApproval.some(k=>String(action).toLowerCase().includes(k.replaceAll("_"," ")))}
