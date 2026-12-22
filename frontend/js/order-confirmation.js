document.addEventListener("DOMContentLoaded", async () => {
    if (!localStorage.getItem("techstore_token")) {
        window.location.replace("login.html?next=account.html");
        return;
    }

    const title = document.getElementById("confirmationTitle");
    const message = document.getElementById("confirmationMessage");
    const details = document.getElementById("confirmationDetails");
    const orderId = new URLSearchParams(window.location.search).get("order");
    if (!orderId || !/^\d+$/.test(orderId)) {
        title.textContent = "Order not found.";
        message.textContent = "This page needs a valid order reference. Check your account for recent orders.";
        return;
    }

    try {
        const data = await window.apiRequest(`/api/orders/${encodeURIComponent(orderId)}`);
        const order = data.order;
        if (!order || String(order.id) !== orderId) throw new Error("The order service returned invalid details.");

        title.textContent = `Order ${order.id}`;
        if (order.status === "pending_payment" || order.paymentStatus === "pending") {
            message.textContent = "Your order is recorded, but payment is still pending. No payment was taken, and this order is not confirmed or ready to fulfil.";
        } else {
            message.textContent = `Current order status: ${order.status || "unavailable"}. Payment status: ${order.paymentStatus || "unavailable"}.`;
        }

        const status = document.createElement("article");
        status.className = "order-card";
        const statusLine = document.createElement("div");
        statusLine.className = "order-card-top";
        const statusLabel = document.createElement("span");
        statusLabel.textContent = "Order status";
        const statusValue = document.createElement("span");
        statusValue.className = "status-pill status-pending";
        statusValue.textContent = (order.status || "unavailable").replaceAll("_", " ");
        statusLine.append(statusLabel, statusValue);
        const payment = document.createElement("p");
        payment.textContent = `Payment: ${order.paymentStatus || "unavailable"}`;
        const date = document.createElement("p");
        date.textContent = order.createdAt ? `Created ${new Date(order.createdAt).toLocaleString()}` : "Date unavailable";
        status.append(statusLine, payment, date);
        details.appendChild(status);

        const itemList = Array.isArray(order.items) ? order.items : [];
        itemList.forEach(item => {
            const row = document.createElement("article");
            row.className = "order-card";
            const line = document.createElement("div");
            line.className = "order-card-top";
            const name = document.createElement("span");
            name.textContent = item.name || "Product";
            const amount = document.createElement("span");
            amount.textContent = window.formatPrice(item.lineTotal);
            line.append(name, amount);
            const variant = document.createElement("p");
            variant.textContent = `${item.quantity} × ${item.variant || "Standard configuration"}`;
            row.append(line, variant);
            details.appendChild(row);
        });

        const address = order.shippingAddress || {};
        const addressCard = document.createElement("article");
        addressCard.className = "order-card";
        const addressHeading = document.createElement("strong");
        addressHeading.textContent = "Delivery address";
        const addressText = document.createElement("p");
        addressText.textContent = [
            address.recipientName, address.phone, address.streetAddress,
            address.city, address.region, address.postalCode, address.country
        ].filter(Boolean).join(", ");
        addressCard.append(addressHeading, addressText);
        details.appendChild(addressCard);

        const totals = document.createElement("article");
        totals.className = "order-card confirmation-totals";
        [
            ["Subtotal", order.subtotalAmount],
            ["Delivery", order.deliveryFee],
            ["Estimated total", order.totalAmount]
        ].forEach(([label, amount], index) => {
            const row = document.createElement("div");
            row.className = `summary-row${index === 2 ? " summary-total" : ""}`;
            const name = document.createElement("span");
            name.textContent = label;
            const value = document.createElement(index === 2 ? "strong" : "span");
            value.textContent = window.formatPrice(amount);
            row.append(name, value);
            totals.appendChild(row);
        });
        details.appendChild(totals);
    } catch (error) {
        title.textContent = "We couldn’t load this order.";
        message.textContent = `${error.message} Visit your account to check recent orders.`;
        console.error("Order confirmation could not be loaded:", error);
    }
});
