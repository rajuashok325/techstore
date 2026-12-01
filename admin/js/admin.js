
// TechStore Admin Dashboard

const API_BASE_URL = "http://localhost:3003/api";

// Load Dashboard Data
async function loadDashboard() {

    const token = localStorage.getItem("techstore_token");

    if (!token) {
        alert("Please login as admin.");
        window.location.href = "login.html";
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/admin/dashboard`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load dashboard data");
        }

        const data = await response.json();

        document.getElementById("totalProducts").textContent =
            data.totalProducts ?? 0;

        document.getElementById("totalUsers").textContent =
            data.totalUsers ?? 0;

        document.getElementById("totalOrders").textContent =
            data.totalOrders ?? 0;

        document.getElementById("totalSales").textContent =
            formatCurrency(data.totalSales ?? 0);

        displayRecentOrders(data.recentOrders ?? []);

    } catch (error) {

        console.error("Dashboard Error:", error);

    }
}


// Format Currency
function formatCurrency(amount) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(amount);

}


// Display Recent Orders
function displayRecentOrders(orders) {

    const table = document.getElementById("ordersTable");

    if (!table) return;

    table.innerHTML = "";

    if (orders.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="4">No orders available</td>
            </tr>
        `;

        return;
    }

    orders.forEach(order => {

        const row = document.createElement("tr");

        const values = [
            order.id,
            order.customerName,
            formatCurrency(order.amount),
            order.status
        ];

        values.forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value ?? "-";
            row.appendChild(cell);

        });

        table.appendChild(row);

    });

}


// Admin Logout
function adminLogout() {

    localStorage.removeItem("techstore_token");
    localStorage.removeItem("techstore_user");

    window.location.href = "login.html";

}


// Load dashboard when page opens
document.addEventListener("DOMContentLoaded", loadDashboard);
