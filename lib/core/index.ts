import type { TransactionSql } from "postgres";
import { sql } from "../../db/client";
import { inputSchemas, outputSchemas, type ToolName } from "./schemas";
import { CommerceError, normalizeAllergens, safety, schedule, travelMinutes, tighterDiet, type RequestedDiet } from "./rules";
export { inputSchemas, outputSchemas, toolNames, type ToolName } from "./schemas";
export { CommerceError, normalizeAllergens } from "./rules";

type Tx = TransactionSql<Record<string, never>>;
type Args = { requested_diet?:RequestedDiet; exclude_allergens?:string[]; budget?:number; max_eta_min?:number; query?:string; cuisine?:string;
  dish_query?:string; restaurant_query?:string; portions?:number; prefer_spicy?:boolean; max_spice_level?:number; include_dish?:boolean; savory?:boolean;
  veg?:boolean; max_price?:number; min_rating?:number; spice_level?:number; restaurant_id?:string; filters?:Args;
  dish_id?:string; swap_dish_id?:string; quantity?:number; replace_cart?:boolean; confirmation_id?:string; confirm_high_value?:boolean; order_id?:string };
type Profile = { diet:string; allergens:string[]; city:string; lat:number|null; lng:number|null; default_budget_paise:number|null };
type Cart = { id:string; version:number; restaurant_id:string|null; exclude_allergens:string[]; request_budget_paise:number|null;
  max_eta_min:number|null; requested_diet:RequestedDiet|null; last_activity_at:Date };
type Restaurant = {id:string; name:string; city:string; cuisine:string; rating:number; lat:number; lng:number; open_hours:string; is_open:boolean};
type Dish = {id:string; restaurant_id:string; name:string; veg_type:string; jain_friendly:boolean; allergens:string[];
  price_paise:number; prep_minutes:number; spice_level:number; rating:number};
type Order = {id:string; placed_at:Date; accepted_at:Date; preparing_at:Date; out_for_delivery_at:Date;
  delivered_at:Date; cancelled_at:Date|null};
type Context = { tx:Tx; userId:string; now:Date; cart:Cart; profile:Profile; restaurants:Restaurant[]; excluded:string[];
  budget:number|null; lat:number; lng:number };
