import {
  boolean, doublePrecision, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid,
} from "drizzle-orm/pg-core";

const instant = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").defaultRandom().primaryKey();

export const users = pgTable("users", {
  id: id(), email: text("email").unique(), passwordHash: text("password_hash"),
  isEval: boolean("is_eval").notNull().default(false), createdAt: instant("created_at").notNull().defaultNow(),
});
const userId = () => uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" });

export const profiles = pgTable("profiles", {
  userId: userId().primaryKey(), diet: text("diet").notNull().default("veg"),
  allergens: text("allergens").array().notNull().default([]), city: text("city").notNull(),
  address: text("address"), lat: doublePrecision("lat"), lng: doublePrecision("lng"),
  defaultBudgetPaise: integer("default_budget_paise"),
});
const tokenColumns = () => ({
  tokenHash: text("token_hash").primaryKey(), userId: userId(), expiresAt: instant("expires_at").notNull(),
});
export const sessions = pgTable("sessions", tokenColumns());
export const apiTokens = pgTable("api_tokens", tokenColumns());
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(), hits: integer("hits").notNull(), expiresAt: instant("expires_at").notNull(),
});
export const restaurants = pgTable("restaurants", {
  id: text("id").primaryKey(), name: text("name").notNull(), city: text("city").notNull(),
  cuisine: text("cuisine").notNull(), lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(), rating: doublePrecision("rating").notNull(),
  openHours: text("open_hours").notNull(), isOpen: boolean("is_open").notNull(),
  priceBand: integer("price_band").notNull(),
});
export const dishes = pgTable("dishes", {
  id: text("id").primaryKey(), restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  name: text("name").notNull(), vegType: text("veg_type").notNull(), jainFriendly: boolean("jain_friendly").notNull(),
  spiceLevel: integer("spice_level").notNull(), allergens: text("allergens").array().notNull(),
  pricePaise: integer("price_paise").notNull(), prepMinutes: integer("prep_minutes").notNull(),
  rating: doublePrecision("rating").notNull(),
});
export const carts = pgTable("carts", {
  id: id(), userId: userId().unique(), restaurantId: text("restaurant_id").references(() => restaurants.id),
  version: integer("version").notNull().default(0), excludeAllergens: text("exclude_allergens").array().notNull().default([]),
  requestBudgetPaise: integer("request_budget_paise"), maxEtaMin: integer("max_eta_min"), requestedDiet: text("requested_diet"),
  lastActivityAt: instant("last_activity_at").notNull().defaultNow(),
});
export const cartItems = pgTable("cart_items", {
  cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  dishId: text("dish_id").notNull().references(() => dishes.id), quantity: integer("quantity").notNull(),
}, t => [primaryKey({ columns: [t.cartId, t.dishId] })]);
export const confirmations = pgTable("confirmations", {
  id: id(), userId: userId(), cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  cartVersion: integer("cart_version").notNull(), snapshot: jsonb("snapshot").notNull(),
  totalPaise: integer("total_paise").notNull(), expiresAt: instant("expires_at").notNull(),
  consumedAt: instant("consumed_at"), highValueAckAt: instant("high_value_ack_at"),
});
export const orders = pgTable("orders", {
  id: id(), userId: userId(), confirmationId: uuid("confirmation_id").unique().notNull().references(() => confirmations.id),
  snapshot: jsonb("snapshot").notNull(), totalPaise: integer("total_paise").notNull(),
  placedAt: instant("placed_at").notNull().defaultNow(), acceptedAt: instant("accepted_at").notNull(),
  preparingAt: instant("preparing_at").notNull(), outForDeliveryAt: instant("out_for_delivery_at").notNull(),
  deliveredAt: instant("delivered_at").notNull(), cancelledAt: instant("cancelled_at"),
});
export const orderItems = pgTable("order_items", {
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  dishId: text("dish_id").notNull().references(() => dishes.id), quantity: integer("quantity").notNull(),
  pricePaise: integer("price_paise").notNull(),
}, t => [primaryKey({ columns: [t.orderId, t.dishId] })]);
export const chatThreads = pgTable("chat_threads", { id: id(), userId: userId() });
export const chatMessages = pgTable("chat_messages", {
  id: id(), threadId: uuid("thread_id").notNull().references(() => chatThreads.id, { onDelete: "cascade" }),
  role: text("role").notNull(), content: jsonb("content").notNull(), createdAt: instant("created_at").notNull().defaultNow(),
});
