const DEFAULT_MODEL="@cf/openai/gpt-oss-120b";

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
    try{
      const input=await request.json();
      const system=input.system||"Você é um orquestrador autônomo. Responda em português e não invente fatos.";
      const payload={
        messages:[
          {role:"system",content:system},
          {role:"user",content:JSON.stringify({
            mission:input.mission,
            state:input.state,
            conversation:(input.conversation||[]).slice(-20)
          })}
        ],
        temperature:0.35,
        max_tokens:1200
      };
      const result=await env.AI.run(env.MODEL||DEFAULT_MODEL,payload);
      const text=result?.response||result?.result?.response||result?.output_text||JSON.stringify(result);
      return new Response(text,{
        headers:{"Content-Type":"application/json",...cors()}
      });
    }catch(error){
      return json({error:"ai_failed",message:error?.message||String(error)},500);
    }
  }
};
