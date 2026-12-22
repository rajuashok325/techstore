document.addEventListener("DOMContentLoaded", async () => {
    const elements = {
        breadcrumb: document.getElementById("breadcrumbProductName"),
        category: document.getElementById("productCategory"),
        name: document.getElementById("productName"),
        description: document.getElementById("productDescription"),
        price: document.getElementById("productPrice"),
        availability: document.getElementById("productAvailability"),
        image: document.getElementById("mainProductImage"),
        thumbnails: document.getElementById("thumbnailGallery"),
        colours: document.getElementById("colourOptions"),
        colourSection: document.getElementById("colourSection"),
        selectedColour: document.getElementById("selectedColour"),
        storageSection: document.getElementById("storageSection"),
        storageOptions: document.getElementById("storageOptions"),
        selectedStorage: document.getElementById("selectedStorage"),
        configurationSection: document.getElementById("configurationSection"),
        configurationOptions: document.getElementById("configurationOptions"),
        quantity: document.getElementById("productQuantity"),
        decrease: document.getElementById("decreaseQuantity"),
        increase: document.getElementById("increaseQuantity"),
        add: document.getElementById("addCartButton"),
        message: document.getElementById("productMessage"),
        specs: document.getElementById("specificationsContainer"),
        box: document.getElementById("boxContents"),
        source: document.getElementById("officialSource"),
        sourceNote: document.getElementById("sourceNote")
    };

    const id = Number(new URLSearchParams(window.location.search).get("id"));
    if (!Number.isSafeInteger(id) || id < 1) {
        elements.name.textContent = "Product not found";
        elements.description.textContent = "Choose a product from the collection to view its details.";
        elements.add.disabled = true;
        return;
    }

    let product;
    try {
        const data = await window.apiRequest(`/api/products/${id}`);
        product = data.product;
        if (!product) throw new Error("The product service returned no product details.");
    } catch (error) {
        elements.name.textContent = "Product details unavailable";
        elements.description.textContent = error.message;
        elements.add.disabled = true;
        elements.specs.textContent = "Technical information could not be loaded.";
        console.error("Product detail request failed:", error);
        return;
    }

    elements.breadcrumb.textContent = product.name;
    elements.category.textContent = product.category;
    elements.name.textContent = product.name;
    elements.description.textContent = product.description || "No description is available.";
    try {
        const source = new URL(product.sourceUrl);
        const isAppleSource = source.protocol === "https:" &&
            (source.hostname === "apple.com" || source.hostname.endsWith(".apple.com"));
        if (isAppleSource) {
            elements.source.href = source.href;
            elements.sourceNote.hidden = false;
        } else {
            elements.sourceNote.hidden = true;
        }
    } catch {
        elements.sourceNote.hidden = true;
    }

    const isAppleImage = value => {
        try {
            const image = new URL(value);
            return image.protocol === "https:" &&
                (image.hostname === "apple.com" || image.hostname.endsWith(".apple.com"));
        } catch {
            return false;
        }
    };
    const images = Array.isArray(product.images) ? product.images.filter(isAppleImage) : [];
    if (isAppleImage(product.imageUrl) && !images.includes(product.imageUrl)) images.unshift(product.imageUrl);
    if (!images.length) {
        elements.image.hidden = true;
        elements.image.parentElement.classList.add("image-unavailable");
    }
    function showImage(url, index) {
        elements.image.style.opacity = "0";
        const candidate = new Image();
        candidate.onload = () => {
            elements.image.src = url;
            elements.image.alt = `${product.name}, official product image ${index + 1}`;
            elements.image.hidden = false;
            elements.image.style.opacity = "1";
        };
        candidate.onerror = () => {
            elements.message.textContent = "This product image could not be loaded.";
            elements.image.parentElement.classList.add("image-unavailable");
        };
        candidate.src = url;
        elements.thumbnails.querySelectorAll("button").forEach((button, buttonIndex) => {
            button.classList.toggle("active", buttonIndex === index);
        });
    }

    elements.thumbnails.replaceChildren();
    images.forEach((url, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "product-thumbnail";
        button.setAttribute("aria-label", `Show product image ${index + 1}`);
        const thumbnail = document.createElement("img");
        thumbnail.src = url;
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        button.appendChild(thumbnail);
        button.addEventListener("click", () => showImage(url, index));
        elements.thumbnails.appendChild(button);
    });
    if (images.length) showImage(images[0], 0);

    const variants = Array.isArray(product.variants) ? product.variants : [];
    let selectedColour = "";
    let selectedStorage = "";
    let selectedVariant = null;
    let quantity = 1;

    function selectVariant() {
        selectedVariant = variants.find(variant =>
            (variant.colour || "") === selectedColour &&
            (variant.storage || "") === selectedStorage
        ) || null;
        updateSelection();
    }

    function addOptionButtons(container, options, selected, onSelect, isAvailable = () => true) {
        container.replaceChildren();
        options.forEach(value => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "variant-option";
            button.textContent = value;
            const active = value === selected;
            button.disabled = !isAvailable(value);
            button.classList.toggle("active", active);
            button.setAttribute("aria-pressed", String(active));
            button.addEventListener("click", () => {
                container.querySelectorAll("button").forEach(option => {
                    const isSelected = option === button;
                    option.classList.toggle("active", isSelected);
                    option.setAttribute("aria-pressed", String(isSelected));
                });
                onSelect(value);
            });
            container.appendChild(button);
        });
    }

    const colours = [...new Set(variants.map(variant => variant.colour).filter(Boolean))];
    const storages = [...new Set(variants.map(variant => variant.storage).filter(Boolean))];
    function renderVariantOptions() {
        if (colours.length) {
            addOptionButtons(elements.colours, colours, selectedColour, value => {
                selectedColour = value;
                if (!variants.some(variant =>
                    variant.colour === selectedColour && (variant.storage || "") === selectedStorage
                )) {
                    selectedStorage = variants.find(variant => variant.colour === selectedColour)?.storage || "";
                }
                renderVariantOptions();
                selectVariant();
            });
        }
        if (storages.length) {
            addOptionButtons(
                elements.storageOptions,
                storages,
                selectedStorage,
                value => {
                    selectedStorage = value;
                    selectVariant();
                },
                value => variants.some(variant =>
                    (variant.colour || "") === selectedColour && variant.storage === value
                )
            );
        }
    }
    if (colours.length) selectedColour = colours[0];
    else elements.colourSection.hidden = true;
    if (storages.length) selectedStorage = variants.find(variant =>
        (variant.colour || "") === selectedColour
    )?.storage || storages[0];
    else elements.storageSection.hidden = true;
    renderVariantOptions();

    if (!colours.length && !storages.length && variants.length > 1) {
        elements.configurationSection.hidden = false;
        const labels = variants.map(variant => variant.label);
        selectedVariant = variants[0];
        addOptionButtons(elements.configurationOptions, labels, selectedVariant?.label, label => {
            selectedVariant = variants.find(variant => variant.label === label);
            updateSelection();
        });
    } else {
        elements.configurationSection.hidden = true;
        selectVariant();
    }

    function updateSelection() {
        const price = selectedVariant?.price;
        const stock = selectedVariant?.stock;
        elements.price.textContent = price == null ? "Price not confirmed" : window.formatPrice(price);
        elements.availability.textContent = selectedVariant?.availability === "in_stock"
            ? `${stock} available`
            : selectedVariant?.availability === "out_of_stock"
                ? "Currently unavailable"
                : "Availability not confirmed";
        elements.selectedColour.textContent = selectedColour ? `Selected finish: ${selectedColour}` : "";
        elements.selectedStorage.textContent = selectedStorage ? `Selected capacity: ${selectedStorage}` : "";
        const canPurchase = selectedVariant?.availability === "in_stock" &&
            Number(stock) > 0 && price != null;
        elements.add.disabled = !canPurchase;
        elements.add.textContent = canPurchase ? "Add to Bag" : "Not currently available";
        if (quantity > Number(stock)) {
            quantity = Math.max(1, Number(stock) || 1);
            elements.quantity.textContent = String(quantity);
        }
        elements.increase.disabled = !canPurchase || quantity >= Number(stock);
    }

    elements.decrease.addEventListener("click", () => {
        quantity = Math.max(1, quantity - 1);
        elements.quantity.textContent = String(quantity);
        updateSelection();
    });
    elements.increase.addEventListener("click", () => {
        if (selectedVariant?.availability !== "in_stock" || quantity >= Number(selectedVariant.stock)) return;
        quantity += 1;
        elements.quantity.textContent = String(quantity);
        updateSelection();
    });

    elements.specs.replaceChildren();
    const specifications = Array.isArray(product.specifications) ? product.specifications : [];
    const packageContents = specifications.find(specification =>
        ["what's in the box", "package contents", "in the box"].includes(
            String(specification.title || "").trim().toLowerCase()
        )
    );
    if (!specifications.length) {
        const empty = document.createElement("p");
        empty.className = "product-description";
        empty.textContent = "Technical specifications have not been verified for this listing.";
        elements.specs.appendChild(empty);
    } else {
        specifications.forEach(specification => {
            const card = document.createElement("article");
            card.className = "specification-card";
            const heading = document.createElement("h3");
            heading.textContent = specification.title || "Product detail";
            const value = document.createElement("p");
            value.textContent = specification.value || "Not confirmed";
            card.append(heading, value);
            elements.specs.appendChild(card);
        });
    }
    elements.box.textContent = packageContents?.value ||
        "Package contents have not been verified for this listing.";

    elements.add.addEventListener("click", async () => {
        try {
            await window.addToCart(
                { ...product, image: product.imageUrl },
                quantity,
                {
                    variantId: selectedVariant?.id,
                    colour: selectedVariant?.colour || "",
                    storage: selectedVariant?.storage || "",
                    price: selectedVariant?.price,
                    availability: selectedVariant?.availability,
                    stock: selectedVariant?.stock
                }
            );
            elements.message.textContent = `${product.name} added to your bag.`;
        } catch (error) {
            elements.message.textContent = error.message;
            console.error("Unable to add product to bag:", error);
        }
    });
});
