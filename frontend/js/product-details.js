
document.addEventListener("DOMContentLoaded", () => {
    const specifications =
        window.TECHSTORE_PRODUCT_SPECIFICATIONS || {};

    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get("id"));

    // Read the product selected from the Products page.
    const productList =
        typeof products !== "undefined" ? products : [];

    let selectedProduct = null;

    try {
        selectedProduct = JSON.parse(
            localStorage.getItem("techstore_selected_product") || "null"
        );
    } catch (error) {
        console.warn("Could not read selected product:", error);
    }

    const product =
        selectedProduct && Number(selectedProduct.id) === productId
            ? selectedProduct
            : productList.find(item => Number(item.id) === productId);

    const elements = {
        name: document.getElementById("productName"),
        category: document.getElementById("productCategory"),
        description: document.getElementById("productDescription"),
        price: document.getElementById("productPrice"),
        image: document.getElementById("mainProductImage"),
        thumbnails: document.getElementById("thumbnailGallery"),
        colourOptions: document.getElementById("colourOptions"),
        selectedColour: document.getElementById("selectedColour"),
        storageOptions: document.getElementById("storageOptions"),
        selectedStorage: document.getElementById("selectedStorage"),
        quantity: document.getElementById("productQuantity"),
        decrease: document.getElementById("decreaseQuantity"),
        increase: document.getElementById("increaseQuantity"),
        addCart: document.getElementById("addCartButton"),
        message: document.getElementById("productMessage"),
        specTitle: document.getElementById("specificationTitle"),
        specContainer: document.getElementById("specificationsContainer"),
        boxContents: document.getElementById("boxContents"),
        source: document.getElementById("officialSource"),
        breadcrumb: document.getElementById("breadcrumbProductName")
    };

    if (!product) {
        elements.name.textContent = "Product not found";
        elements.description.textContent =
            "This product could not be found in our catalogue.";
        elements.specContainer.textContent =
            "Specifications are unavailable.";
        elements.addCart.disabled = true;
        return;
    }

    // Find verified specifications for this exact product name.
    const details = specifications[product.name] || null;

    // Basic product information.
    elements.name.textContent = product.name;
    elements.category.textContent =
        product.category || "Apple Product";

    elements.description.textContent =
        product.description || "Explore this Apple product.";

    elements.breadcrumb.textContent = product.name;

    const price = Number(product.price);

    elements.price.textContent =
        Number.isFinite(price) && price > 0
            ? new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0
            }).format(price)
            : "Price to be announced";

    let selectedColour = "";
    let selectedStorage = "";
    let quantity = 1;

    // Render colour and storage options.
    function renderOptions(container, values, onSelect) {
        container.replaceChildren();

        values.forEach(value => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "variant-option";
            button.textContent = value;

            button.addEventListener("click", () => {
                onSelect(value);

                container.querySelectorAll("button").forEach(item => {
                    item.classList.toggle(
                        "active",
                        item === button
                    );
                });
            });

            container.appendChild(button);
        });
    }

    const colourValues = details?.colours || [];
    const storageValues = details?.storage || [];

    renderOptions(
        elements.colourOptions,
        colourValues,
        value => {
            selectedColour = value;
            elements.selectedColour.textContent =
                "Selected: " + value;
        }
    );

    renderOptions(
        elements.storageOptions,
        storageValues,
        value => {
            selectedStorage = value;
            elements.selectedStorage.textContent =
                "Selected: " + value;
        }
    );

    if (colourValues.length > 0) {
        elements.colourOptions.querySelector("button")?.click();
    } else {
        elements.colourOptions.textContent =
            "Colour options not verified yet.";
        elements.selectedColour.textContent = "";
    }

    if (storageValues.length > 0) {
        elements.storageOptions.querySelector("button")?.click();
    } else {
        elements.storageOptions.textContent =
            "Storage options not verified yet.";
        elements.selectedStorage.textContent = "";
    }

    // Render technical specifications.
    function renderSpecifications() {
        elements.specContainer.replaceChildren();

        if (!details?.sections?.length) {
            const message = document.createElement("p");

            message.textContent =
                "Official specifications for this product are being verified. Please check again later.";

            elements.specContainer.appendChild(message);
            return;
        }

        details.sections.forEach(section => {
            const article = document.createElement("article");
            article.className = "specification-card";

            const heading = document.createElement("h3");
            heading.textContent = section.title;

            article.appendChild(heading);

            const list = document.createElement("dl");
            list.className = "specification-list";

            Object.entries(section.specs || {}).forEach(
                ([label, value]) => {
                    const row = document.createElement("div");
                    row.className = "specification-row";

                    const term = document.createElement("dt");
                    term.textContent = label;

                    const description = document.createElement("dd");
                    description.textContent = value;

                    row.append(term, description);
                    list.appendChild(row);
                }
            );

            article.appendChild(list);
            elements.specContainer.appendChild(article);
        });
    }

    renderSpecifications();

    // Product images.
    elements.thumbnails.replaceChildren();

    const imageList = details?.images || [];

    if (imageList.length > 0) {
        elements.image.src = imageList[0];
        elements.image.alt = product.name;

        imageList.forEach((url, index) => {
            const thumbnail = document.createElement("button");

            thumbnail.type = "button";
            thumbnail.className = "product-thumbnail";

            const image = document.createElement("img");
            image.src = url;
            image.alt = product.name + " view " + (index + 1);

            thumbnail.appendChild(image);

            thumbnail.addEventListener("click", () => {
                elements.image.src = url;
            });

            elements.thumbnails.appendChild(thumbnail);
        });
    } else {
        elements.image.removeAttribute("src");
        elements.image.alt =
            product.name + " image not available";

        elements.thumbnails.textContent =
            "Verified Apple product images will be added after verification.";
    }

    // Specification heading.
    elements.specTitle.textContent =
        product.name + " Technical Specifications";

    // Box contents.
    elements.boxContents.replaceChildren();

    const boxItems = details?.boxContents || [];

    if (boxItems.length > 0) {
        const list = document.createElement("ul");

        boxItems.forEach(item => {
            const li = document.createElement("li");
            li.textContent = item;
            list.appendChild(li);
        });

        elements.boxContents.appendChild(list);
    } else {
        elements.boxContents.textContent =
            "Box contents not verified yet.";
    }

    // Official source.
    elements.source.href =
        details?.source || "https://www.apple.com/in/";

    elements.source.target = "_blank";
    elements.source.rel = "noopener noreferrer";

    // Quantity controls.
    elements.quantity.textContent = quantity;

    elements.decrease.addEventListener("click", () => {
        quantity = Math.max(1, quantity - 1);
        elements.quantity.textContent = quantity;
    });

    elements.increase.addEventListener("click", () => {
        quantity += 1;
        elements.quantity.textContent = quantity;
    });

    // Add product to cart.
    elements.addCart.addEventListener("click", () => {
        if (typeof addToCart !== "function") {
            elements.message.textContent =
                "Cart service is currently unavailable.";
            return;
        }

        const variant = [
            selectedColour,
            selectedStorage
        ].filter(Boolean).join(" / ");

        addToCart(
            product.id,
            product.name,
            price,
            quantity,
            variant
        );

        elements.message.textContent =
            product.name + " added to your cart.";
    });
});
