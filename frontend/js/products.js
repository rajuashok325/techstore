
let products = [
    // AIRPODS
    { id: 101, name: "AirPods 5", category: "AirPods", icon: "🎧" },
    { id: 102, name: "AirPods Pro 3", category: "AirPods", icon: "🎧" },
    { id: 103, name: "AirPods Max 2", category: "AirPods", icon: "🎧" },

    // APPLE TV
    { id: 104, name: "Apple TV 4K (4th Generation)", category: "Apple TV", icon: "📺" },

    // APPLE WATCH
    { id: 105, name: "Apple Watch Series 12", category: "Apple Watch", icon: "⌚" },
    { id: 106, name: "Apple Watch Ultra 4", category: "Apple Watch", icon: "⌚" },
    { id: 107, name: "Apple Watch SE 3", category: "Apple Watch", icon: "⌚" },

    // IPAD
    { id: 108, name: "iPad Pro 11-inch (M5)", category: "iPad", icon: "📱" },
    { id: 109, name: "iPad Pro 13-inch (M5)", category: "iPad", icon: "📱" },
    { id: 110, name: "iPad Air 11-inch (M4)", category: "iPad", icon: "📱" },
    { id: 111, name: "iPad Air 13-inch (M4)", category: "iPad", icon: "📱" },
    { id: 112, name: "iPad (A16)", category: "iPad", icon: "📱" },
    { id: 113, name: "iPad mini (A17 Pro)", category: "iPad", icon: "📱" },

    // IPHONE
    { id: 114, name: "iPhone Duo", category: "iPhone", icon: "📱" },
    { id: 115, name: "iPhone 18 Pro", category: "iPhone", icon: "📱" },
    { id: 116, name: "iPhone 18 Pro Max", category: "iPhone", icon: "📱" },
    { id: 117, name: "iPhone Air", category: "iPhone", icon: "📱" },
    { id: 118, name: "iPhone 17", category: "iPhone", icon: "📱" },
    { id: 119, name: "iPhone 17e", category: "iPhone", icon: "📱" },
    { id: 120, name: "iPhone 16", category: "iPhone", icon: "📱" },

    // MAC
    { id: 121, name: "MacBook Neo (A18 Pro)", category: "Mac", icon: "💻" },
    { id: 122, name: "MacBook Air 13-inch (M5)", category: "Mac", icon: "💻" },
    { id: 123, name: "MacBook Air 15-inch (M5)", category: "Mac", icon: "💻" },
    { id: 124, name: "MacBook Pro 14-inch (M6)", category: "Mac", icon: "💻" },
    { id: 125, name: "MacBook Pro 14-inch (M5 Pro)", category: "Mac", icon: "💻" },
    { id: 126, name: "MacBook Pro 14-inch (M5 Max)", category: "Mac", icon: "💻" },
    { id: 127, name: "MacBook Pro 16-inch (M5 Pro)", category: "Mac", icon: "💻" },
    { id: 128, name: "MacBook Pro 16-inch (M5 Max)", category: "Mac", icon: "💻" },
    { id: 129, name: "iMac (M6)", category: "Mac", icon: "🖥️" },
    { id: 130, name: "Mac mini (M6)", category: "Mac", icon: "🖥️" },
    { id: 131, name: "Mac mini (M5 Pro)", category: "Mac", icon: "🖥️" },
    { id: 132, name: "Mac Studio (M5 Max)", category: "Mac", icon: "🖥️" },
    { id: 133, name: "Mac Studio (M5 Ultra)", category: "Mac", icon: "🖥️" },
    { id: 134, name: "Mac Pro (Older Generation)", category: "Mac", icon: "🖥️" },

    // APPLE VISION
    { id: 135, name: "Apple Vision Pro (M5)", category: "Apple Vision", icon: "🥽" },
    { id: 136, name: "Apple Vision Pro (M2)", category: "Apple Vision", icon: "🥽" },

    // AIRTAG
    { id: 137, name: "AirTag", category: "AirTag", icon: "📍" },
    { id: 138, name: "AirTag 4-Pack", category: "AirTag", icon: "📍" },

    // HOMEPOD
    { id: 139, name: "HomePod mini 2", category: "HomePod", icon: "🔊" },
    { id: 140, name: "HomePod (2nd Generation)", category: "HomePod", icon: "🔊" },

    // DISPLAYS
    { id: 141, name: "Studio Display", category: "Displays", icon: "🖥️" },
    { id: 142, name: "Studio Display XDR", category: "Displays", icon: "🖥️" },

    // APPLE HOME
    { id: 143, name: "Apple HomeView", category: "Apple Home", icon: "🏠" },
    { id: 144, name: "Apple HomeView Wall Mounted", category: "Apple Home", icon: "🏠" },

    // ACCESSORIES
    { id: 147, name: "USB-C Power Adapters", category: "Accessories", icon: "🔌" },
    { id: 148, name: "USB-C Cables", category: "Accessories", icon: "🔌" },
    { id: 149, name: "EarPods", category: "Accessories", icon: "🎧" },
    { id: 150, name: "AirPods Accessories", category: "Accessories", icon: "🎧" },
    { id: 151, name: "iPhone Cases", category: "Accessories", icon: "📱" },
    { id: 152, name: "MagSafe Chargers", category: "Accessories", icon: "🔋" },
    { id: 153, name: "MagSafe Wallets", category: "Accessories", icon: "👛" },
    { id: 154, name: "Apple Pencil", category: "Accessories", icon: "✏️" },
    { id: 155, name: "Magic Keyboard for iPad", category: "Accessories", icon: "⌨️" },
    { id: 156, name: "Smart Folio", category: "Accessories", icon: "📱" },
    { id: 157, name: "Magic Mouse", category: "Accessories", icon: "🖱️" },
    { id: 158, name: "Magic Keyboard for Mac", category: "Accessories", icon: "⌨️" },
    { id: 159, name: "Magic Trackpad", category: "Accessories", icon: "🖱️" },
    { id: 160, name: "Apple Watch Bands", category: "Accessories", icon: "⌚" },
    { id: 161, name: "Apple Watch Chargers", category: "Accessories", icon: "🔌" },
    { id: 162, name: "AirTag Key Rings and Holders", category: "Accessories", icon: "📍" },
    { id: 163, name: "HomePod Accessories", category: "Accessories", icon: "🔊" },
    { id: 164, name: "Display Accessories", category: "Accessories", icon: "🖥️" }
];

