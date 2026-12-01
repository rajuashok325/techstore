
const USER_API = "http://localhost:3002/api";
const token = localStorage.getItem("techstore_token");

const userTableBody = document.getElementById("userTableBody");
const totalUsers = document.getElementById("totalUsers");

async function loadUsers() {
    try {
        const response = await fetch(`${USER_API}/admin/users`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to fetch users");
        }

        const data = await response.json();
        const users = Array.isArray(data) ? data : data.users || [];

        totalUsers.textContent = users.length;
        userTableBody.innerHTML = "";

        if (users.length === 0) {
            userTableBody.innerHTML =
                `<tr><td colspan="6">No users found</td></tr>`;
            return;
        }

        users.forEach(user => {
            const row = document.createElement("tr");

            const values = [
                user.id,
                user.name,
                user.email,
                user.phone,
                user.role,
                user.created_at
                    ? new Date(user.created_at).toLocaleDateString("en-IN")
                    : "-"
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";
                row.appendChild(cell);
            });

            userTableBody.appendChild(row);
        });

    } catch (error) {
        console.error(error);
        userTableBody.innerHTML =
            `<tr><td colspan="6">Unable to load users</td></tr>`;
    }
}

if (!token) {
    window.location.href = "login.html";
} else {
    loadUsers();
}
