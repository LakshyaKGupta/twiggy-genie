ALTER TABLE carts ADD COLUMN requested_diet text
  CHECK (requested_diet IN ('eggetarian', 'veg', 'jain'));
