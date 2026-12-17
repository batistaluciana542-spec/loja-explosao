export function scoreComparison(options){
  return options.map(x=>{
    const risk=x.risk==null?5:x.risk;
    const cost=x.cost==null?5:Math.min(10,x.cost);
    const evidence=x.evidenceScore==null?5:x.evidenceScore;
    const benefit=x.benefitScore==null?5:x.benefitScore;
    const score=(benefit*0.4)+(evidence*0.25)+((10-risk)*0.2)+((10-cost)*0.15);
    return {...x,score:Number(score.toFixed(2))};
  }).sort((a,b)=>b.score-a.score);
}