const fail = (code:string,message:string,hint?:string):never => { throw new CommerceError(code,message,hint); };
function requireOpen(rows:Restaurant[],now:Date) {
  const times=rows.map(r=>schedule(r.open_hours,r.is_open,now));
  if(times.some(t=>t.open)) return;
  const next=times.flatMap(t=>t.next?[t.next]:[]).sort()[0];
  fail("RESTAURANT_CLOSED","No restaurant in this selection is open.",next?`Next scheduled opening: ${next}.`:"No scheduled reopening is available.");
}
function getRestaurant(ctx:Context,id:string|null) {
  return ctx.restaurants.find(r=>r.id===id)??fail("NOT_FOUND","Restaurant unavailable in your city.");
}
function eta(ctx:Context,r:Restaurant,prep:number) {
  return prep+travelMinutes(ctx.lat,ctx.lng,r.lat,r.lng);
}
function checkSafety(ctx:Context,dish:Dish) {
  safety(dish,ctx.profile.diet,ctx.excluded);
  if(ctx.cart.requested_diet) safety(dish,ctx.cart.requested_diet,ctx.excluded);
}
function acceptable(ctx:Context,d:Dish,r:Restaurant,a:Args) {
  try { checkSafety(ctx,d); } catch(e) { if(e instanceof CommerceError) return false; throw e; }
  const query=a.query?.toLowerCase();
  return (!query||[r.name,r.cuisine,d.name].some(s=>s.toLowerCase().includes(query))) &&
    (!a.veg||d.veg_type==="veg") && (a.max_price===undefined||d.price_paise<=Math.round(a.max_price*100)) &&
    (!a.dish_query||d.name.toLowerCase().includes(a.dish_query.toLowerCase())) &&
    (ctx.budget===null||d.price_paise*(a.portions??1)<=ctx.budget) && (!a.cuisine||r.cuisine.toLowerCase()===a.cuisine.toLowerCase()) &&
    (a.spice_level===undefined||d.spice_level===a.spice_level) &&
    (a.max_spice_level===undefined||d.spice_level<=a.max_spice_level) &&
    (ctx.cart.max_eta_min===null||eta(ctx,r,d.prep_minutes)<=ctx.cart.max_eta_min);
}
async function browse(ctx:Context,tool:ToolName,a:Args) {
  const menu=tool==="get_menu";
  const selected=menu?[getRestaurant(ctx,a.restaurant_id!)]:ctx.restaurants.filter(r=>
    (!a.cuisine||r.cuisine.toLowerCase()===a.cuisine.toLowerCase()) &&
    (!a.restaurant_query||r.name.toLowerCase()===a.restaurant_query.toLowerCase()) &&
    (!a.savory||r.cuisine.toLowerCase()!=="desserts"));
  if(selected.length) requireOpen(selected,ctx.now);
  const open=selected.filter(r=>schedule(r.open_hours,r.is_open,ctx.now).open);
  const dishes=open.length?await ctx.tx<Dish[]>`SELECT * FROM dishes WHERE restaurant_id = ANY(${open.map(r=>r.id)}::text[]) ORDER BY id`:[];
  const restaurants=[];
  for(const r of open) {
    const all=dishes.filter(d=>d.restaurant_id===r.id);
    const matching=all.filter(d=>acceptable(ctx,d,r,a) && (a.min_rating===undefined||(menu?d.rating:r.rating)>=a.min_rating));
    if(menu) return {restaurant_id:r.id,dishes:matching.map(d=>({...d,dish_id:d.id,eta_min:eta(ctx,r,d.prep_minutes)})),hidden_count:all.length-matching.length};
    if(matching.length) {
      const [suggestion]=a.include_dish?matching.toSorted((left,right)=>
        (a.prefer_spicy?right.spice_level-left.spice_level:0)||right.rating-left.rating||
        left.prep_minutes-right.prep_minutes||left.price_paise-right.price_paise):[];
      restaurants.push({restaurant_id:r.id,name:r.name,cuisine:r.cuisine,rating:r.rating,
        eta_min:Math.min(...matching.map(d=>eta(ctx,r,d.prep_minutes))),min_price_paise:Math.min(...matching.map(d=>d.price_paise)),
        matching_dishes:matching.length,
        suggested_dish:suggestion?{...suggestion,dish_id:suggestion.id,eta_min:eta(ctx,r,suggestion.prep_minutes)}:undefined});
    }
  }
  return {restaurants:restaurants.sort((left,right)=>(a.prefer_spicy?
    (right.suggested_dish?.spice_level??0)-(left.suggested_dish?.spice_level??0):0)||
    right.rating-left.rating||left.eta_min-right.eta_min||left.restaurant_id.localeCompare(right.restaurant_id)).slice(0,10)};
}
async function snapshot(ctx:Context,strict:boolean) {
  const {cart,tx}=ctx;
  const rows=await tx<(Dish&{quantity:number})[]>`SELECT d.*,i.quantity FROM cart_items i JOIN dishes d ON d.id=i.dish_id WHERE i.cart_id=${cart.id} ORDER BY d.id FOR SHARE OF d`;
  const total=rows.reduce((v,d)=>v+d.price_paise*d.quantity,0);
  let minutes=0;
  const warnings:string[]=[];
  if(rows.length) {
    try {
      const r=getRestaurant(ctx,cart.restaurant_id);
      minutes=eta(ctx,r,Math.max(...rows.map(d=>d.prep_minutes)));
      requireOpen([r],ctx.now);
      for(const d of rows) {
        if(d.restaurant_id!==cart.restaurant_id) fail("CART_CONFLICT","Cart items must come from one restaurant.");
        checkSafety(ctx,d);
      }
      if(ctx.budget!==null && total>ctx.budget) fail("BUDGET_EXCEEDED","Cart exceeds the active budget.","Remove items or explicitly set a different budget.");
      if(cart.max_eta_min!==null && minutes>cart.max_eta_min) fail("ETA_EXCEEDED","Cart exceeds the requested ETA.");
    } catch(e) { if(strict||!(e instanceof CommerceError)) throw e; warnings.push(e.code); }
  } else if(strict) fail("EMPTY_CART","Add a dish before previewing an order.");
  return {cart_id:cart.id,version:cart.version,restaurant_id:cart.restaurant_id,items:rows.map(d=>({dish_id:d.id,name:d.name,quantity:d.quantity,price_paise:d.price_paise})),
    total_paise:total,eta_min:minutes,requested_diet:cart.requested_diet,max_eta_min:cart.max_eta_min,exclude_allergens:ctx.excluded,warnings};
}
async function edit(ctx:Context,a:Args) {
  const {tx,cart}=ctx;
  const [d]=await tx<Dish[]>`SELECT * FROM dishes WHERE id=${a.dish_id!} FOR SHARE`;
  if(!d) fail("NOT_FOUND","Dish unavailable.");
  const n=a.quantity!;
  if(a.swap_dish_id){
    if(!n||a.swap_dish_id===d.id||a.replace_cart||cart.restaurant_id!==d.restaurant_id)
      fail("INVALID_INPUT","Choose a different dish from this cart's restaurant to swap.");
    const removed=await tx`DELETE FROM cart_items WHERE cart_id=${cart.id} AND dish_id=${a.swap_dish_id}`;
    if(!removed.count)fail("NOT_FOUND","The dish to swap is no longer in the cart.");
  }
  if(n===0) {
    const result=await tx`DELETE FROM cart_items WHERE cart_id=${cart.id} AND dish_id=${d.id}`;
    if(!result.count) return snapshot(ctx,false);
  } else {
    const r=getRestaurant(ctx,d.restaurant_id);
    requireOpen([r],ctx.now); checkSafety(ctx,d);
    if(cart.restaurant_id && cart.restaurant_id!==r.id) {
      if(!a.replace_cart) fail("CART_CONFLICT","Your cart belongs to another restaurant.","Confirm cart replacement first.");
      await tx`DELETE FROM cart_items WHERE cart_id=${cart.id}`;
    }
    await tx`INSERT INTO cart_items (cart_id,dish_id,quantity) VALUES (${cart.id},${d.id},${n}) ON CONFLICT(cart_id,dish_id) DO UPDATE SET quantity=excluded.quantity`;
  }
  const changed=await tx<Cart[]>`UPDATE carts SET version=version+1,restaurant_id=(SELECT d.restaurant_id FROM cart_items i JOIN dishes d ON d.id=i.dish_id WHERE i.cart_id=${cart.id} LIMIT 1) WHERE id=${cart.id} RETURNING *`;
  ctx.cart=changed[0];
  return snapshot(ctx,n>0);
}
function orderView(row:Order,now:Date) {
  const timeline=[["PLACED",row.placed_at],["ACCEPTED",row.accepted_at],["PREPARING",row.preparing_at],
    ["OUT_FOR_DELIVERY",row.out_for_delivery_at],["DELIVERED",row.delivered_at]] as const;
  const events=timeline.filter(([,date])=>!row.cancelled_at||+new Date(date)<=+new Date(row.cancelled_at)).map(([status,at])=>({status:String(status),at:new Date(at).toISOString()}));
  if(row.cancelled_at) events.push({status:"CANCELLED",at:new Date(row.cancelled_at).toISOString()});
  return {order_id:row.id,status:events.filter(e=>Date.parse(e.at)<=now.valueOf()).at(-1)?.status??"PLACED",timeline:events,
    eta_min:row.cancelled_at?0:Math.max(0,Math.ceil((new Date(row.delivered_at).valueOf()-now.valueOf())/60000))};
}
async function perform(ctx:Context,tool:ToolName,a:Args) {
  const {tx,cart,userId,now}=ctx;
  if(tool==="search_restaurants"||tool==="get_menu") return browse(ctx,tool,a);
  if(tool==="view_cart") return {...await snapshot(ctx,false),
    city:ctx.profile.city,diet:ctx.profile.diet,restaurant_name:ctx.restaurants.find(r=>r.id===cart.restaurant_id)?.name};
  if(tool==="add_to_cart") return edit(ctx,a);
  if(tool==="track_order"||tool==="cancel_order") {
    const [row]=await tx<Order[]>`SELECT * FROM orders WHERE id=${a.order_id!} AND user_id=${userId} FOR UPDATE`;
    if(!row) fail("NOT_FOUND","Order not found.");
    if(tool==="cancel_order" && !row.cancelled_at) {
      if(!["PLACED","ACCEPTED"].includes(orderView(row,now).status)) fail("NOT_CANCELLABLE","Order preparation has started.");
      await tx`UPDATE orders SET cancelled_at=${now.toISOString()} WHERE id=${row.id} AND user_id=${userId}`; row.cancelled_at=now;
    }
    return orderView(row,now);
  }
  if(tool==="preview_order") {
    const snap=await snapshot(ctx,true);
    const expires=new Date(+now+600000);
    const [c]=await tx`INSERT INTO confirmations(user_id,cart_id,cart_version,snapshot,total_paise,expires_at)
      VALUES(${userId},${cart.id},${cart.version},${JSON.stringify(snap)}::jsonb,${snap.total_paise},${expires.toISOString()}) RETURNING id`;
    return {confirmation_id:c.id,snapshot:snap,expires_at:expires.toISOString(),flags:snap.total_paise>200000?["HIGH_VALUE"]:[]};
  }
  const [c]=await tx`SELECT * FROM confirmations WHERE id=${a.confirmation_id!} AND user_id=${userId} AND cart_id=${cart.id} FOR UPDATE`;
  if(!c||c.consumed_at||c.cart_version!==cart.version) fail("CONFIRMATION_INVALID","Confirmation does not match the current cart.");
  if(+new Date(c.expires_at)<=+now) fail("CONFIRMATION_EXPIRED","The preview expired.","Preview your cart again.");
  const snap=await snapshot(ctx,true);
  if(snap.total_paise!==c.total_paise || snap.eta_min!==c.snapshot.eta_min || snap.items.length!==c.snapshot.items.length ||
    snap.items.some((d,i)=>Object.entries(d).some(([k,v])=>c.snapshot.items[i][k]!==v)))
    fail("CONFIRMATION_INVALID","Cart details have changed.","Preview your cart again.");
  if(snap.total_paise>200000 && (!a.confirm_high_value||!c.high_value_ack_at)) {
    await tx`UPDATE confirmations SET high_value_ack_at=COALESCE(high_value_ack_at,${now.toISOString()}) WHERE id=${c.id}`;
    return new CommerceError("HIGH_VALUE_RECONFIRM","The total exceeds ₹2,000.","Ask for a second confirmation before calling again.");
  }
  const speed=Number(process.env.SIM_SPEED??1);
  if(!Number.isFinite(speed)||speed<=0) throw new Error("Invalid SIM_SPEED");
  const duration=snap.eta_min*60000/speed;
  const time=(fraction:number)=>new Date(+now+Math.max(1,Math.round(duration*fraction)));
  const [order]=await tx<Order[]>`INSERT INTO orders(user_id,confirmation_id,snapshot,total_paise,placed_at,accepted_at,preparing_at,out_for_delivery_at,delivered_at)
    VALUES (${userId},${c.id},${JSON.stringify(snap)}::jsonb,${snap.total_paise},${now.toISOString()},${time(.08).toISOString()},${time(.2).toISOString()},${time(.7).toISOString()},${time(1).toISOString()}) RETURNING *`;
  await tx`INSERT INTO order_items(order_id,dish_id,quantity,price_paise) SELECT ${order.id},i.dish_id,i.quantity,d.price_paise FROM cart_items i JOIN dishes d ON d.id=i.dish_id WHERE cart_id=${cart.id}`;
  await tx`UPDATE confirmations SET consumed_at=${now.toISOString()} WHERE id=${c.id}`;
  await tx`DELETE FROM cart_items WHERE cart_id=${cart.id}`;
  await tx`UPDATE carts SET restaurant_id=NULL,exclude_allergens='{}',request_budget_paise=NULL,max_eta_min=NULL,requested_diet=NULL,version=version+1 WHERE id=${cart.id}`;
  return orderView(order,now);
}

