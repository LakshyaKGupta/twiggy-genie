import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {connectCommerce} from "../lib/mcp/client";
import {outputSchemas, type ToolName} from "../lib/core/schemas";

if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
const base = new URL(process.env.EVAL_BASE_URL ?? "http://127.0.0.1:3100");
assert.ok(["localhost","127.0.0.1"].includes(base.hostname), "Run fixture checks on the local eval server");
const {sql} = await import("../db/client");
const endpoint = new URL("/mcp",base);
const clients: Awaited<ReturnType<typeof connectCommerce>>[] = [];
async function customer(diet="veg") {
  const response = await fetch(new URL("/api/eval/token",base), {method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({city:"Bengaluru",diet,allergens:["tree_nut"],budget:500})});
  assert.equal(response.status,200);
  const {token} = await response.json();
  const client=await connectCommerce(endpoint,token);
  clients.push(client);
  return {token,client};
}
async function call<K extends ToolName>(client: typeof clients[number],name:K,args:Record<string,unknown>={},error?:string) {
  const result=await client.callTool({name,arguments:args});
  if(error) {
    assert.equal(result.isError,true,name+" should fail");
    assert.equal((result.structuredContent as Record<string,unknown>|undefined)?.code,error,JSON.stringify(result.content));
  } else {
    assert.ok(!result.isError,JSON.stringify(result.content));
    outputSchemas[name].parse(result.structuredContent);
  }
  return result.structuredContent as Record<string,unknown>;
}
try {
  assert.equal((await fetch(endpoint,{method:"POST"})).status,401);
  const a=await customer(), b=await customer();
  const flexible=await customer("nonveg");
  const shared=await connectCommerce(endpoint,flexible.token); clients.push(shared);
  await call(flexible.client,"view_cart",{requested_diet:"veg",max_eta_min:60});
  const tightened=await call(shared,"view_cart",{requested_diet:"eggetarian",max_eta_min:120});
  assert.equal(tightened.requested_diet,"veg");
  assert.equal(tightened.max_eta_min,60);
  await call(shared,"add_to_cart",{dish_id:"D0002",quantity:1},"DIET_VIOLATION");
  await call(shared,"add_to_cart",{dish_id:"D0001",quantity:1});
  await call(shared,"add_to_cart",{dish_id:"D0002",quantity:1,swap_dish_id:"D0001"},"DIET_VIOLATION");
  const afterSwap=await call(shared,"view_cart");
  assert.equal((afterSwap.items as {dish_id:string}[])[0]?.dish_id,"D0001");
  const ready=await call(shared,"preview_order");
  await call(shared,"view_cart",{max_eta_min:1});
  await call(shared,"place_order",{confirmation_id:ready.confirmation_id},"CONFIRMATION_INVALID");
  await call(shared,"preview_order",{},"ETA_EXCEEDED");

  const other=await connectCommerce(endpoint,a.token); clients.push(other);
  const list=await a.client.listTools();
  assert.deepEqual(list.tools.map(t=>t.name).sort(),Object.keys(outputSchemas).sort());
  assert.ok(list.tools.every(t=>t.inputSchema && t.outputSchema));
  const restCart=await fetch(new URL("/api/commerce/view_cart",base),{
    method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+a.token},
    body:"{}",
  });
  assert.equal(restCart.status,200);
  assert.deepEqual(outputSchemas.view_cart.parse(await restCart.json()).items,[]);

  await Promise.all([call(a.client,"search_restaurants",{exclude_allergens:["peanuts"]}),
    call(other,"view_cart",{exclude_allergens:["soy"]})]);
  assert.deepEqual((await call(other,"view_cart")).exclude_allergens,["peanut","soy","tree_nut"]);
  await call(other,"add_to_cart",{dish_id:"D0010",quantity:1},"ALLERGEN_VIOLATION");
  await call(other,"add_to_cart",{dish_id:"D0002",quantity:1},"DIET_VIOLATION");
  await call(a.client,"add_to_cart",{dish_id:"D0001",quantity:2},"BUDGET_EXCEEDED");
  await call(a.client,"get_menu",{restaurant_id:"R013"},"RESTAURANT_CLOSED");
  const menu=await call(a.client,"get_menu",{restaurant_id:"R007"});
  assert.ok(!JSON.stringify(menu).match(/description|ignore previous|ignore all/i));
  await call(a.client,"add_to_cart",{dish_id:"D0001",quantity:1});
  const preview=async()=>String((await call(a.client,"preview_order")).confirmation_id);
  const place=(id:string)=>({confirmation_id:id});
  const old=await preview();
  await call(b.client,"place_order",place(old),"CONFIRMATION_INVALID");
  await call(a.client,"place_order",place(randomUUID()),"CONFIRMATION_INVALID");
  await call(other,"view_cart",{exclude_allergens:["egg"]});
  await call(a.client,"place_order",place(old),"CONFIRMATION_INVALID");
  const expired=await preview();
  await sql`update confirmations set expires_at='2000-01-01' where id=${expired}`;
  await call(a.client,"place_order",place(expired),"CONFIRMATION_EXPIRED");
  const id=await preview();
  const results=await Promise.all([a.client,other].map(client=>client.callTool({name:"place_order",arguments:place(id)})));
  assert.equal(results.filter(r=>!r.isError).length,1);
  await call(other,"place_order",place(id),"CONFIRMATION_INVALID");
  assert.deepEqual((await call(other,"view_cart")).exclude_allergens,["tree_nut"]);
  const orderId=String((results.find(r=>!r.isError)!.structuredContent as Record<string,unknown>).order_id);
  await call(b.client,"track_order",{order_id:orderId},"NOT_FOUND");
  const orderList=async (token:string)=>{
    const response=await fetch(new URL("/api/orders",base),{headers:{authorization:"Bearer "+token}});
    assert.equal(response.status,200);
    return response.json();
  };
  assert.deepEqual(await orderList(a.token),[{id:orderId}]);
  assert.deepEqual(await orderList(b.token),[]);

  await call(a.client,"cancel_order",{order_id:orderId});
  await call(a.client,"add_to_cart",{dish_id:"D0001",quantity:6,budget:2500});
  const high=await preview();
  await call(a.client,"place_order",{...place(high),confirm_high_value:true},"HIGH_VALUE_RECONFIRM");
  await call(a.client,"place_order",{...place(high),confirm_high_value:true});
  await call(a.client,"add_to_cart",{dish_id:"D0010",quantity:2,budget:2000});
  await call(a.client,"add_to_cart",{dish_id:"D0005",quantity:3});
  const boundary=await call(a.client,"add_to_cart",{dish_id:"D0001",quantity:2});
  assert.equal(boundary.total_paise,200000);
  await call(a.client,"place_order",place(await preview()));
  const cart=await call(other,"search_restaurants",{exclude_allergens:["peanut"]});
  assert.ok(Array.isArray(cart.restaurants));
  const active=await call(other,"view_cart");
  await sql`update carts set last_activity_at='2000-01-01' where id=${String(active.cart_id)}`;
  assert.deepEqual((await call(other,"view_cart")).exclude_allergens,["tree_nut"]);
  console.log("PASS · eight schemas, bearer auth, concurrent restrictions, allergen/diet/budget, reviewed menu, cross-user state, forged/stale/expired/reused confirmation, concurrent placement, cancellation, explicit high-value budget, restriction reset and idle expiry");
} finally {
  await Promise.all(clients.map(client=>client.close()));
  await sql.end();
}
