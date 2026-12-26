import { z } from "zod";
import { sql } from "@/db/client";
import { CommerceError, invoke, toolNames, type ToolName } from "@/lib/core";
import { account, identity, HttpError, issueToken, limit, profile, saveProfile } from "@/lib/auth";
type Params={params:Promise<{path:string[]}>};
async function route(req:Request,ctx:Params){
 try{
  const path=(await ctx.params).path.join("/");
  const post=req.method==="POST";
  const origin=req.headers.get("origin");
  if(post&&origin&&origin!==new URL(req.url).origin)throw new HttpError(403,"Origin is not allowed");
  if(post&&(path==="auth/signup"||path==="auth/login"))return await account(req,path==="auth/signup");
  if(post&&path==="eval/token"){
    await limit(req,"eval");
    const p=profile.parse(await req.json());
    const [row]=await sql`insert into users(is_eval) values(true) returning id`;
    await saveProfile(row.id,p);
    return Response.json({token:await issueToken(row.id)});
  }
  const user=await identity(req);
  if(path==="profile"&&post){await saveProfile(user,profile.parse(await req.json()));return Response.json({ok:true});}
  if(path==="profile"&&!post){const [row]=await sql`select diet,city,allergens,default_budget_paise,address,lat,lng from profiles where user_id=${user}`;return Response.json(row??null);}
  if(path==="tokens"&&post)return Response.json({token:await issueToken(user)});
  if(path==="tokens/revoke"&&post){await sql`delete from api_tokens where user_id=${user}`;return Response.json({ok:true});}
  if(!post&&path==="orders"){
    const orders=await sql`select id from orders where user_id=${user} order by placed_at desc limit 100`;
    return Response.json(orders);
  }
  if(post&&path.startsWith("commerce/")){
    const tool=path.slice("commerce/".length);
    if(toolNames.includes(tool as ToolName))return Response.json(await invoke(user,tool as ToolName,await req.json()));
  }
  throw new HttpError(404,"Unknown route");
 }catch(e){
  if(e instanceof CommerceError){
    const status=e.code==="NOT_FOUND"?404:e.code==="INVALID_INPUT"?400:409;
    return Response.json({error:{code:e.code,message:e.message,hint:e.hint}},{status});
  }
  if(e instanceof HttpError)return Response.json({error:e.message},{status:e.status});
  if(e instanceof z.ZodError||e instanceof SyntaxError)return Response.json({error:"Invalid input"},{status:400});
  return Response.json({error:"Request failed"},{status:500});
 }
}
export {route as GET,route as POST};
