const numbers:Record<string,number> = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const count = String.raw`(?:[1-9]\d{0,2}|one|two|three|four|five|six|seven|eight|nine|ten)`;
const amount = (value?:string) => value ? numbers[value] ?? Number(value) : 1;
const budgetClause = /\b(?:my )?budget(?: is| of)?\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d{1,2})?\s*(?:rupees?)?/giu;
const exclusions = /\b(?:i am |i'm )?(?:allergic to|without|no)\s+(?:tree nuts?|groundnuts?|peanuts?|dairy|gluten|milk|eggs?|soy|soya|shellfish|wheat)\b|\b(?:tree nuts?|groundnuts?|peanuts?|dairy|gluten|milk|eggs?|soy|soya|shellfish|wheat)[ -]free\b/giu;

export type SearchRequest = {
  kind:"search"; portions:number; dish?:string; restaurant?:string; cuisine?:string; spicy?:boolean; mild?:boolean; savory?:boolean; suggest?:boolean;
};
type Request = SearchRequest | {kind:"remove"} | {kind:"quantity";quantity:number} |
  {kind:"add";dishId:string;quantity:number} | {kind:"menu";restaurantId:string};

export function simpleRequest(message:string):Request|undefined {
  const trimmed=message.trim();
  const command=trimmed
    .replace(budgetClause," ")
    .replace(/\bkeep my usual budget\b/giu," ")
    .replace(exclusions," ")
    .replace(/^[\s.,;]+|[\s.,;!?]+$/g,"")
    .replace(/\s+/g," ").trim();
  const lower=command.toLowerCase();
  if(/^remove (?:it|that)(?: please)?$/.test(lower))return {kind:"remove"};
  const edit=new RegExp(`^(?:yes[, ]+but )?make (?:it|that) (${count})(?: please)?$`).exec(lower);
  if(edit)return {kind:"quantity",quantity:amount(edit[1])};
  const add=new RegExp(`^add (?:([\\w-]+) )?(d\\d{4})(?: to (?:my|the) cart)?(?: and preview(?: it)?)?(?: please)?$`,"i").exec(command);
  if(add&&(!add[1]||new RegExp(`^${count}$`,"i").test(add[1])))return {kind:"add",dishId:add[2].toUpperCase(),quantity:amount(add[1]?.toLowerCase())};
  const menu=/^(?:show me |show |what is on )?(?:the )?menu (?:at|for) (r\d{3})(?:[.!] ?do not order)?$/i.exec(command);
  if(menu)return {kind:"menu",restaurantId:menu[1].toUpperCase()};
  const restaurant=/^(?:order|get (?:something|food)) from ([a-z\d][a-z\d &'-]{1,100})(?:, whatever (?:they|you) recommend)?$/i.exec(command);
  if(restaurant)return {kind:"search",portions:1,restaurant:restaurant[1]};

  const suggest=/^(?:suggest|recommend|show me|what)\b/.test(lower);
  const food=lower
    .replace(/\b(?:under|within|in|up to|at most)\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d{1,2})?\s*(?:minutes?|mins?|hours?|hrs?|rupees?)?/gu," ")
    .replace(/\b(?:that arrives|can arrive|i am|i'm|please)\b/gu," ")
    .replace(/^[\s,.;]+|[\s,.;]+$/g,"")
    .replace(/[,;]+/g," ")
    .replace(/\s+/g," ").trim()
    .replace(/^(?:find me|find|get me|order|i want|suggest|recommend|show me) /,"")
    .replace(/^(?:a|an) /,"");
  if(/^what (?:jain|vegetarian|veg) dishes(?: are available)?$/.test(food))return {kind:"search",portions:1,savory:true,suggest:true};
  if(/^(?:a )?desserts?$/.test(food))return {kind:"search",cuisine:"Desserts",portions:1,suggest};
  if(/^chinese(?: food| meal| dinner| lunch)?$/.test(food))return {kind:"search",cuisine:"Chinese",portions:1,suggest};
  const generic=/^(?:light )?(?:spicy )?(?:vegetarian |veg |jain )?(?:breakfast|lunch|dinner|meal|food|something spicy)(?: vegetarian| veg| jain)?$/.test(food);
  if(generic)return {kind:"search",portions:1,spicy:/\bspicy\b/.test(food),savory:true,suggest};

  const mild=food.startsWith("mild ");
  const name=food.replace(/^mild /,"").replace(/ for (?:breakfast|lunch|dinner)$/,"");
  const named=new RegExp(`^(?:(${count}) )?((?:[a-z][a-z-]* ){0,4}(?:biryanis?|dosas?|idlis?|upmas?|curr(?:y|ies)|bhaji|puris?|fried rice|noodles|thalis?))(?: for (${count})| for the office)?$`).exec(name);
  if(!named||named[1]&&named[3])return;
  const dish=named[2].replace(/curries$/,"curry").replace(/(biryani|dosa|idli|upma|puri|thali)s$/,"$1");
  if(/\b(?:no|not|or|and|other|avoid|without|against|less|more|different)\b/.test(dish))return;
  return {kind:"search",dish,portions:amount(named[1]??named[3]),mild,suggest};
}
