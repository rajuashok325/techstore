(function () {
    const AUTH_API = "/api/auth";
    const message = document.getElementById("authMessage");

    document.querySelectorAll("[data-toggle-password]").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.togglePassword);
            if (!input) return;
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            button.textContent = show ? "Hide" : "Show";
            button.setAttribute("aria-label", show ? "Hide password" : "Show password");
        });
    });

    function setMessage(text, success = false) {
        if (!message) return;
        message.textContent = text;
        message.classList.toggle("success", success);
    }

    async function readResponse(response) {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
        return data;
    }

    function destinationAfterLogin() {
        const requested = new URLSearchParams(window.location.search).get("next");
        if (!requested) return "account.html";
        const destination = new URL(requested, window.location.href);
        const pageDirectory = window.location.pathname.slice(0, window.location.pathname.lastIndexOf("/") + 1);
        return destination.origin === window.location.origin &&
            destination.pathname.startsWith(pageDirectory) &&
            !destination.pathname.endsWith("login.html")
            ? destination.href
            : "account.html";
    }

    const loginForm = document.getElementById("loginForm");
    loginForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (!loginForm.reportValidity()) return;
        const submit = loginForm.querySelector('[type="submit"]');
        submit.disabled = true;
        submit.textContent = "Signing in…";
        setMessage("");

        try {
            const response = await fetch(`${AUTH_API}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: document.getElementById("email").value.trim(),
                    password: document.getElementById("password").value
                })
            });
            const data = await readResponse(response);
            if (!data.token || !data.user) throw new Error("The authentication service returned an incomplete response.");
            localStorage.setItem("techstore_token", data.token);
            localStorage.setItem("techstore_user", JSON.stringify(data.user));
            window.location.assign(destinationAfterLogin());
        } catch (error) {
            setMessage(error instanceof TypeError
                ? "Couldn't reach the authentication service. Check that the API gateway is running."
                : error.message);
            console.error("Login failed:", error);
        } finally {
            submit.disabled = false;
            submit.textContent = "Sign in";
        }
    });

    const registerForm = document.getElementById("registerForm");
    const password = document.getElementById("password");
    const meter = document.getElementById("passwordMeter");
    const strengthText = document.getElementById("passwordStrengthText");
    password?.addEventListener("input", () => {
        const value = password.value;
        const strength = [
            value.length >= 8,
            /[a-z]/.test(value) && /[A-Z]/.test(value),
            /\d/.test(value),
            /[^a-zA-Z0-9]/.test(value)
        ].filter(Boolean).length;
        meter?.setAttribute("data-strength", String(strength));
        if (strengthText) {
            strengthText.textContent = value.length < 8
                ? "Use at least 8 characters."
                : ["", "Add a mix of character types.", "Consider adding a number or symbol.", "Good password strength.", "Strong password."][strength];
        }
    });

    registerForm?.addEventListener("submit", async event => {
        event.preventDefault();
        if (!registerForm.reportValidity()) return;
        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const registerPassword = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        if (registerPassword !== confirmPassword) {
            setMessage("The passwords don't match.");
            document.getElementById("confirmPassword").focus();
            return;
        }

        const submit = registerForm.querySelector('[type="submit"]');
        submit.disabled = true;
        submit.textContent = "Creating account…";
        setMessage("");

        try {
            const response = await fetch(`${AUTH_API}/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password: registerPassword })
            });
            await readResponse(response);
            window.location.assign("login.html?registered=1");
        } catch (error) {
            setMessage(error instanceof TypeError
                ? "Couldn't reach the authentication service. Check that the API gateway is running."
                : error.message);
            console.error("Registration failed:", error);
        } finally {
            submit.disabled = false;
            submit.textContent = "Create account";
        }
    });

    if (new URLSearchParams(window.location.search).has("registered") && message) {
        setMessage("Your account is ready. Sign in to continue.", true);
    }
})();
