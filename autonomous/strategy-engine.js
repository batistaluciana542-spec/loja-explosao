export function rootCause(problem,answers=[]){const chain=[];let current=String(problem||"");for(let i=0;i<5;i++){chain.push(current);current=answers[i]||current}return {method:"5-porquês",chain,candidateRoot:current}}
export function decisionMatrix(options=[]){return options.map(o=>({...o,score:(Number(o.impact)||0)*3-(Number(o.cost)||0)-(Number(o.risk)||0)+(Number(o.speed)||0)})).sort((a,b)=>b.score-a.score)}
export function scenarios(base){return {optimista:{...base,risk:"baixo"},realista:{...base,risk:"médio"},pessimista:{...base,risk:"alto"}}}
export function premortem(plan){return {plan,likelyFailures:["premissa inválida","dependência indisponível","estimativa subdimensionada"],contingency:"reduzir escopo e voltar ao último checkpoint verificável"}}
export function recommendation({decision,justification,risks,nextStep}){return {decision,justification,risks,nextStep}}
export function weeklyPlan(goal,weeks=12){return {goal,horizonWeeks:weeks,weeks:Array.from({length:weeks},(_,i)=>({week:i+1,milestone:i===0?"MVP e baseline":"marco "+(i+1)}))}}
