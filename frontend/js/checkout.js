document.addEventListener("DOMContentLoaded", async () => {
    if (!localStorage.getItem("techstore_token")) {
        window.location.replace("login.html?next=checkout.html");
        return;
    }

    const empty = document.getElementById("checkoutEmpty");
    const content = document.getElementById("checkoutContent");
    const items = document.getElementById("checkoutItems");
    const summary = document.getElementById("checkoutSummary");
    const addressSelect = document.getElementById("savedAddress");
    const addressMessage = document.getElementById("addressMessage");
    const orderMessage = document.getElementById("orderMessage");
    const continueButton = document.getElementById("continueToAddress");
    const submitButton = document.getElementById("submitOrder");
    const sections = [
        document.getElementById("checkoutStep1"),
        document.getElementById("checkoutStep2"),
        document.getElementById("checkoutStep3")
    ];
    let deliveryAddresses = [];

    function showStep(number) {
        sections.forEach((section, index) => {
            section.hidden = index + 1 !== number;
        });
        document.querySelectorAll("[data-step-indicator]").forEach((step, index) => {
            step.classList.toggle("active", index + 1 === number);
            step.classList.toggle("complete", index + 1 < number);
        });
        document.querySelector(`[data-step-indicator="${number}"]`)?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "nearest"
        });
    }

    function appendSummaryRow(label, value, total = false) {
        const row = document.createElement("div");
        row.className = `summary-row${total ? " summary-total" : ""}`;
        const name = document.createElement("span");
        name.textContent = label;
        const amount = document.createElement(total ? "strong" : "span");
        amount.textContent = value;
        row.append(name, amount);
        summary.appendChild(row);
    }

    function renderSummary(totals, pendingPrices) {
        summary.replaceChildren();
        appendSummaryRow(
            "Subtotal",
            pendingPrices || totals.subtotal == null
                ? "Price not confirmed"
                : window.formatPrice(totals.subtotal)
        );
        appendSummaryRow(
            "Delivery",
            totals.deliveryFee == null ? "Not configured" : window.formatPrice(totals.deliveryFee)
        );
        appendSummaryRow(
            "Estimated total",
            totals.total == null ? "Not available" : window.formatPrice(totals.total),
            true
        );
    }

    try {
        if (window.TECHSTORE_CART_REFRESH) await window.TECHSTORE_CART_REFRESH;
        else await window.refreshCart();
    } catch (error) {
        addressMessage.textContent = `Your saved bag could not be loaded: ${error.message}`;
        console.error("Checkout bag load failed:", error);
    }

    const cart = window.getCart();
    if (!cart.length) {
        empty.hidden = false;
        content.hidden = true;
        if (window.getCartSyncError()) {
            const message = empty.querySelector("p");
            if (message) message.textContent = `Your saved bag could not be loaded: ${window.getCartSyncError()}`;
        }
        return;
    }

    const pendingPrices = window.hasPendingPrices();
    const totals = window.getCartTotals();
    cart.forEach(item => {
        const row = document.createElement("article");
        row.className = "order-card";
        const top = document.createElement("div");
        top.className = "order-card-top";
        const name = document.createElement("span");
        name.textContent = item.name || "Product";
        const price = document.createElement("span");
        price.textContent = item.price == null
            ? "Price not confirmed"
            : window.formatPrice(Number(item.price) * Number(item.quantity));
        top.append(name, price);
        const variant = document.createElement("p");
        variant.textContent = `${item.quantity} × ${[item.colour, item.storage].filter(Boolean).join(" · ") || item.variantLabel || "Standard configuration"}`;
        row.append(top, variant);
        items.appendChild(row);
    });
    renderSummary(totals, pendingPrices);

    if (pendingPrices || totals.deliveryFee == null || totals.total == null) {
        const warning = document.createElement("p");
        warning.className = "form-message";
        warning.textContent = pendingPrices
            ? "Checkout is unavailable until verified prices and stock are configured for every item."
            : "Checkout is unavailable until the store configures a delivery fee.";
        items.appendChild(warning);
        continueButton.disabled = true;
    }

    try {
        const data = await window.apiRequest("/api/users/addresses");
        if (!Array.isArray(data.addresses)) throw new Error("Address service returned invalid data.");
        deliveryAddresses = data.addresses;
        addressSelect.replaceChildren();
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = deliveryAddresses.length ? "Choose an address" : "No saved addresses";
        addressSelect.appendChild(placeholder);
        deliveryAddresses.forEach(address => {
            const option = document.createElement("option");
            option.value = String(address.id);
            option.textContent = [
                address.recipientName,
                address.streetAddress,
                address.city,
                address.region,
                address.postalCode,
                address.country,
                address.isDefault ? "Default" : ""
            ].filter(Boolean).join(" · ");
            option.dataset.addressId = String(address.id);
            addressSelect.appendChild(option);
            if (address.isDefault) addressSelect.value = String(address.id);
        });
        if (!deliveryAddresses.length) {
            addressMessage.textContent = "Add a delivery address in your account before continuing.";
            const link = document.createElement("a");
            link.href = "account.html";
            link.textContent = "Manage addresses";
            link.className = "text-link";
            addressMessage.append(" ", link);
        }
    } catch (error) {
        addressSelect.replaceChildren();
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Addresses could not be loaded";
        addressSelect.appendChild(option);
        addressMessage.textContent = `Saved addresses could not be loaded: ${error.message}`;
        continueButton.disabled = true;
        console.error("Checkout addresses could not be loaded:", error);
    }

    document.getElementById("continueToAddress").addEventListener("click", () => {
        showStep(2);
    });
    document.getElementById("backToBag").addEventListener("click", () => showStep(1));
    document.getElementById("backToAddress").addEventListener("click", () => showStep(2));

    document.getElementById("addressForm").addEventListener("submit", event => {
        event.preventDefault();
        const selected = deliveryAddresses.find(address => String(address.id) === addressSelect.value);
        if (!selected) {
            addressMessage.textContent = "Choose a saved delivery address.";
            addressSelect.focus();
            return;
        }
        addressMessage.textContent = "";
        const review = document.getElementById("checkoutReview");
        review.replaceChildren();
        const title = document.createElement("h3");
        title.textContent = "Delivery address";
        const address = document.createElement("p");
        address.textContent = [
            selected.recipientName, selected.phone, selected.streetAddress,
            selected.city, selected.region, selected.postalCode, selected.country
        ].filter(Boolean).join(", ");
        review.append(title, address);
        showStep(3);
    });

    submitButton.addEventListener("click", async () => {
        const addressId = Number(addressSelect.value);
        if (!Number.isSafeInteger(addressId) || addressId < 1) {
            showStep(2);
            addressMessage.textContent = "Choose a saved delivery address.";
            return;
        }
        submitButton.disabled = true;
        submitButton.textContent = "Recording order…";
        orderMessage.textContent = "";
        try {
            const data = await window.apiRequest("/api/orders/checkout", {
                method: "POST",
                body: JSON.stringify({ addressId })
            });
            if (!data.order?.id || data.order.status !== "pending_payment") {
                throw new Error("The order service returned an unexpected order status.");
            }
            window.location.assign(`order-confirmation.html?order=${encodeURIComponent(data.order.id)}`);
        } catch (error) {
            orderMessage.textContent = `The pending order could not be recorded: ${error.message}`;
            console.error("Checkout submission failed:", error);
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Record pending order";
        }
    });

    showStep(1);
});
