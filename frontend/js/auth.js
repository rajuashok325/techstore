
// TechStore Authentication

// Backend Authentication API URL
const AUTH_API = "http://localhost:3001/api/auth";

// Login Form
const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        try {

            const response = await fetch(`${AUTH_API}/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Login failed");
            }

            // Save authentication token
            localStorage.setItem("techstore_token", data.token);

            // Save customer details
            localStorage.setItem(
                "techstore_user",
                JSON.stringify(data.user)
            );

            alert("Login successful!");

            window.location.href = "index.html";

        } catch (error) {

            alert(error.message || "Unable to connect to authentication service.");

            console.error("Login Error:", error);

        }

    });

}


// Registration Form
const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        // Check password confirmation
        if (password !== confirmPassword) {
            alert("Passwords do not match!");
            return;
        }

        try {

            const response = await fetch(`${AUTH_API}/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    email: email,
                    phone: phone,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Registration failed");
            }

            alert("Account created successfully!");

            window.location.href = "login.html";

        } catch (error) {

            alert(error.message || "Unable to connect to authentication service.");

            console.error("Registration Error:", error);

        }

    });

}
