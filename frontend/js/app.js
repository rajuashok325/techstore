// Shared TechStore shell and shopping-bag client.
(function () {
    const GUEST_CART_KEY = "techstore_guest_cart";
    const AI_ASSISTANT_ENABLED = false;
    let authenticatedCart = [];
    let authenticatedTotals = { subtotal: null, deliveryFee: null, total: null };
    let cartSyncError = "";
    let chatHistory = [];

    const categories = [
        ["Store", "products.html"],
        ["iPhone", "products.html?category=iPhone"],
        ["Mac", "products.html?category=Mac"],
        ["iPad", "products.html?category=iPad"],
        ["Watch", "products.html?category=Apple%20Watch"],
        ["AirPods", "products.html?category=AirPods"],
        ["Accessories", "products.html?category=Accessories"]
    ];
    const icons = {
        search: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7" stroke="currentColor" stroke-width="1.5"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
        bag: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.2 6.5h11.6l.8 10H3.4l.8-10Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'
    };

    function renderShell() {
        const headerMount = document.querySelector("[data-site-header]");
        if (headerMount) {
            headerMount.outerHTML = `
                <a class="skip-link" href="#main">Skip to content</a>
                <header class="site-header">
                    <nav class="navbar" aria-label="Main navigation">
                        <div class="navbar-start">
                            <button class="menu-toggle" type="button" aria-expanded="false" aria-label="Open menu">
                                <span aria-hidden="true">☰</span>
                            </button>
                            <a class="logo" href="index.html" aria-label="TechStore home">
                                <span class="logo-mark" aria-hidden="true">T</span><span>TechStore</span>
                            </a>
                        </div>
                        <div class="nav-links">
                            ${categories.map(([label, href]) => `<a href="${href}">${label}</a>`).join("")}
                            <a href="account.html">Account</a>
                        </div>
                        <div class="nav-tools">
                            <button class="nav-action search-toggle" type="button" aria-label="Search" aria-expanded="false">${icons.search}</button>
                            <a class="nav-action bag-link" href="cart.html" aria-label="Shopping bag">
                                ${icons.bag}<span class="bag-count" hidden>0</span>
                            </a>
                        </div>
                    </nav>
                    <div class="header-search" id="headerSearch">
                        <form role="search" action="products.html">
                            <label class="sr-only" for="siteSearch">Search the catalogue</label>
                            <input id="siteSearch" name="q" type="search" placeholder="Search products" autocomplete="off">
                            <button type="submit">Search</button>
                        </form>
                    </div>
                </header>`;
        }

        const footerMount = document.querySelector("[data-site-footer]");
        if (footerMount) {
            footerMount.outerHTML = `
                <footer class="site-footer">
                    <div class="footer-inner">
                        <div class="footer-top">
                            <a class="footer-brand" href="index.html">TechStore</a>
                            <nav class="footer-links" aria-label="Footer">
                                <a href="products.html">Shop all</a>
                                <a href="account.html">Your account</a>
                                <a href="cart.html">Shopping bag</a>
                                <a href="https://www.apple.com/" target="_blank" rel="noopener noreferrer">Apple product information</a>
                            </nav>
                        </div>
                        <p class="footer-note">Product information and imagery are sourced from Apple. TechStore prices, stock and order processing depend on our connected store services.</p>
                        <div class="copyright">© ${new Date().getFullYear()} TechStore. Product names are the property of their respective owners.</div>
                    </div>
                </footer>`;
        }
    }

    function hasToken() {
        return Boolean(localStorage.getItem("techstore_token"));
    }

    function getGuestCart() {
        try {
            let stored = localStorage.getItem(GUEST_CART_KEY);
            if (stored === null) stored = localStorage.getItem("techstore_cart") || "[]";
            const value = JSON.parse(stored);
            if (Array.isArray(value)) return value;
            console.error("Guest bag data was invalid and has been ignored.");
            return [];
        } catch (error) {
            console.error("Unable to read guest bag:", error);
            return [];
        }
    }

    function getCart() {
        return hasToken() ? authenticatedCart : getGuestCart();
    }

    function emitCartChange() {
        updateBagCount();
        window.dispatchEvent(new CustomEvent("techstore:cart-change", { detail: { cart: getCart() } }));
    }

    function saveGuestCart(cart) {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
        emitCartChange();
    }

    async function apiRequest(path, options = {}) {
        const token = localStorage.getItem("techstore_token");
        const headers = { ...(options.headers || {}) };
        if (token) headers.Authorization = `Bearer ${token}`;
        if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
        const response = await fetch(path, { ...options, headers });
        const contentType = response.headers.get("content-type") || "";
        if (!/application\/(?:[\w.-]+\+)?json/i.test(contentType)) {
            if (response.status === 404 && contentType.toLowerCase().includes("text/html")) {
                throw new Error(`No API route is serving ${path}. The static preview does not provide catalogue data; route this request through the Product Service/API gateway.`);
            }
            throw new Error(`The API returned a non-JSON response (HTTP ${response.status}) for ${path}.`);
        }
        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error(`The API returned invalid JSON (HTTP ${response.status}) for ${path}.`);
        }
        if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
        return data;
    }

    function setAuthenticatedCart(cart) {
        authenticatedCart = Array.isArray(cart?.items) ? cart.items : [];
        authenticatedTotals = {
            subtotal: cart?.subtotal ?? null,
            deliveryFee: cart?.deliveryFee ?? null,
            total: cart?.total ?? null
        };
        cartSyncError = "";
        emitCartChange();
        return authenticatedCart;
    }

    async function refreshCart() {
        if (!hasToken()) {
            authenticatedCart = [];
            emitCartChange();
            return getGuestCart();
        }

        const guestCart = getGuestCart();
        const unmerged = [];
        const errors = [];
        for (const item of guestCart) {
            if (!item.variantId) {
                unmerged.push(item);
                errors.push(`${item.name}: no verified variant is available`);
                continue;
            }
            try {
                await apiRequest("/api/cart/items", {
                    method: "POST",
                    body: JSON.stringify({ variantId: Number(item.variantId), quantity: Number(item.quantity) })
                });
            } catch (error) {
                unmerged.push(item);
                errors.push(`${item.name}: ${error.message}`);
            }
        }
        if (guestCart.length) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(unmerged));
        cartSyncError = errors.join("; ");
        const data = await apiRequest("/api/cart");
        authenticatedCart = Array.isArray(data.cart?.items) ? data.cart.items : [];
        authenticatedTotals = {
            subtotal: data.cart?.subtotal ?? null,
            deliveryFee: data.cart?.deliveryFee ?? null,
            total: data.cart?.total ?? null
        };
        emitCartChange();
        const cart = authenticatedCart;
        return cart;
    }

    async function addToCart(product, quantity = 1, variant = {}) {
        const variantId = Number(variant.variantId);
        const requestedQuantity = Number(quantity);
        if (!Number.isSafeInteger(variantId) || variantId < 1) {
            throw new Error("Choose a verified product variant before adding it to your bag.");
        }
        if (!Number.isSafeInteger(requestedQuantity) || requestedQuantity < 1 || requestedQuantity > 99) {
            throw new Error("Choose a quantity from 1 to 99.");
        }
        if (hasToken()) {
            const data = await apiRequest("/api/cart/items", {
                method: "POST",
                body: JSON.stringify({ variantId, quantity: requestedQuantity })
            });
            return setAuthenticatedCart(data.cart);
        }

        const stock = Number(variant.stock);
        const price = Number(variant.price);
        if (variant.availability !== "in_stock" || variant.price == null || !Number.isFinite(price) || price < 0 ||
            !Number.isSafeInteger(stock) || stock < 1) {
            throw new Error("This variant cannot be added until its price and stock are confirmed.");
        }
        const cart = getGuestCart();
        const colour = variant.colour || "";
        const storage = variant.storage || "";
        const existing = cart.find(item =>
            Number(item.variantId) === variantId && item.colour === colour && item.storage === storage
        );
        if (Number(existing?.quantity || 0) + requestedQuantity > stock) {
            throw new Error("The requested quantity exceeds the available stock.");
        }
        if (existing) existing.quantity += requestedQuantity;
        else cart.push({
            productId: Number(product.id),
            variantId,
            name: product.name,
            category: product.category,
            image: product.image,
            price,
            quantity: requestedQuantity,
            colour,
            storage,
            availableStock: stock,
            availability: variant.availability
        });
        saveGuestCart(cart);
        return cart;
    }

    async function updateCartItem(item, index, quantity) {
        const requestedQuantity = Number(quantity);
        if (!Number.isSafeInteger(requestedQuantity) || requestedQuantity < 1 || requestedQuantity > 99) {
            throw new Error("Choose a quantity from 1 to 99.");
        }
        if (hasToken()) {
            const data = await apiRequest(`/api/cart/items/${Number(item.cartItemId)}`, {
                method: "PUT",
                body: JSON.stringify({ quantity: requestedQuantity })
            });
            return setAuthenticatedCart(data.cart);
        }
        const cart = getGuestCart();
        if (!cart[index]) throw new Error("That bag item is no longer available.");
        const stock = Number(cart[index].availableStock);
        if (cart[index].availability !== "in_stock" || cart[index].availableStock == null ||
            !Number.isSafeInteger(stock) || requestedQuantity > stock) {
            throw new Error("The requested quantity exceeds confirmed stock.");
        }
        cart[index].quantity = requestedQuantity;
        saveGuestCart(cart);
        return cart;
    }

    async function removeCartItem(item, index) {
        if (hasToken()) {
            const data = await apiRequest(`/api/cart/items/${Number(item.cartItemId)}`, { method: "DELETE" });
            return setAuthenticatedCart(data.cart);
        }
        const cart = getGuestCart();
        if (!cart[index]) throw new Error("That bag item is no longer available.");
        cart.splice(index, 1);
        saveGuestCart(cart);
        return cart;
    }

    async function clearCart() {
        if (hasToken()) {
            const data = await apiRequest("/api/cart", { method: "DELETE" });
            return setAuthenticatedCart(data.cart);
        }
        saveGuestCart([]);
        return [];
    }

    function updateBagCount() {
        const count = getCart().reduce((total, item) => total + Math.max(0, Number(item.quantity) || 0), 0);
        document.querySelectorAll(".bag-count").forEach(element => {
            element.textContent = String(count);
            element.hidden = count === 0;
        });
        document.querySelectorAll(".bag-link").forEach(link => {
            link.setAttribute("aria-label", count ? `Shopping bag, ${count} items` : "Shopping bag");
        });
    }

    function formatPrice(price) {
        if (price === null || price === undefined || !Number.isFinite(Number(price)) || Number(price) < 0) {
            return "Price not confirmed";
        }
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(Number(price));
    }

    function bindShell() {
        const menuToggle = document.querySelector(".menu-toggle");
        const navLinks = document.querySelector(".nav-links");
        menuToggle?.addEventListener("click", () => {
            const open = menuToggle.getAttribute("aria-expanded") !== "true";
            menuToggle.setAttribute("aria-expanded", String(open));
            menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
            navLinks?.classList.toggle("is-open", open);
            document.body.classList.toggle("menu-open", open);
        });

        const searchToggle = document.querySelector(".search-toggle");
        const searchPanel = document.getElementById("headerSearch");
        searchToggle?.addEventListener("click", () => {
            const open = !searchPanel?.classList.contains("is-open");
            searchPanel?.classList.toggle("is-open", open);
            searchToggle.setAttribute("aria-expanded", String(open));
            if (open) document.getElementById("siteSearch")?.focus();
        });

        const current = new URL(window.location.href);
        document.querySelectorAll(".nav-links a").forEach(link => {
            if (new URL(link.href, window.location.href).pathname === current.pathname &&
                !link.href.includes("?")) link.setAttribute("aria-current", "page");
        });

        if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.12 });
            document.querySelectorAll(".reveal").forEach(element => observer.observe(element));
        } else {
            document.querySelectorAll(".reveal").forEach(element => element.classList.add("is-visible"));
        }

        if (AI_ASSISTANT_ENABLED) bindAssistant();
    }

    function bindAssistant() {
        const toggle = document.createElement("button");
        toggle.className = "assistant-toggle";
        toggle.type = "button";
        toggle.textContent = "Ask TechStore";
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", "assistantPanel");

        const panel = document.createElement("section");
        panel.className = "assistant-panel";
        panel.id = "assistantPanel";
        panel.hidden = true;
        panel.setAttribute("aria-label", "TechStore shopping assistant");

        const heading = document.createElement("div");
        heading.className = "assistant-heading";
        const title = document.createElement("h2");
        title.textContent = "Shopping assistant";
        const close = document.createElement("button");
        close.type = "button";
        close.className = "assistant-close";
        close.textContent = "Close";
        close.setAttribute("aria-label", "Close shopping assistant");
        heading.append(title, close);

        const messages = document.createElement("div");
        messages.className = "assistant-messages";
        messages.setAttribute("aria-live", "polite");
        const welcome = document.createElement("p");
        welcome.className = "assistant-message assistant-response";
        welcome.textContent = "Ask about products or tell me what you're looking for. I'll use TechStore's current catalogue.";
        messages.appendChild(welcome);

        const form = document.createElement("form");
        form.className = "assistant-form";
        const input = document.createElement("input");
        input.type = "text";
        input.name = "message";
        input.maxLength = 1000;
        input.placeholder = "What can I help you find?";
        input.setAttribute("aria-label", "Message the shopping assistant");
        input.required = true;
        const send = document.createElement("button");
        send.type = "submit";
        send.className = "button";
        send.textContent = "Send";
        const recommend = document.createElement("button");
        recommend.type = "button";
        recommend.className = "text-link assistant-recommend";
        recommend.textContent = "Suggest products";
        form.append(input, send, recommend);
        panel.append(heading, messages, form);
        document.body.append(toggle, panel);

        function addMessage(text, isUser = false) {
            const message = document.createElement("p");
            message.className = `assistant-message ${isUser ? "assistant-user" : "assistant-response"}`;
            message.textContent = text;
            messages.appendChild(message);
            messages.scrollTop = messages.scrollHeight;
        }

        async function sendAssistantRequest(endpoint) {
            const text = input.value.trim();
            if (!text) {
                input.focus();
                return;
            }
            addMessage(text, true);
            send.disabled = true;
            recommend.disabled = true;
            try {
                if (endpoint === "/api/ai/recommendations") {
                    const data = await apiRequest(endpoint, {
                        method: "POST",
                        body: JSON.stringify({ requirements: text })
                    });
                    const summary = data.recommendations.map(item =>
                        `${item.product.name}: ${item.reason}`
                    ).join("\n");
                    addMessage(summary || "No suitable products were returned from the current catalogue.");
                } else {
                    const data = await apiRequest(endpoint, {
                        method: "POST",
                        body: JSON.stringify({ message: text, history: chatHistory })
                    });
                    if (typeof data.answer !== "string") throw new Error("The assistant returned an invalid response.");
                    chatHistory = [
                        ...chatHistory,
                        { role: "user", content: text },
                        { role: "assistant", content: data.answer }
                    ].slice(-6);
                    addMessage(data.answer);
                }
                input.value = "";
            } catch (error) {
                addMessage(`Assistant unavailable: ${error.message}`);
                console.error("AI shopping request failed:", error);
            } finally {
                send.disabled = false;
                recommend.disabled = false;
                input.focus();
            }
        }

        form.addEventListener("submit", event => {
            event.preventDefault();
            sendAssistantRequest("/api/ai/chat");
        });
        recommend.addEventListener("click", () => sendAssistantRequest("/api/ai/recommendations"));
        toggle.addEventListener("click", () => {
            const open = panel.hidden;
            panel.hidden = !open;
            toggle.setAttribute("aria-expanded", String(open));
            if (open) input.focus();
        });
        close.addEventListener("click", () => {
            panel.hidden = true;
            toggle.setAttribute("aria-expanded", "false");
            toggle.focus();
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderShell();
        bindShell();
        updateBagCount();
        if (hasToken()) {
            window.TECHSTORE_CART_REFRESH = refreshCart().catch(error => {
                cartSyncError = error.message;
                console.error("Authenticated bag could not be refreshed:", error);
                window.dispatchEvent(new CustomEvent("techstore:cart-error", { detail: { message: error.message } }));
                return [];
            });
        }
    });

    window.getCart = getCart;
    window.saveCart = saveGuestCart;
    window.refreshCart = refreshCart;
    window.addToCart = addToCart;
    window.updateCartItem = updateCartItem;
    window.removeCartItem = removeCartItem;
    window.clearCart = clearCart;
    window.apiRequest = apiRequest;
    window.getCartCount = () => getCart().reduce((total, item) => total + Math.max(0, Number(item.quantity) || 0), 0);
    window.getCartTotal = () => getCart().reduce((total, item) =>
        item.price == null ? total : total + Number(item.price) * Number(item.quantity || 0), 0);
    window.getCartTotals = () => hasToken()
        ? authenticatedTotals
        : { subtotal: getCart().some(item => item.price == null) ? null : window.getCartTotal(), deliveryFee: null, total: null };
    window.hasPendingPrices = () => getCart().some(item =>
        item.price == null || (item.availability && item.availability !== "in_stock"));
    window.getCartSyncError = () => cartSyncError;
    window.formatPrice = formatPrice;
})();
