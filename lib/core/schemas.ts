import { z } from "zod";

const id = z.string().min(1).max(64);
const money = z.number().nonnegative().max(1_000_000).multipleOf(0.01);
const quantity = z.number().int().min(0).max(999);
const exclusions = z.array(z.string().min(1).max(64)).max(32).optional();
const shared = {
  exclude_allergens: exclusions,
  requested_diet: z.enum(["eggetarian","veg","jain"]).optional(),
};
const constraints = {
  ...shared, budget: money.optional(), max_eta_min: z.number().int().positive().max(1440).optional(),
};
const filters = {
  ...constraints, query: z.string().trim().max(120).optional(), cuisine: z.string().trim().max(80).optional(),
  veg: z.boolean().optional(), max_price: money.optional(), min_rating: z.number().min(0).max(5).optional(),
  spice_level: z.number().int().min(0).max(5).optional(),
};
export const inputSchemas = {
  search_restaurants: z.strictObject({
    ...filters,
    dish_query: z.string().trim().min(1).max(120).optional(),
    restaurant_query: z.string().trim().min(1).max(120).optional(),
    portions: quantity.min(1).optional(),
    prefer_spicy: z.boolean().optional(),
    max_spice_level: z.number().int().min(0).max(5).optional(),
    include_dish: z.boolean().optional(),
    savory: z.boolean().optional(),
  }),
  get_menu: z.strictObject({ ...filters, restaurant_id: id, filters: z.strictObject(filters).optional() }),
  add_to_cart: z.strictObject({ ...constraints, dish_id: id, quantity, swap_dish_id: id.optional(), replace_cart: z.boolean().optional() }),
  view_cart: z.strictObject(constraints),
  preview_order: z.strictObject(constraints),
  place_order: z.strictObject({ ...shared, confirmation_id: z.uuid(), confirm_high_value: z.boolean().optional() }),
  track_order: z.strictObject({ ...shared, order_id: z.uuid() }),
  cancel_order: z.strictObject({ ...shared, order_id: z.uuid() }),
};
export type ToolName = keyof typeof inputSchemas;
export const toolNames = Object.keys(inputSchemas) as ToolName[];
export const dishSchema = z.object({
  dish_id: id, name: z.string(), veg_type: z.enum(["veg","egg","nonveg"]), jain_friendly: z.boolean(),
  allergens: z.array(z.string()), spice_level: z.number(), price_paise: z.number().int(),
  prep_minutes: z.number(), eta_min: z.number(), rating: z.number(),
});
const item = z.object({ dish_id: id, name: z.string(), quantity, price_paise: z.number().int() });
export const cartSchema = z.object({
  cart_id: id, version: z.number(), restaurant_id: id.nullable(), items: z.array(item),
  total_paise: z.number().int(), eta_min: z.number(), requested_diet: z.string().nullable().optional(), max_eta_min: z.number().nullable().optional(), exclude_allergens: z.array(z.string()), warnings: z.array(z.string()),
});
const restaurant = z.object({ restaurant_id: id, name: z.string(), cuisine: z.string(), rating: z.number(),
  eta_min: z.number(), min_price_paise: z.number(), matching_dishes: z.number(), suggested_dish: dishSchema.optional() });
const order = z.object({ order_id: id, status: z.enum(["PLACED","ACCEPTED","PREPARING","OUT_FOR_DELIVERY","DELIVERED","CANCELLED"]),
  timeline: z.array(z.object({status:z.string(),at:z.string()})), eta_min: z.number() });
export const outputSchemas = {
  search_restaurants: z.object({ restaurants: z.array(restaurant) }),
  get_menu: z.object({ restaurant_id: id, dishes: z.array(dishSchema), hidden_count: z.number() }),
  add_to_cart: cartSchema,
  view_cart: cartSchema.extend({city:z.string(),diet:z.string(),restaurant_name:z.string().optional()}),
  preview_order: z.object({ confirmation_id: id, snapshot: cartSchema, expires_at: z.string(), flags: z.array(z.string()) }),
  place_order: order, track_order: order, cancel_order: order,
};
