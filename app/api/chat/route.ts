import {createHash} from "node:crypto";
import {z} from "zod";
import {sql} from "@/db/client";
import {identity,issueToken,HttpError} from "@/lib/auth";
import {connectCommerce} from "@/lib/mcp/client";
import {handleMcpRequest} from "@/lib/mcp/http";
import {runTurn,previewSchema,isYes,type Reply} from "@/lib/agent/turn";

export const maxDuration=120;
const input=z.strictObject({message:z.string().trim().min(1).max(2000),thread:z.uuid().optional(),
  action:z.enum(["confirm","dismiss"]).optional(),replyTo:z.uuid().optional()});
export async function POST(req:Request){
  let token:string|undefined;
  let client:Awaited<ReturnType<typeof connectCommerce>>|undefined;
  const cleanup=async()=>{
    try{await client?.close();}finally{if(token)await sql`delete from api_tokens where token_hash=${createHash("sha256").update(token).digest("hex")}`;}
  };
  let streaming=false;
  try{
    if(req.headers.get("origin") && req.headers.get("origin")!==new URL(req.url).origin)throw new HttpError(403,"Invalid origin");
    const user=await identity(req);
    const args=input.parse(await req.json());
    const [thread]=args.thread ? await sql`select id from chat_threads where id=${args.thread} and user_id=${user}` :
      await sql`insert into chat_threads(user_id) values(${user}) returning id`;
    if(!thread)throw new HttpError(404,"Conversation unavailable");
    const history=await sql`select id,role,content from chat_messages where thread_id=${thread.id} order by created_at desc,id desc limit 16`;
    const last=history[0];
    let pending:z.infer<typeof previewSchema>|null=null;
    if(last?.role==="assistant" && last.content.preview && !last.content.closed){
      if(args.replyTo && args.replyTo!==last.id)throw new HttpError(409,"Review the latest preview");
      const claimed=await sql`update chat_messages set content=jsonb_set(content,'{closed}','true') where id=${last.id}
        and coalesce((content->>'closed')::boolean,false)=false returning id`;
      if(claimed.length)pending=previewSchema.parse(last.content.preview);
    }
    if(args.action==="confirm" && (!args.replyTo||!isYes(args.message)))throw new HttpError(400,"Confirm the displayed preview");
    await sql`insert into chat_messages(thread_id,role,content) values(${thread.id},'user',${JSON.stringify({text:args.message})}::jsonb)`;
    token=await issueToken(user);
    const external=process.env.MCP_BASE_URL;
    const endpoint=new URL("/mcp",external||new URL(req.url).origin);
    client=await connectCommerce(endpoint,token,external?undefined:(input,init)=>handleMcpRequest(new Request(input,init)));
    const context=history.reverse().map(row=>({role:row.role as "user"|"assistant",content:String(row.content.text)}));
    async function finish(onText?:(text:string)=>void) {
      const result:Reply=await runTurn(client!,args.message,context,pending,args.action==="dismiss",onText);
      const [stored]=await sql`insert into chat_messages(thread_id,role,content) values(${thread.id},'assistant',${JSON.stringify(result)}::jsonb) returning id`;
      return {...result,id:stored.id,thread:thread.id};
    }
    if(req.headers.get("accept")?.includes("application/x-ndjson")){
      streaming=true;
      const encoder=new TextEncoder();
      const stream=new ReadableStream({
        async start(controller){
          const emit=(event:unknown)=>controller.enqueue(encoder.encode(JSON.stringify(event)+"\n"));
          try{emit({type:"done",reply:await finish(text=>emit({type:"text",text}))});}
          catch{emit({type:"error",error:"Genie could not complete the turn."});}
          finally{await cleanup();controller.close();}
        }
      });
      return new Response(stream,{headers:{"content-type":"application/x-ndjson","cache-control":"no-store"}});
    }
    return Response.json(await finish());
  }catch(e){
    return Response.json({error:e instanceof HttpError?e.message:e instanceof z.ZodError?"Invalid chat request":"Genie could not finish this turn. Review your cart before retrying."},
      {status:e instanceof HttpError?e.status:e instanceof z.ZodError?400:503});
  }finally{
    if(!streaming)await cleanup();
  }
}
