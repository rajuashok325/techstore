
const ORDER_API = "/api";
const token = localStorage.getItem("techstore_token");

const orderTableBody = document.getElementById("orderTableBody");

async function loadOrders() {
    try {
        const response = await fetch(`${ORDER_API}/admin/orders`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to fetch orders");
        }

        const data = await response.json();
        const orders = Array.isArray(data) ? data : data.orders || [];

        document.getElementById("totalOrders").textContent = orders.length;

        document.getElementById("pendingOrders").textContent =
            orders.filter(order => order.status === "pending" || order.status === "pending_payment").length;

        document.getElementById("completedOrders").textContent =
            orders.filter(order => order.status === "completed").length;

        orderTableBody.innerHTML = "";

        if (orders.length === 0) {
            orderTableBody.innerHTML =
                `<tr><td colspan="6">No orders found</td></tr>`;
            return;
        }

        orders.forEach(order => {
            const row = document.createElement("tr");

            const values = [
                order.id,
                order.customer_name || order.user_name || order.user_id,
                `₹${Number(order.total_amount).toLocaleString("en-IN")}`,
                order.created_at
                    ? new Date(order.created_at).toLocaleDateString("en-IN")
                    : "-"
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";
                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const statusSelect = document.createElement("select");

            const statuses = ["processing", "shipped", "completed", "cancelled"];
            if (!statuses.includes(order.status)) statuses.unshift(order.status);
            statuses.forEach(status => {
                    const option = document.createElement("option");
                    option.value = status;
                    option.textContent = status.replaceAll("_", " ");
                    statusSelect.appendChild(option);
                });

            statusSelect.value = order.status || "pending_payment";
            statusCell.appendChild(statusSelect);
            row.appendChild(statusCell);

            const actionCell = document.createElement("td");
            const updateButton = document.createElement("button");

            updateButton.textContent = "Update";
            updateButton.type = "button";

            updateButton.disabled = true;
            statusSelect.addEventListener("change", () => {
                updateButton.disabled = statusSelect.value === order.status;
            });
            updateButton.addEventListener("click", () => {
                if (statusSelect.value === order.status) return;
                updateOrderStatus(order.id, statusSelect.value);
            });

            actionCell.appendChild(updateButton);
            row.appendChild(actionCell);

            orderTableBody.appendChild(row);
        });

    } catch (error) {
        console.error(error);
        orderTableBody.innerHTML =
            `<tr><td colspan="6">Unable to load orders</td></tr>`;
    }
}

async function updateOrderStatus(orderId, status) {
    try {
        const response = await fetch(
            `${ORDER_API}/admin/orders/${orderId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Status update failed");
        }

        alert("Order status updated!");
        loadOrders();

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

if (!token) {
    window.location.href = "login.html";
} else {
    loadOrders();
}