// PRODUCT IMAGES
const productImages = {
    "iPhone": "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=1200",
    "Mac": "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=1200",
    "iPad": "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=1200",
    "Apple Watch": "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=1200",
    "AirPods": "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=1200",
    "Apple TV": "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=1200",
    "Displays": "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=1200",
    "HomePod": "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=1200",
    "Apple Vision": "https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=1200",
    "AirTag": "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1200",
    "Apple Home": "https://images.unsplash.com/photo-1558008258-3256797b43f3?w=1200",
    "Accessories": "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1200"
};

// HTML ELEMENTS
const productGrid = document.getElementById("productGrid");
const productSearch = document.getElementById("productSearch");
const categoryFilter = document.getElementById("categoryFilter");
const productCount = document.getElementById("productCount");

// OPEN PRODUCT DETAILS
function openProduct(product) {
    localStorage.setItem(
        "techstore_selected_product",
        JSON.stringify(product)
    );

    window.location.href = `product.html?id=${product.id}`;
}

// DISPLAY PRODUCTS
function displayProducts(items) {
    productGrid.innerHTML = "";

    productCount.textContent = `${items.length} products`;

    if (items.length === 0) {
        productGrid.innerHTML =
            '<p class="no-products">No products found.</p>';
        return;
    }

    items.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";

        // IMAGE
        const image = document.createElement("div");
        image.className = "product-image";

        const img = document.createElement("img");

        img.src = product.image_url || productImages[product.category] ||
            productImages["Accessories"];

        img.alt = product.name;
        img.loading = "lazy";

        img.onerror = function () {
            image.innerHTML =
                `<span class="product-fallback">${product.icon}</span>`;
        };

        image.appendChild(img);

        // CATEGORY
        const category = document.createElement("p");
        category.className = "product-category";
        category.textContent = product.category;

        // NAME
        const name = document.createElement("h3");
        name.textContent = product.name;

        // PRICE
        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = "Price to be updated";

        // STATUS
        const status = document.createElement("p");
        status.className = "product-status";
        status.textContent = "Availability to be confirmed";

        // BUTTON
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "View Product";

        button.addEventListener("click", function () {
            openProduct(product);
        });

        card.append(
            image,
            category,
            name,
            price,
            status,
            button
        );

        productGrid.appendChild(card);
    });
}

// SEARCH AND CATEGORY FILTER
function filterProducts() {
    const searchText =
        productSearch.value.toLowerCase().trim();

    const selectedCategory = categoryFilter.value;

    const filtered = products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(searchText) ||
            product.category.toLowerCase().includes(searchText);

        const matchesCategory =
            selectedCategory === "all" ||
            product.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    displayProducts(filtered);
}

// EVENT LISTENERS
productSearch.addEventListener("input", filterProducts);
categoryFilter.addEventListener("change", filterProducts);

// INITIAL DISPLAY AND DATABASE API
const fallbackProducts = [...products];

async function loadProducts() {
    try {
        const response = await fetch("/api/products");

        if (!response.ok) {
            throw new Error("Product API unavailable");
        }

        const databaseProducts = await response.json();

        if (Array.isArray(databaseProducts) && databaseProducts.length > 0) {
            products = databaseProducts.map(product => {
                const existing = fallbackProducts.find(
                    item => Number(item.id) === Number(product.id)
                );

                return {
                    ...product,
                    icon: existing?.icon || "📦"
                };
            });
        } else {
            products = fallbackProducts;
        }
    } catch (error) {
        console.warn("Using local product catalogue:", error.message);
        products = fallbackProducts;
    }

    filterProducts();

    console.log(`TechStore: ${products.length} products loaded`);
}

loadProducts();
