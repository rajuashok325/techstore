document.addEventListener("DOMContentLoaded", () => {
    const itemsElement = document.getElementById("cartItems");
    const summaryElement = document.getElementById("cartSummary");
    let actionError = "";

    function render() {
        const cart = window.getCart();
        itemsElement.replaceChildren();
        summaryElement.replaceChildren();
        summaryElement.hidden = cart.length === 0;

        if (!cart.length) {
            const empty = document.createElement("section");
            empty.className = "empty-cart";
            const icon = document.createElement("span");
            icon.className = "empty-cart-icon";
            icon.setAttribute("aria-hidden", "true");
            icon.textContent = "⌑";
            const heading = document.createElement("h2");
            heading.textContent = "Your bag is empty.";
            const body = document.createElement("p");
            body.textContent = "Find something that fits your day.";
            const link = document.createElement("a");
            link.className = "button";
            link.href = "products.html";
            link.textContent = "Explore the collection";
            empty.append(icon, heading, body, link);
            itemsElement.appendChild(empty);
            return;
        }

        cart.forEach((item, index) => {
            const line = document.createElement("article");
            line.className = "cart-line";

            const image = document.createElement("img");
            if (item.image) {
                image.src = item.image;
                image.alt = item.name || "Product";
                image.loading = "lazy";
                image.addEventListener("error", () => { image.hidden = true; }, { once: true });
            } else {
                image.hidden = true;
            }

            const details = document.createElement("div");
            const title = document.createElement("h2");
            title.textContent = item.name || "Product";
            const category = document.createElement("p");
            category.textContent = item.category || "Apple product";
            const variant = document.createElement("p");
            variant.textContent = [item.colour, item.storage].filter(Boolean).join(" · ") || item.variantLabel || "Standard configuration";
            const price = document.createElement("p");
            price.textContent = item.price == null ? "Price not confirmed" : window.formatPrice(item.price);
            const availability = document.createElement("p");
            availability.textContent = item.availability === "in_stock"
                ? (item.availableStock == null || !Number.isFinite(Number(item.availableStock))
                    ? "In stock"
                    : `${item.availableStock} available`)
                : item.availability === "out_of_stock"
                    ? "Currently unavailable"
                    : "Availability not confirmed";
            details.append(title, category, variant, price, availability);

            const end = document.createElement("div");
            end.className = "cart-line-end";
            const quantity = document.createElement("div");
            quantity.className = "quantity-control";
            const minus = document.createElement("button");
            minus.type = "button";
            minus.textContent = "−";
            minus.setAttribute("aria-label", `Decrease ${item.name} quantity`);
            minus.disabled = Number(item.quantity) <= 1;
            const value = document.createElement("span");
            value.textContent = String(item.quantity);
            const plus = document.createElement("button");
            plus.type = "button";
            plus.textContent = "+";
            plus.setAttribute("aria-label", `Increase ${item.name} quantity`);
            plus.disabled = item.availability !== "in_stock" ||
                (item.availableStock != null && Number.isFinite(Number(item.availableStock)) &&
                    Number(item.quantity) >= Number(item.availableStock));
            const changeQuantity = async difference => {
                actionError = "";
                try {
                    await window.updateCartItem(item, index, Math.max(1, Number(item.quantity) + difference));
                } catch (error) {
                    actionError = error.message;
                    render();
                }
            };
            minus.addEventListener("click", () => changeQuantity(-1));
            plus.addEventListener("click", () => changeQuantity(1));
            quantity.append(minus, value, plus);

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "remove-item";
            remove.textContent = "Remove";
            remove.addEventListener("click", async () => {
                actionError = "";
                try {
                    await window.removeCartItem(item, index);
                } catch (error) {
                    actionError = error.message;
                    render();
                }
            });
            end.append(quantity, remove);
            line.append(image, details, end);
            itemsElement.appendChild(line);
        });

        const totals = window.getCartTotals();
        const pending = window.hasPendingPrices();
        const subtotal = document.createElement("div");
        subtotal.className = "summary-row";
        const subtotalValue = totals.subtotal == null
            ? (pending ? "Price not confirmed" : window.formatPrice(window.getCartTotal()))
            : window.formatPrice(totals.subtotal);
        subtotal.innerHTML = `<span>Subtotal</span><strong>${subtotalValue}</strong>`;

        const delivery = document.createElement("div");
        delivery.className = "summary-row";
        delivery.innerHTML = `<span>Delivery</span><span>${totals.deliveryFee == null ? "To be confirmed" : window.formatPrice(totals.deliveryFee)}</span>`;

        const total = document.createElement("div");
        total.className = "summary-row summary-total";
        const totalValue = totals.total == null
            ? "Not available"
            : window.formatPrice(totals.total);
        total.innerHTML = `<span>Estimated total</span><strong>${totalValue}</strong>`;

        const note = document.createElement("p");
        note.className = "form-message";
        note.textContent = actionError || window.getCartSyncError() || (pending
            ? "Price or stock has not been confirmed for every item. The store will block checkout until this is resolved."
            : totals.deliveryFee == null
                ? "Delivery pricing is not configured. Checkout cannot be completed yet."
                : "Taxes and delivery are calculated from the store's configured rates.");

        const checkout = document.createElement("a");
        checkout.className = "button";
        checkout.href = "checkout.html";
        checkout.textContent = "Continue to checkout";
        checkout.setAttribute("aria-disabled", String(pending || totals.deliveryFee == null));
        if (pending || totals.deliveryFee == null) checkout.classList.add("button-disabled");
        else checkout.removeAttribute("aria-disabled");
        checkout.addEventListener("click", event => {
            if (pending || totals.deliveryFee == null) event.preventDefault();
        });
        summaryElement.append(subtotal, delivery, total, note, checkout);
    }

    window.addEventListener("techstore:cart-change", render);
    window.addEventListener("techstore:cart-error", event => {
        actionError = `Bag sync failed: ${event.detail.message}`;
        render();
    });

    if (localStorage.getItem("techstore_token")) {
        itemsElement.textContent = "Loading your saved bag…";
        const refresh = window.TECHSTORE_CART_REFRESH || window.refreshCart();
        refresh.then(render);
    } else {
        render();
    }
});
