BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS admins_email_lower_uq ON admins (LOWER(email));

CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT,
    images JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_url TEXT,
    specifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS products_category_active_idx ON products (category_id, is_active);

CREATE TABLE IF NOT EXISTS product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id),
    variant_key TEXT NOT NULL,
    label TEXT NOT NULL,
    colour TEXT,
    storage TEXT,
    price NUMERIC(12,2),
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, variant_key),
    CHECK (price IS NULL OR price >= 0)
);
CREATE INDEX IF NOT EXISTS product_variants_product_active_idx ON product_variants (product_id, is_active);

CREATE TABLE IF NOT EXISTS inventory (
    variant_id INTEGER PRIMARY KEY REFERENCES product_variants(id),
    quantity INTEGER,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (quantity IS NULL OR quantity >= 0)
);

CREATE TABLE IF NOT EXISTS user_addresses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    recipient_name TEXT NOT NULL,
    phone TEXT,
    street_address TEXT NOT NULL,
    city TEXT NOT NULL,
    region TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS user_addresses_owner_idx ON user_addresses (user_id, id);

CREATE TABLE IF NOT EXISTS carts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
    id SERIAL PRIMARY KEY,
    cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    variant_id INTEGER NOT NULL REFERENCES product_variants(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (cart_id, variant_id)
);
CREATE INDEX IF NOT EXISTS cart_items_cart_idx ON cart_items (cart_id);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    address_id INTEGER REFERENCES user_addresses(id),
    shipping_address JSONB NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    subtotal_amount NUMERIC(12,2) NOT NULL CHECK (subtotal_amount >= 0),
    delivery_fee NUMERIC(12,2) NOT NULL CHECK (delivery_fee >= 0),
    total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    status TEXT NOT NULL DEFAULT 'pending_payment',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    variant_id INTEGER NOT NULL REFERENCES product_variants(id),
    product_name TEXT NOT NULL,
    variant_label TEXT NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id),
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'pending',
    provider TEXT,
    provider_reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON payments (order_id);

CREATE TABLE IF NOT EXISTS shipments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
    carrier TEXT,
    tracking_number TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id SERIAL PRIMARY KEY,
    variant_id INTEGER NOT NULL REFERENCES product_variants(id),
    order_id INTEGER REFERENCES orders(id),
    quantity_delta INTEGER NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS stock_movements_variant_created_idx ON stock_movements (variant_id, created_at DESC);

INSERT INTO categories (name, slug) VALUES
    ('iPhone', 'iphone'),
    ('Mac', 'mac'),
    ('iPad', 'ipad'),
    ('Apple Watch', 'apple-watch'),
    ('AirPods', 'airpods'),
    ('Apple TV', 'apple-tv'),
    ('Apple Vision', 'apple-vision'),
    ('AirTag', 'airtag'),
    ('HomePod', 'homepod'),
    ('Displays', 'displays'),
    ('Accessories', 'accessories')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products
    (category_id, slug, name, description, image_url, images, source_url, specifications)
SELECT category.id, product.slug, product.name, product.description, product.image_url,
       product.images::jsonb, product.source_url, product.specifications::jsonb