export async function invoke(userId:string,toolName:ToolName,input:unknown,options:{now?:Date}={}) {
  if(!Object.hasOwn(inputSchemas,toolName)) fail("NOT_FOUND","Unknown commerce tool.");
  const parsed=inputSchemas[toolName].safeParse(input);
  if(!parsed.success) fail("INVALID_INPUT","Invalid tool arguments.","Check the tool's input schema.");
  const raw=parsed.data as Args;
  const args={...raw,...raw.filters};
  const additions=normalizeAllergens([...(raw.exclude_allergens??[]),...(raw.filters?.exclude_allergens??[])]);
  const result=await sql.begin(async(tx)=>{
    const [profile]=await tx<Profile[]>`SELECT * FROM profiles WHERE user_id=${userId} FOR SHARE`;
    if(!profile) fail("NOT_FOUND","Complete your profile before ordering.");
    await tx`INSERT INTO carts(user_id) VALUES(${userId}) ON CONFLICT(user_id) DO NOTHING`;
    const [cart]=await tx<Cart[]>`SELECT * FROM carts WHERE user_id=${userId} FOR UPDATE`;
    const now=options.now??new Date();
    const idle=+now-new Date(cart.last_activity_at).valueOf()>=7200000;
    const prev=idle?[]:cart.exclude_allergens;
    const restrictions=normalizeAllergens([...prev,...additions]);
    const requestBudget=args.budget===undefined?(idle?null:cart.request_budget_paise):Math.round(args.budget*100);
    const requestedDiet=tighterDiet(tighterDiet(idle?null:cart.requested_diet,raw.requested_diet??null),raw.filters?.requested_diet??null);
    const etaBounds=[idle?null:cart.max_eta_min,raw.max_eta_min,raw.filters?.max_eta_min].filter((value): value is number=>value!=null);
    const etaLimit=etaBounds.length?Math.min(...etaBounds):null;
    const changed=idle||JSON.stringify(restrictions)!==JSON.stringify(cart.exclude_allergens)||
      requestBudget!==cart.request_budget_paise || etaLimit!==cart.max_eta_min || requestedDiet!==cart.requested_diet;
    const [current]=await tx<Cart[]>`UPDATE carts SET last_activity_at=${now.toISOString()},exclude_allergens=ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(restrictions)}::jsonb)),
      request_budget_paise=${requestBudget},max_eta_min=${etaLimit},requested_diet=${requestedDiet},version=version+${changed?1:0} WHERE id=${cart.id} RETURNING *`;
    const restaurants=await tx<Restaurant[]>`SELECT * FROM restaurants WHERE city=${profile.city} FOR SHARE`;
    const centroid=(key:"lat"|"lng")=>restaurants.reduce((sum,r)=>sum+r[key],0)/restaurants.length;
    const coords=profile.lat!==null&&profile.lng!==null;
    const ctx={tx,userId,now,cart:current,profile,restaurants,excluded:normalizeAllergens([...profile.allergens,...restrictions]),
      budget:requestBudget??profile.default_budget_paise,lat:coords?profile.lat!:centroid("lat"),lng:coords?profile.lng!:centroid("lng")};
    // Keep newly stated restrictions even when the requested operation fails.
    // The savepoint rolls back a rejected edit without rolling back that tightening.
    try {
      return await tx.savepoint(async nested=>{
        const value=await perform({...ctx,tx:nested},toolName,args);
        return value instanceof CommerceError?value:outputSchemas[toolName].parse(value);
      });
    } catch(error) {
      if(error instanceof CommerceError) return error;
      throw error;
    }
  });
  if(result instanceof CommerceError) throw result;
  return result;
}
