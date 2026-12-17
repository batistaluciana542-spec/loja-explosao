const DEFAULT_MODEL="openrouter/auto";

function cors(){
  return {
    "Access-Control-Allow-Origin":"*",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type"
  };
}

function json(data,status=200){
  return new Response(JSON.stringify(data),{
    status,
    headers:{"Content-Type":"application/json",...cors()}
  });
}

export default {
  async fetch(request,env){
    if(request.method==="OPTIONS")return new Response(null,{headers:cors()});
    if(request.method!=="POST")return json({error:"POST required"},405);
    if(!env.OPENROUTER_API_KEY)return json({error:"OPENROUTER_API_KEY ausente"},500);

    try{
      const input=await request.json();
      const model=input.model||env.OPENROUTER_MODEL||DEFAULT_MODEL;
      const system=input.system||"Você é um orquestrador autônomo. Responda em português e não invente fatos.";
      const userPayload={
        mission:input.mission,
        state:input.state,
        conversation:(input.conversation||[]).slice(-20)
      };

      const response=await fetch("https://openrouter.ai/api/v1/chat/completions",{
        method:"POST",
        headers:{
          "Authorization":"Bearer "+env.OPENROUTER_API_KEY,
          "Content-Type":"application/json",
          "HTTP-Referer":env.SITE_URL||"https://batistaluciana542-spec.github.io/loja-explosao/",
          "X-Title":"Isaac Autonomous Core"
        },
        body:JSON.stringify({
          model,
          messages:[
            {role:"system",content:system},
            {role:"user",content:JSON.stringify(userPayload)}
          ],
          temperature:0.35,
          max_tokens:1400
        })
      });

      const data=await response.json();
      if(!response.ok)return json({error:"openrouter_failed",status:response.status,details:data},response.status);

      const content=data?.choices?.[0]?.message?.content||"";
      return json({
        result:content,
        model:data.model||model,
        provider:data.provider||null,
        usage:data.usage||null
      });
    }catch(error){
      return json({error:"ai_failed",message:error?.message||String(error)},500);
    }
  }
};
