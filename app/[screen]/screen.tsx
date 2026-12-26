"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {FormEvent,useState,useEffect,useSyncExternalStore} from "react";
type Profile={city:string;diet:string;address:string|null;allergens:string[];default_budget_paise:number|null};
const subscribeToHydration = () => () => {};
const clientIsReady = () => true;
const serverIsReady = () => false;

export function AccountScreen({screen}:{screen:string}){
 const router=useRouter();
 const ready=useSyncExternalStore(subscribeToHydration,clientIsReady,serverIsReady);
 const [saving,setSaving]=useState(false);
 const auth=screen==="signup"||screen==="login";
 const [message,setMessage]=useState(""),[token,setToken]=useState(""),[data,setData]=useState<Profile|null>(null);
 const [orders,setOrders]=useState<{id:string}[]|null>(null);
 useEffect(()=>{if(auth)return; const path=screen==="orders"?"orders":"profile";
 fetch("/api/"+path).then(async r=>{if(r.status===401){router.push("/login");return;}if(!r.ok)throw Error();const value=await r.json();if(screen==="orders")setOrders(value);else setData(value);}).catch(()=>setMessage("Could not load your account."));},[screen,auth,router]);
 async function post(path:string,body:unknown={}){
  const r=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const v=await r.json();if(!r.ok)throw Error(v.error??"Request failed");return v;
 }
 async function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault();
 if(!ready||saving)return;
 setSaving(true);
 setMessage("Saving…");
 const f=new FormData(e.currentTarget);
 try{if(auth){await post("auth/"+screen,{email:f.get("email"),password:f.get("password")});router.push(screen==="signup"?"/onboarding":"/genie");}
 else {await post("profile",{diet:f.get("diet"),city:f.get("city"),address:f.get("address"),allergens:f.getAll("allergen"),budget:f.get("budget")?Number(f.get("budget")):null});setMessage("Preferences saved.");if(screen==="onboarding")router.push("/genie");}}
 catch(e){setMessage(String(e instanceof Error?e.message:e));}
 finally{setSaving(false);}}
 return <main className="account-page"><h1>{{signup:"Create your account",login:"Sign in",onboarding:"Ordering preferences",settings:"Settings",orders:"Your orders"}[screen]}</h1>
 {screen==="orders"?<>{orders===null?"Loading orders…":orders.length?orders.map(o=><p key={o.id}><Link href={"/orders/"+o.id}>{o.id}</Link></p>):"No orders yet."}</>:
 <form className="account-form" method="post" onSubmit={submit} key={data?JSON.stringify(data):"new"}>
 {auth?<><label>Email<input type="email" name="email" autoComplete="email" required/></label><label>Password<input name="password" type="password" autoComplete={screen==="signup"?"new-password":"current-password"} minLength={8} required/></label></>:<>
 <label>City<select name="city" defaultValue={data?.city}>{["Bengaluru","Mumbai","Pune","Delhi","Chennai","Hyderabad"].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Address<input name="address" defaultValue={data?.address??""}/></label><label>Diet<select name="diet" defaultValue={data?.diet}>{["veg","eggetarian","nonveg","jain"].map(x=><option key={x}>{x}</option>)}</select></label>
 <fieldset className="allergen-options"><legend>Exclude allergens</legend>{["egg","gluten","soy","tree_nut","dairy","shellfish","peanut"].map(x=><label key={x}><input type="checkbox" name="allergen" value={x} defaultChecked={data?.allergens.includes(x)}/>{x.replace("_"," ")}</label>)}</fieldset>
 <label>Default budget (₹)<input type="number" name="budget" min="0" step=".01" defaultValue={data?.default_budget_paise!=null?data.default_budget_paise/100:""}/></label></>}
 <button disabled={!ready||saving}>{auth?(screen==="signup"?"Sign up":"Sign in"):"Save preferences"}</button></form>}
 {screen==="settings"&&<section><h2>MCP access</h2><button onClick={()=>post("tokens").then(v=>setToken(v.token)).catch(e=>setMessage(e.message))}>Create bearer token</button> <button onClick={()=>post("tokens/revoke").then(()=>{setToken("");setMessage("Tokens revoked.");}).catch(e=>setMessage(e.message))}>Revoke all tokens</button>
 {token&&<textarea readOnly aria-label="MCP client configuration" value={JSON.stringify({mcpServers:{twiggy:{url:location.origin+"/mcp",headers:{Authorization:"Bearer "+token}}}},null,2)}/>}</section>}
 {auth&&<Link className="account-switch" href={screen==="login"?"/signup":"/login"}>{screen==="login"?"Create account":"Sign in"}</Link>}<p role="status">{message}</p></main>
}
