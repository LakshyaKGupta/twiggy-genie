import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { sql } from "@/db/client";

export const profile = z.object({
  city:z.enum(["Bengaluru","Mumbai","Delhi","Hyderabad","Chennai","Pune"]),
  diet:z.enum(["veg","jain","eggetarian","nonveg"]),
  allergens:z.array(z.enum(["dairy","gluten","peanut","soy","tree_nut","egg","shellfish"])).max(7),
  budget:z.number().nonnegative().max(1000000).nullable().optional(),
  address:z.string().max(300).optional(), lat:z.number().min(-90).max(90).optional(),
  lng:z.number().min(-180).max(180).optional()
}).strict().refine(p=>(p.lat===undefined)===(p.lng===undefined),"Supply both coordinates");
const credentials=z.object({email:z.email().max(254).transform(x=>x.toLowerCase()),password:z.string().min(8).max(72).refine(x=>Buffer.byteLength(x)<=72)}).strict();
export class HttpError extends Error { constructor(public status:number,message:string){super(message)} }
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
export async function identity(req:Request,bearerOnly=false):Promise<string>{
  const bearer=req.headers.get("authorization");
  const token=bearer?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
  const session=req.headers.get("cookie")?.match(/(?:^|;\s*)twiggy_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
  if(!token&&(bearer||bearerOnly||!session))throw new HttpError(401,"Sign in or supply a valid bearer token");
  const rows=token?await sql`select user_id from api_tokens where token_hash=${hash(token)} and expires_at>now()`:
    await sql`select user_id from sessions where token_hash=${hash(session!)} and expires_at>now()`;
  if(!rows.length)throw new HttpError(401,"Credential expired or invalid");
  return rows[0].user_id;
}
export async function issueToken(user:string){
  const token=randomBytes(32).toString("base64url");
  await sql`insert into api_tokens(token_hash,user_id,expires_at) values(${hash(token)},${user},now()+interval '30 days')`;
  return token;
}
export async function limit(req:Request,action:string,maximum=60){
  const address=req.headers.get("x-vercel-forwarded-for")??"local";
  const key=hash(action+" "+address);
  const [row]=await sql`insert into rate_limits(key,hits,expires_at) values(${key},1,now()+interval '1 minute')
  on conflict(key) do update set hits=case when rate_limits.expires_at<=now() then 1 else rate_limits.hits+1 end,
  expires_at=case when rate_limits.expires_at<=now() then excluded.expires_at else rate_limits.expires_at end returning hits`;
  if(row.hits>maximum)throw new HttpError(429,"Try again in a minute");
}
export async function account(req:Request,signup:boolean){
  await limit(req,"auth");
  const c=credentials.parse(await req.json());
  let user:string;
  if(signup){
    const digest=await bcrypt.hash(c.password,12);
    const rows=await sql`insert into users(email,password_hash) values(${c.email},${digest}) on conflict(email) do nothing returning id`;
    if(!rows.length)throw new HttpError(409,"Account already exists");
    user=rows[0].id;
  }else{
    const [row]=await sql`select id,password_hash from users where email=${c.email}`;
    if(!row?.password_hash||!await bcrypt.compare(c.password,row.password_hash))throw new HttpError(401,"Invalid credentials");
    user=row.id;
  }
  const session=randomBytes(32).toString("base64url");
  await sql`insert into sessions(token_hash,user_id,expires_at) values(${hash(session)},${user},now()+interval '7 days')`;
  return Response.json({ok:true},{headers:{"set-cookie":`twiggy_session=${session}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${new URL(req.url).protocol==="https:"?"; Secure":""}`}});
}
export async function saveProfile(user:string,p:z.infer<typeof profile>){
  const cost=p.budget==null?null:Math.round(p.budget*100);
  await sql`insert into profiles(user_id,diet,city,allergens,default_budget_paise,address,lat,lng)
    values(${user},${p.diet},${p.city},${p.allergens},${cost},${p.address??null},${p.lat??null},${p.lng??null})
    on conflict(user_id) do update set diet=excluded.diet,city=excluded.city,allergens=excluded.allergens,
    default_budget_paise=excluded.default_budget_paise,address=excluded.address,lat=excluded.lat,lng=excluded.lng`;
}
