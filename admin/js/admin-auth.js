
const ADMIN_AUTH_API = "http://localhost:3001/api/auth";

const loginForm = document.getElementById("adminLoginForm");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch(`${ADMIN_AUTH_API}/admin/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Login failed");
            return;
        }

        if (!data.user || data.user.role !== "admin") {
            alert("Admin access only!");
            return;
        }

        localStorage.setItem("techstore_token", data.token);
        localStorage.setItem(
            "techstore_user",
            JSON.stringify(data.user)
        );

        alert("Admin login successful!");
        window.location.href = "index.html";

    } catch (error) {
        console.error(error);
        alert("Backend connection failed!");
    }
});