FROM (VALUES
    ('iphone', 'iphone-18-pro', 'iPhone 18 Pro', 'Pro iPhone with a multi-camera system and A20 Pro chip.', 'https://www.apple.com/v/iphone/home/cl/images/overview/priority-router/hero_iphone_18_pro__faygyzbu2yq2_large.jpg', '["https://www.apple.com/v/iphone/home/cl/images/overview/priority-router/hero_iphone_18_pro__faygyzbu2yq2_large.jpg","https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_18_pro__feg8kpsix2ie_large.jpg"]', 'https://www.apple.com/iphone-18-pro/', '[{"title":"Camera","value":"48MP Pro Fusion camera system"},{"title":"Chip","value":"A20 Pro"}]'),
    ('iphone', 'iphone-air', 'iPhone Air', 'Lightweight iPhone design with pro performance.', 'https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_air__behibcx1cfde_large.jpg', '["https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_air__behibcx1cfde_large.jpg"]', 'https://www.apple.com/iphone-air/', '[{"title":"Design","value":"Thin and lightweight construction"}]'),
    ('iphone', 'iphone-17', 'iPhone 17', 'Everyday iPhone model in the current lineup.', 'https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_17__cuyljf3ic8k2_large.jpg', '["https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_17__cuyljf3ic8k2_large.jpg"]', 'https://www.apple.com/iphone-17/', '[]'),
    ('iphone', 'iphone-17e', 'iPhone 17e', 'iPhone model with a single rear camera.', 'https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_17e__fes2iqci8aaa_large.jpg', '["https://www.apple.com/v/iphone/home/cl/images/overview/select/iphone_17e__fes2iqci8aaa_large.jpg"]', 'https://www.apple.com/iphone-17e/', '[]'),
    ('mac', 'macbook-air-13-m5', 'MacBook Air 13-inch (M5)', 'Portable 13-inch Mac notebook with Apple M5.', 'https://www.apple.com/v/macbook-air/z/images/overview/hero/hero_static__c9sislzzicq6_large.png', '["https://www.apple.com/v/macbook-air/z/images/overview/hero/hero_static__c9sislzzicq6_large.png","https://www.apple.com/v/macbook-air/z/images/overview/design/color/design_top_skyblue__eepkvlvjzcia_large.jpg"]', 'https://www.apple.com/macbook-air/', '[{"title":"Chip","value":"M5"},{"title":"Battery","value":"Up to 18 hours, as stated by Apple"}]'),
    ('ipad', 'ipad-pro-m5', 'iPad Pro (M5)', 'iPad Pro with M5 and an Ultra Retina XDR display.', 'https://www.apple.com/v/ipad-pro/aw/images/overview/hero/hero_endframe__du5kcy4qnxkm_large.jpg', '["https://www.apple.com/v/ipad-pro/aw/images/overview/hero/hero_endframe__du5kcy4qnxkm_large.jpg","https://www.apple.com/v/ipad-pro/aw/images/overview/chip/chip_hero_endframe__becrgbad20j6_large.jpg"]', 'https://www.apple.com/ipad-pro/', '[{"title":"Chip","value":"M5"},{"title":"Display","value":"Ultra Retina XDR"}]'),
    ('ipad', 'ipad-air-m4', 'iPad Air (M4)', 'Thin and light iPad powered by M4.', 'https://www.apple.com/v/ipad-air/ah/images/overview/hero/hero_endframe__6gl84bccyaqi_large.png', '["https://www.apple.com/v/ipad-air/ah/images/overview/hero/hero_endframe__6gl84bccyaqi_large.png","https://www.apple.com/v/ipad-air/ah/images/overview/highlights/sizes__gbjdxwtfmp6q_large.png"]', 'https://www.apple.com/ipad-air/', '[{"title":"Chip","value":"M4"},{"title":"Sizes","value":"11-inch and 13-inch"}]'),
    ('apple-watch', 'apple-watch-series-12', 'Apple Watch Series 12', 'Apple Watch with health, fitness and safety features.', 'https://www.apple.com/v/apple-watch-series-12/b/images/overview/media-hero/hero_static__ez4ez8lfb9oy_xlarge.avif', '["https://www.apple.com/v/apple-watch-series-12/b/images/overview/media-hero/hero_static__ez4ez8lfb9oy_xlarge.avif","https://www.apple.com/v/apple-watch-series-12/b/images/overview/highlights/highlights_sensing__b8jsk0rhldrm_large.avif"]', 'https://www.apple.com/apple-watch-series-12/', '[{"title":"Health","value":"Health Sensing System"},{"title":"Chip","value":"S11"}]'),
    ('airpods', 'airpods-pro-3', 'AirPods Pro 3', 'In-ear wireless headphones with Active Noise Cancellation.', 'https://www.apple.com/v/airpods/ag/images/overview/hero_endframe__calpooy4ucr6_large.jpg', '["https://www.apple.com/v/airpods/ag/images/overview/hero_endframe__calpooy4ucr6_large.jpg","https://www.apple.com/v/airpods/ag/images/overview/hero_startframe__f6btrn4bhpyu_large.jpg"]', 'https://www.apple.com/airpods-pro/', '[{"title":"Audio","value":"Active Noise Cancellation"},{"title":"Fitness","value":"Heart rate sensing during workouts"}]'),
    ('apple-tv', 'apple-tv-4k', 'Apple TV 4K', 'Apple TV streaming device with 4K video and Siri Remote.', 'https://www.apple.com/v/apple-tv-4k/ap/images/overview/welcome/hero__fwxqo8gh62ye_large.jpg', '["https://www.apple.com/v/apple-tv-4k/ap/images/overview/welcome/hero__fwxqo8gh62ye_large.jpg"]', 'https://www.apple.com/apple-tv-4k/', '[{"title":"Video","value":"4K with Dolby Vision and HDR10+"},{"title":"Audio","value":"Dolby Atmos"}]'),
    ('apple-vision', 'apple-vision-pro', 'Apple Vision Pro', 'Spatial computer with M5 and a Dual Knit Band.', 'https://www.apple.com/v/apple-vision-pro/l/images/overview/hero/hero__cvgr5aj1ttsi_large.jpg', '["https://www.apple.com/v/apple-vision-pro/l/images/overview/hero/hero__cvgr5aj1ttsi_large.jpg","https://www.apple.com/v/apple-vision-pro/l/images/overview/design/drawer/dual_knit_band__cuhpalc1t9ea_large.jpg"]', 'https://www.apple.com/apple-vision-pro/', '[{"title":"Chip","value":"M5"},{"title":"Band","value":"Dual Knit Band"}]'),
    ('airtag', 'airtag', 'AirTag', 'Compact item tracker that works with the Find My app.', 'https://www.apple.com/v/iphone/home/cl/images/overview/essentials/airtag__diuuc9009hci_large.jpg', '["https://www.apple.com/v/iphone/home/cl/images/overview/essentials/airtag__diuuc9009hci_large.jpg"]', 'https://www.apple.com/airtag/', '[{"title":"Battery","value":"Replaceable CR2032 coin cell"}]'),
    ('homepod', 'homepod-mini-2', 'HomePod mini 2', 'Compact smart speaker with 360-degree audio.', 'https://www.apple.com/v/homepod-mini/o/images/overview/media-hero/hero_endframe__duismdpxrcq6_large.jpg', '["https://www.apple.com/v/homepod-mini/o/images/overview/media-hero/hero_endframe__duismdpxrcq6_large.jpg","https://www.apple.com/v/homepod-mini/o/images/overview/highlights/hero__jhtn7mk3j52e_large.jpg"]', 'https://www.apple.com/homepod-mini/', '[{"title":"Audio","value":"360-degree audio"}]'),
    ('displays', 'studio-display', 'Studio Display', '27-inch 5K Retina display designed for Mac.', 'https://www.apple.com/v/studio-display/f/images/overview/hero/static__bntadi3c3hde_large.jpg', '["https://www.apple.com/v/studio-display/f/images/overview/hero/static__bntadi3c3hde_large.jpg","https://www.apple.com/v/studio-display/f/images/overview/hero/hardware__c3gyf06xrno2_large.jpg"]', 'https://www.apple.com/studio-display/', '[{"title":"Display","value":"27-inch 5K Retina"},{"title":"Camera","value":"12MP Center Stage"}]'),
    ('accessories', 'apple-pencil-pro', 'Apple Pencil Pro', 'Creative tool designed for compatible iPad models.', 'https://www.apple.com/v/ipad-pro/aw/images/overview/highlights/pencil__ef30gehj01yu_large.jpg', '["https://www.apple.com/v/ipad-pro/aw/images/overview/highlights/pencil__ef30gehj01yu_large.jpg"]', 'https://www.apple.com/apple-pencil/', '[{"title":"Compatibility","value":"Confirm model compatibility on Apple's product page"}]')
) AS product(category_slug, slug, name, description, image_url, images, source_url, specifications)
JOIN categories ON categories.slug = product.category_slug
ON CONFLICT (slug) DO NOTHING;

INSERT INTO product_variants (product_id, variant_key, label, colour)
SELECT p.id, variant.variant_key, variant.label, variant.colour
FROM (VALUES
    ('iphone-18-pro', 'burgundy', 'Burgundy', 'Burgundy'),
    ('iphone-18-pro', 'glacier', 'Glacier', 'Glacier'),
    ('iphone-18-pro', 'silver', 'Silver', 'Silver'),
    ('iphone-18-pro', 'black', 'Black', 'Black'),
    ('iphone-air', 'sky-blue', 'Sky Blue', 'Sky Blue'),
    ('iphone-air', 'light-gold', 'Light Gold', 'Light Gold'),
    ('iphone-air', 'cloud-white', 'Cloud White', 'Cloud White'),
    ('iphone-air', 'space-black', 'Space Black', 'Space Black'),
    ('iphone-17', 'lavender', 'Lavender', 'Lavender'),
    ('iphone-17', 'sage', 'Sage', 'Sage'),
    ('iphone-17', 'mist-blue', 'Mist Blue', 'Mist Blue'),
    ('iphone-17', 'white', 'White', 'White'),
    ('iphone-17', 'black', 'Black', 'Black'),
    ('iphone-17e', 'soft-pink', 'Soft Pink', 'Soft Pink'),
    ('iphone-17e', 'white', 'White', 'White'),
    ('iphone-17e', 'black', 'Black', 'Black'),
    ('macbook-air-13-m5', 'sky-blue', 'Sky Blue', 'Sky Blue'),
    ('macbook-air-13-m5', 'silver', 'Silver', 'Silver'),
    ('macbook-air-13-m5', 'starlight', 'Starlight', 'Starlight'),
    ('macbook-air-13-m5', 'midnight', 'Midnight', 'Midnight'),
    ('ipad-pro-m5', 'space-black', 'Space Black', 'Space Black'),
    ('ipad-pro-m5', 'silver', 'Silver', 'Silver'),
    ('ipad-air-m4', 'space-gray', 'Space Gray', 'Space Gray'),
    ('ipad-air-m4', 'blue', 'Blue', 'Blue'),
    ('ipad-air-m4', 'purple', 'Purple', 'Purple'),
    ('ipad-air-m4', 'starlight', 'Starlight', 'Starlight'),
    ('apple-watch-series-12', 'default', 'Standard configuration', NULL),
    ('airpods-pro-3', 'default', 'Standard configuration', NULL),
    ('apple-tv-4k', 'default', 'Standard configuration', NULL),
    ('apple-vision-pro', 'default', 'Standard configuration', NULL),
    ('airtag', 'default', 'Single AirTag', NULL),
    ('homepod-mini-2', 'default', 'Standard configuration', NULL),
    ('studio-display', 'default', 'Standard configuration', NULL),
    ('apple-pencil-pro', 'default', 'Standard configuration', NULL)
) AS variant(product_slug, variant_key, label, colour)
JOIN products p ON p.slug = variant.product_slug
ON CONFLICT (product_id, variant_key) DO NOTHING;

INSERT INTO inventory (variant_id, quantity)
SELECT id, NULL FROM product_variants
ON CONFLICT (variant_id) DO NOTHING;

COMMIT;
