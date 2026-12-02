(() => {
    "use strict";

    const appleIphone18Pro = {
        id: 115,
        name: "iPhone 18 Pro",
        category: "iPhone",
        description:
            "iPhone 18 Pro features an A20 Pro chip, a 48MP Pro Fusion camera system and a Super Retina XDR display.",
        price: null,
        source: "https://www.apple.com/in/iphone-18-pro/specs/",

        colours: [
            { name: "Black", value: "#292929" },
            { name: "Silver", value: "#d9d9d9" },
            { name: "Glacier", value: "#9eabb8" },
            { name: "Burgundy", value: "#54202b" }
        ],

        storage: ["256GB", "512GB", "1TB", "2TB"],

        images: [
            {
                src: "https://www.apple.com/v/iphone-18-pro/e/images/overview/product-viewer/3d_viewer__hgotqf9hvvee_large.jpg",
                alt: "iPhone 18 Pro front and back product view"
            },
            {
                src: "https://www.apple.com/v/iphone-18-pro/e/images/overview/pro-camera/system/hero__elo7tt0mnqy6_large.jpg",
                alt: "iPhone 18 Pro camera system detail"
            },
            {
                src: "https://www.apple.com/v/iphone-18-pro/e/images/overview/highlights/colors_startframe__dswlwmy4piuu_large.jpg",
                alt: "iPhone 18 Pro available finishes"
            }
        ],

        specifications: [
            {
                group: "Finish and Design",
                items: [
                    ["Available finishes", "Black, Silver, Glacier, Burgundy"],
                    ["Enclosure", "Aluminium unibody design"],
                    ["Front", "Ceramic Shield 2"],
                    ["Back", "Ceramic Shield"]
                ]
            },
            {
                group: "Capacity",
                items: [
                    ["Storage options", "256GB, 512GB, 1TB, 2TB"]
                ]
            },
            {
                group: "Size and Weight",
                items: [
                    ["Height", "150.0 mm"],
                    ["Width", "71.9 mm"],
                    ["Depth", "8.75 mm"],
                    ["Weight", "211 g"]
                ]
            },
            {
                group: "Display",
                items: [
                    ["Display technology", "Super Retina XDR OLED"],
                    ["Screen size", "6.3-inch diagonal"],
                    ["Resolution", "2622 × 1206 pixels at 460 ppi"],
                    ["Dynamic Island", "Yes"],
                    ["Always-On display", "Yes"],
                    ["ProMotion", "Adaptive refresh rates up to 120Hz"],
                    ["HDR", "HDR display"],
                    ["True Tone", "Yes"],
                    ["Wide colour", "P3"],
                    ["Typical contrast ratio", "2,000,000:1"],
                    ["Typical maximum brightness", "1,000 nits"],
                    ["HDR peak brightness", "1,600 nits"],
                    ["Outdoor peak brightness", "3,000 nits"],
                    ["Minimum brightness", "1 nit"],
                    ["Other display features", "Haptic Touch, anti-reflective coating, fingerprint-resistant oleophobic coating"]
                ]
            },
            {
                group: "Chip",
                items: [
                    ["Processor", "Apple A20 Pro chip"],
                    ["CPU", "6-core CPU: 2 super cores and 4 efficiency cores"],
                    ["GPU", "7-core GPU with Neural Accelerators"],
                    ["Neural Engine", "Dual 16-core Neural Engine"],
                    ["Graphics", "Hardware-accelerated ray tracing"]
                ]
            },
            {
                group: "Rear Camera",
                items: [
                    ["Camera system", "48MP Pro Fusion camera system"],
                    ["Main camera", "48MP Fusion Main, variable aperture: ƒ/1.48, ƒ/1.8, ƒ/2.8 and ƒ/4.0"],
                    ["Main camera focal length", "24 mm"],
                    ["Main camera stabilisation", "Second-generation sensor-shift optical image stabilisation"],
                    ["Ultra Wide camera", "48MP Fusion Ultra Wide, ƒ/2.2 aperture, 120° field of view"],
                    ["Ultra Wide focal length", "13 mm"],
                    ["Telephoto camera", "48MP Fusion Telephoto, 100 mm (4x), ƒ/2.8"],
                    ["Optical-quality zoom", "2x optical zoom out; 4x optical zoom in; up to 8x optical-quality zoom"],
                    ["Digital zoom", "Up to 40x"],
                    ["Macro photography", "48MP macro photography"],
                    ["Photo formats", "HEIF, JPEG and DNG"],
                    ["Additional features", "Night mode, Smart HDR 5, Deep Fusion, Photographic Styles 3, ProRAW, Portrait Lighting and Panorama up to 63MP"]
                ]
            },
            {
                group: "Video Recording",
                items: [
                    ["4K Dolby Vision", "24, 25, 30, 60, 100 fps; up to 120 fps with Fusion Main"],
                    ["1080p Dolby Vision", "25, 30, 60 and 120 fps"],
                    ["Cinematic mode", "Up to 4K Dolby Vision at 60 fps"],
                    ["Action mode", "Up to 2.8K Dolby Vision at 60 fps"],
                    ["Spatial video", "1080p at 30 fps"],
                    ["ProRes", "Up to 4K at 120 fps with external recording"],
                    ["Video formats", "HEVC, H.264, ProRes and ProRes RAW"],
                    ["Audio recording", "Spatial Audio and stereo recording; four studio-quality microphones"]
                ]
            },
            {
                group: "Front Camera",
                items: [
                    ["Camera", "18MP Center Stage camera"],
                    ["Aperture", "ƒ/1.9"],
                    ["Autofocus", "Autofocus with Focus Pixels"],
                    ["Video", "4K Dolby Vision recording at 24, 25, 30 and 60 fps"],
                    ["Features", "Retina Flash, Centre Stage, Night mode, Photonic Engine and Deep Fusion"]
                ]
            },
            {
                group: "Battery and Charging",
                items: [
                    ["Typical use", "Up to 23 hours"],
                    ["Video playback", "Up to 34 hours"],
                    ["Streamed video playback", "Up to 31 hours"],
                    ["Wired fast charging", "Up to 50% in around 15 minutes with a 60W-capable adapter or higher and compatible USB-C cable"],
                    ["MagSafe charging", "Up to 25W"],
                    ["Qi2 wireless charging", "Up to 25W"],
                    ["Battery type", "Built-in rechargeable lithium-ion battery"]
                ]
            },
            {
                group: "Cellular and Wireless",
                items: [
                    ["Cellular", "5G (sub-6 GHz) with 4x4 MIMO"],
                    ["Wi-Fi", "Wi-Fi 7 (802.11be) with 2x2 MIMO"],
                    ["Bluetooth", "Bluetooth 6"],
                    ["Wireless chip", "Apple N1 wireless networking chip"],
                    ["Ultra Wideband", "Apple second-generation Ultra Wideband chip"],
                    ["Other connectivity", "NFC with reader mode, Thread networking technology"],
                    ["Cellular modem", "Apple C2 cellular modem"]
                ]
            },
            {
                group: "Ports and Buttons",
                items: [
                    ["Connector", "USB-C"],
                    ["USB data transfer", "USB 3, up to 10 Gbps"],
                    ["Display output", "DisplayPort"],
                    ["Controls", "Action button, Camera Control, volume buttons and Side button"]
                ]
            },
            {
                group: "Sensors and Durability",
                items: [
                    ["Authentication", "Face ID"],
                    ["Sensors", "LiDAR Scanner, barometer, high-dynamic-range gyro, high-g accelerometer, proximity sensor and dual ambient light sensors"],
                    ["Water and dust resistance", "IP68 under IEC standard 60529; maximum depth of 6 metres up to 30 minutes"]
                ]
            },
            {
                group: "SIM and Operating System",
                items: [
                    ["SIM", "Dual SIM (nano-SIM and eSIM); dual eSIM support"],
                    ["Operating system", "iOS 27"]
                ]
            }
        ],

        boxContents: [
            "iPhone 18 Pro",
            "USB-C Charge Cable (1 m)"
        ]
    };

    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get("id"));

    const productPage = document.getElementById("productPage");

    if (productId !== appleIphone18Pro.id) {
        productPage.innerHTML = `
            <div class="not-found">
                <h1>Product details not available yet</h1>
                <p>This product's verified specifications are not available in this detail page yet.</p>
                <a href="products.html">Back to Products</a>
            </div>
        `;
        return;
    }


    let quantity = 1;
    let selectedColour = "Burgundy";
    let selectedStorage = "256GB";

    const mainImage = document.getElementById("mainProductImage");
    const thumbnailGallery = document.getElementById("thumbnailGallery");
    const colourOptions = document.getElementById("colourOptions");
    const storageOptions = document.getElementById("storageOptions");
    const cartMessage = document.getElementById("cartMessage");

    document.title = `${appleIphone18Pro.name} | TechStore`;
    document.getElementById("breadcrumbName").textContent = appleIphone18Pro.name;
    document.getElementById("productName").textContent = appleIphone18Pro.name;
    document.getElementById("productCategory").textContent = appleIphone18Pro.category;
    document.getElementById("productDescription").textContent = appleIphone18Pro.description;
    document.getElementById("productPrice").textContent = "Price to be updated";
    document.getElementById("specificationTitle").textContent =
        `${appleIphone18Pro.name} specifications`;
    document.getElementById("officialSource").href = appleIphone18Pro.source;

    function renderGallery() {
        mainImage.src = appleIphone18Pro.images[0].src;
        mainImage.alt = appleIphone18Pro.images[0].alt;

        thumbnailGallery.innerHTML = "";

        appleIphone18Pro.images.forEach((image, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `gallery-thumbnail ${index === 0 ? "active" : ""}`;
            button.setAttribute("aria-label", `Show product image ${index + 1}`);

            const thumbnail = document.createElement("img");
            thumbnail.src = image.src;
            thumbnail.alt = image.alt;
            thumbnail.loading = "lazy";

            button.appendChild(thumbnail);

            button.addEventListener("click", () => {
                mainImage.src = image.src;
                mainImage.alt = image.alt;

                thumbnailGallery.querySelectorAll(".gallery-thumbnail")
                    .forEach(item => item.classList.remove("active"));

                button.classList.add("active");
            });

            thumbnailGallery.appendChild(button);
        });
    }

    function renderColours() {
        colourOptions.innerHTML = "";

        appleIphone18Pro.colours.forEach(colour => {
            const button = document.createElement("button");
            button.type = "button";
            button.className =
                `colour-option ${colour.name === selectedColour ? "active" : ""}`;

            const dot = document.createElement("span");
            dot.className = "colour-dot";
            dot.style.backgroundColor = colour.value;

            const label = document.createElement("span");
            label.textContent = colour.name;

            button.append(dot, label);

            button.addEventListener("click", () => {
                selectedColour = colour.name;
                renderColours();
                document.getElementById("selectedColour").textContent =
                    `Selected finish: ${selectedColour}`;
            });

            colourOptions.appendChild(button);
        });

        document.getElementById("selectedColour").textContent =
            `Selected finish: ${selectedColour}`;
    }

    function renderStorage() {
        storageOptions.innerHTML = "";

        appleIphone18Pro.storage.forEach(storage => {
            const button = document.createElement("button");
            button.type = "button";
            button.className =
                `storage-option ${storage === selectedStorage ? "active" : ""}`;
            button.textContent = storage;

            button.addEventListener("click", () => {
                selectedStorage = storage;
                renderStorage();
                document.getElementById("selectedStorage").textContent =
                    `Selected storage: ${selectedStorage}`;
            });

            storageOptions.appendChild(button);
        });

        document.getElementById("selectedStorage").textContent =
            `Selected storage: ${selectedStorage}`;
    }

    function renderSpecifications() {
        const container = document.getElementById("specificationsContainer");
        container.innerHTML = "";

        appleIphone18Pro.specifications.forEach(section => {
            const group = document.createElement("section");
            group.className = "spec-group";

            const heading = document.createElement("h3");
            heading.textContent = section.group;

            const list = document.createElement("div");
            list.className = "spec-list";

            section.items.forEach(([name, value]) => {
                const item = document.createElement("div");
                item.className = "spec-item";

                const specName = document.createElement("span");
                specName.className = "spec-name";
                specName.textContent = name;

                const specValue = document.createElement("span");
                specValue.className = "spec-value";
                specValue.textContent = value;

                item.append(specName, specValue);
                list.appendChild(item);
            });

            group.append(heading, list);
            container.appendChild(group);
        });
    }

    function renderBoxContents() {
        const list = document.getElementById("boxContents");
        list.innerHTML = "";

        appleIphone18Pro.boxContents.forEach(item => {
            const li = document.createElement("li");
            li.textContent = item;
            list.appendChild(li);
        });
    }

    document.getElementById("decreaseQty").addEventListener("click", () => {
        if (quantity > 1) {
            quantity--;
            document.getElementById("quantityValue").textContent = quantity;
        }
    });

    document.getElementById("increaseQty").addEventListener("click", () => {
        if (quantity < 10) {
            quantity++;
            document.getElementById("quantityValue").textContent = quantity;
        }
    });

    document.getElementById("addCartButton").addEventListener("click", () => {
        if (typeof addToCart !== "function") {
            cartMessage.textContent = "Cart service is not loaded. Please refresh.";
            return;
        }

        const variant = `${selectedColour}, ${selectedStorage}`;
        const cartName = `${appleIphone18Pro.name} (${variant})`;

        addToCart(
            appleIphone18Pro.id,
            cartName,
            appleIphone18Pro.price,
            quantity,
            variant
        );

        cartMessage.textContent = `${cartName} added to cart.`;
    });

    renderGallery();
    renderColours();
    renderStorage();
    renderSpecifications();
    renderBoxContents();
})();
