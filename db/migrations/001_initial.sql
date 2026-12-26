CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  password_hash text,
  is_eval boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  diet text NOT NULL DEFAULT 'veg' CHECK (diet IN ('veg','nonveg','jain','eggetarian')),
  allergens text[] NOT NULL DEFAULT '{}',
  city text NOT NULL,
  address text,
  lat double precision CHECK (lat BETWEEN -90 AND 90),
  lng double precision CHECK (lng BETWEEN -180 AND 180),
  default_budget_paise integer CHECK (default_budget_paise >= 0),
  CHECK ((lat IS NULL) = (lng IS NULL))
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE api_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX api_tokens_user_idx ON api_tokens(user_id);
CREATE TABLE rate_limits (
  key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE restaurants (
  id text PRIMARY KEY,
  name text NOT NULL, city text NOT NULL, cuisine text NOT NULL,
  lat double precision NOT NULL, lng double precision NOT NULL,
  rating double precision NOT NULL, open_hours text NOT NULL,
  is_open boolean NOT NULL, price_band integer NOT NULL
);
CREATE INDEX restaurants_city_idx ON restaurants(city);
CREATE INDEX restaurants_cuisine_idx ON restaurants(cuisine);
CREATE TABLE dishes (
  id text PRIMARY KEY,
  restaurant_id text NOT NULL REFERENCES restaurants,
  name text NOT NULL,
  veg_type text NOT NULL CHECK (veg_type IN ('veg','egg','nonveg')),
  jain_friendly boolean NOT NULL,
  spice_level integer NOT NULL CHECK (spice_level BETWEEN 0 AND 5),
  allergens text[] NOT NULL,
  price_paise integer NOT NULL CHECK (price_paise >= 0),
  prep_minutes integer NOT NULL CHECK (prep_minutes >= 0),
  rating double precision NOT NULL
);
CREATE INDEX dishes_restaurant_idx ON dishes(restaurant_id);
CREATE TABLE carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
  restaurant_id text REFERENCES restaurants,
  version integer NOT NULL DEFAULT 0,
  exclude_allergens text[] NOT NULL DEFAULT '{}',
  request_budget_paise integer CHECK (request_budget_paise >= 0),
  max_eta_min integer CHECK (max_eta_min >= 0),
  last_activity_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cart_items (
  cart_id uuid REFERENCES carts ON DELETE CASCADE,
  dish_id text REFERENCES dishes,
  quantity integer NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (cart_id, dish_id)
);
CREATE TABLE confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  cart_id uuid NOT NULL REFERENCES carts ON DELETE CASCADE,
  cart_version integer NOT NULL,
  snapshot jsonb NOT NULL, total_paise integer NOT NULL CHECK (total_paise >= 0),
  expires_at timestamptz NOT NULL, consumed_at timestamptz, high_value_ack_at timestamptz
);
CREATE INDEX confirmations_user_idx ON confirmations(user_id);
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  confirmation_id uuid NOT NULL UNIQUE REFERENCES confirmations,
  snapshot jsonb NOT NULL, total_paise integer NOT NULL CHECK (total_paise >= 0),
  placed_at timestamptz NOT NULL DEFAULT now(), accepted_at timestamptz NOT NULL,
  preparing_at timestamptz NOT NULL, out_for_delivery_at timestamptz NOT NULL,
  delivered_at timestamptz NOT NULL, cancelled_at timestamptz
);
CREATE INDEX orders_user_idx ON orders(user_id);
CREATE TABLE order_items (
  order_id uuid REFERENCES orders ON DELETE CASCADE, dish_id text REFERENCES dishes,
  quantity integer NOT NULL CHECK (quantity > 0), price_paise integer NOT NULL CHECK (price_paise >= 0),
  PRIMARY KEY (order_id, dish_id)
);
CREATE TABLE chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE
);
CREATE INDEX chat_threads_user_idx ON chat_threads(user_id);
CREATE TABLE chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), thread_id uuid NOT NULL REFERENCES chat_threads ON DELETE CASCADE,
  role text NOT NULL, content jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX chat_messages_thread_idx ON chat_messages(thread_id, created_at);
