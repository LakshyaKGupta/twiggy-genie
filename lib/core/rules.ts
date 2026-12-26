export class CommerceError extends Error {
  constructor(public code: string, message: string, public hint = "Review the cart and try again.") { super(message); }
}
export const allergens = ["peanut","tree_nut","egg","gluten","soy","shellfish","dairy"];
const aliases: Record<string,string> = {
  peanuts:"peanut", groundnut:"peanut", groundnuts:"peanut", treenut:"tree_nut", treenuts:"tree_nut",
  tree_nuts:"tree_nut", eggs:"egg", milk:"dairy", soya:"soy", soybean:"soy", soybeans:"soy",
};
export function normalizeAllergens(words: string[]) {
  return [...new Set(words.map(word => {
    const key=word.toLowerCase().trim().replace(/[ -]+/g,"_");
    const value=Object.hasOwn(aliases,key)?aliases[key]:key;
    if(!allergens.includes(value)) throw new CommerceError("UNKNOWN_ALLERGEN","Unrecognized allergen restriction.","Use a supported allergen or ask for clarification.");
    return value;
  }))].sort();
}
export function safety(dish: {veg_type: string|null; jain_friendly:boolean|null; allergens:string[]|null}, diet:string, excluded:string[]) {
  if (!["veg","egg","nonveg"].includes(dish.veg_type ?? "") || typeof dish.jain_friendly!=="boolean" ||
      !({nonveg:true, veg:dish.veg_type==="veg",jain:dish.veg_type==="veg"&&dish.jain_friendly,eggetarian:dish.veg_type==="egg"||dish.veg_type==="veg"}[diet]))
    throw new CommerceError("DIET_VIOLATION","Dish does not meet the dietary restriction.");
  if (!Array.isArray(dish.allergens) || dish.allergens.some(a=>!allergens.includes(a)||excluded.includes(a)) || (dish.veg_type==="egg" && excluded.includes("egg")))
    throw new CommerceError("ALLERGEN_VIOLATION","Dish conflicts with allergen restrictions or has incomplete tags.");
}
export function schedule(hours:string, enabled:boolean, now:Date) {
  const times = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(hours);
  if (!enabled || !times) return {open:false,next:null};
  const [,h,m,endH,endM]=times.map(Number);
  const start=h*60+m, end=endH*60+endM;
  if(h>23||endH>23||m>59||endM>59||start===end) return {open:false,next:null};
  const shifted=new Date(now.valueOf()+330*60000);
  const minute=shifted.getUTCHours()*60+shifted.getUTCMinutes();
  const open=start<end ? minute>=start&&minute<end : minute>=start||minute<end;
  shifted.setUTCHours(h,m,0,0);
  const next=shifted.valueOf()-330*60000+(minute>=start?86400000:0);
  return {open,next:new Date(next).toISOString()};
}
export function travelMinutes(a:number,b:number,c:number,d:number) {
  const radians=Math.PI/180;
  const hav=Math.sin((c-a)*radians/2)**2+Math.cos(a*radians)*Math.cos(c*radians)*Math.sin((d-b)*radians/2)**2;
  const speed=Number(process.env.TRAVEL_SPEED_KMH??20);
  if(!Number.isFinite(speed)||speed<=0) throw new Error("Invalid travel speed configuration");
  return Math.ceil(2*6371*Math.asin(Math.sqrt(Math.min(1,hav)))*60/speed);
}


export type RequestedDiet = "eggetarian" | "veg" | "jain";

export function tighterDiet(first: RequestedDiet | null, second: RequestedDiet | null): RequestedDiet | null {
  const diets: RequestedDiet[] = ["eggetarian", "veg", "jain"];
  return diets[Math.max(first ? diets.indexOf(first) : -1, second ? diets.indexOf(second) : -1)] ?? null;
}
