document.addEventListener("DOMContentLoaded", async () => {
    const token = localStorage.getItem("techstore_token");
    if (!token) {
        window.location.replace("login.html?next=account.html");
        return;
    }

    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileMessage = document.getElementById("profileMessage");
    const orderHistory = document.getElementById("orderHistory");
    const setMessage = (element, text, success = false) => {
        element.textContent = text;
        element.classList.toggle("success", success);
    };

    let storedUser = {};
    try {
        storedUser = JSON.parse(localStorage.getItem("techstore_user") || "{}");
    } catch (error) {
        console.error("Could not read the cached account label:", error);
    }
    document.getElementById("accountWelcome").textContent =
        storedUser.name ? `Hello, ${storedUser.name}.` : "Your account.";
    profileName.value = storedUser.name || "";
    profileEmail.value = storedUser.email || "";

    async function authorizedRequest(path, options = {}) {
        const response = await fetch(path, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });
        if (response.status === 204) return {};
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
        return data;
    }

    try {
        const data = await authorizedRequest("/api/users/profile");
        const user = data.user;
        profileName.value = user.name || "";
        profileEmail.value = user.email || storedUser.email || "";
        localStorage.setItem("techstore_user", JSON.stringify({
            ...storedUser,
            id: user.id,
            name: user.name,
            email: user.email || storedUser.email
        }));
        document.getElementById("accountWelcome").textContent = user.name
            ? `Hello, ${user.name}.`
            : "Your account.";
    } catch (error) {
        setMessage(profileMessage, `Profile service unavailable: ${error.message}. Showing sign-in details saved in this browser.`);
        console.error("Profile could not be loaded:", error);
    }

    try {
        const data = await authorizedRequest("/api/orders/my-orders");
        const orders = Array.isArray(data.orders) ? data.orders : [];
        orderHistory.replaceChildren();
        if (!orders.length) {
            const empty = document.createElement("p");
            empty.className = "account-empty";
            empty.textContent = "No orders to show yet.";
            orderHistory.appendChild(empty);
        } else {
            orders.forEach(order => {
                const card = document.createElement("article");
                card.className = "order-card";
                const top = document.createElement("div");
                top.className = "order-card-top";
                const orderLabel = document.createElement("span");
                orderLabel.textContent = `Order ${order.id}`;
                const status = document.createElement("span");
                status.className = "status-pill";
                status.textContent = order.status || "Status unavailable";
                top.append(orderLabel, status);
                const details = document.createElement("p");
                const quantity = Array.isArray(order.items)
                    ? order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
                    : 0;
                const date = order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "Date unavailable";
                details.textContent = `${quantity} ${quantity === 1 ? "item" : "items"} · ${date} · ${window.formatPrice(order.totalAmount)}`;
                const link = document.createElement("a");
                link.className = "text-link order-details-link";
                link.href = `order-confirmation.html?order=${encodeURIComponent(order.id)}`;
                link.textContent = "View order details";
                card.append(top, details, link);
                orderHistory.appendChild(card);
            });
        }
    } catch (error) {
        orderHistory.replaceChildren();
        const failure = document.createElement("p");
        failure.className = "account-empty";
        failure.textContent = `Order history could not be loaded: ${error.message}`;
        orderHistory.appendChild(failure);
        console.error("Order history could not be loaded:", error);
    }

    const addressList = document.getElementById("addressList");
    const addressForm = document.getElementById("addressForm");
    const addressId = document.getElementById("addressId");
    const addressMessage = document.getElementById("addressMessage");
    const addressInputs = {
        recipientName: document.getElementById("addressRecipient"),
        phone: document.getElementById("addressPhone"),
        streetAddress: document.getElementById("addressStreet"),
        city: document.getElementById("addressCity"),
        region: document.getElementById("addressRegion"),
        postalCode: document.getElementById("addressPostal"),
        country: document.getElementById("addressCountry")
    };

    async function loadAddresses() {
        addressList.replaceChildren();
        try {
            const data = await authorizedRequest("/api/users/addresses");
            if (!Array.isArray(data.addresses)) throw new Error("Address service returned invalid data.");
            if (!data.addresses.length) {
                const empty = document.createElement("p");
                empty.className = "account-empty";
                empty.textContent = "No saved addresses yet.";
                addressList.appendChild(empty);
                return;
            }
            data.addresses.forEach(address => {
                const card = document.createElement("article");
                card.className = "order-card";
                const title = document.createElement("div");
                title.className = "order-card-top";
                const recipient = document.createElement("span");
                recipient.textContent = address.recipientName;
                title.appendChild(recipient);
                if (address.isDefault) {
                    const badge = document.createElement("span");
                    badge.className = "status-pill";
                    badge.textContent = "Default";
                    title.appendChild(badge);
                }
                const details = document.createElement("p");
                details.textContent = [
                    address.streetAddress, address.city, address.region,
                    address.postalCode, address.country, address.phone
                ].filter(Boolean).join(", ");
                const actions = document.createElement("div");
                actions.className = "address-actions";
                const edit = document.createElement("button");
                edit.type = "button";
                edit.className = "remove-item";
                edit.textContent = "Edit";
                edit.addEventListener("click", () => {
                    addressId.value = address.id;
                    Object.entries(addressInputs).forEach(([key, input]) => {
                        input.value = address[key] || "";
                    });
                    document.getElementById("addressDefault").checked = Boolean(address.isDefault);
                    document.getElementById("addressFormTitle").textContent = "Edit address";
                    document.getElementById("cancelAddressEdit").hidden = false;
                    addressForm.scrollIntoView({ behavior: "smooth", block: "center" });
                    addressInputs.recipientName.focus();
                });
                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "remove-item";
                remove.textContent = "Remove";
                remove.addEventListener("click", async () => {
                    remove.disabled = true;
                    try {
                        await authorizedRequest(`/api/users/addresses/${address.id}`, { method: "DELETE" });
                        await loadAddresses();
                    } catch (error) {
                        setMessage(addressMessage, `Address could not be removed: ${error.message}`);
                        console.error("Address delete failed:", error);
                        remove.disabled = false;
                    }
                });
                actions.append(edit, remove);
                card.append(title, details, actions);
                addressList.appendChild(card);
            });
        } catch (error) {
            const failure = document.createElement("p");
            failure.className = "account-empty";
            failure.textContent = `Addresses could not be loaded: ${error.message}`;
            addressList.appendChild(failure);
            console.error("Address list could not be loaded:", error);
        }
    }

    function resetAddressForm() {
        addressForm.reset();
        addressId.value = "";
        document.getElementById("addressFormTitle").textContent = "Add an address";
        document.getElementById("cancelAddressEdit").hidden = true;
        setMessage(addressMessage, "");
    }

    document.getElementById("cancelAddressEdit").addEventListener("click", resetAddressForm);
    addressForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!addressForm.reportValidity()) return;
        const payload = Object.fromEntries(
            Object.entries(addressInputs).map(([key, input]) => [key, input.value.trim()])
        );
        payload.isDefault = document.getElementById("addressDefault").checked;
        const editingId = addressId.value;
        const submit = addressForm.querySelector('[type="submit"]');
        submit.disabled = true;
        setMessage(addressMessage, "");
        try {
            await authorizedRequest(
                editingId ? `/api/users/addresses/${editingId}` : "/api/users/addresses",
                {
                    method: editingId ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );
            resetAddressForm();
            await loadAddresses();
            setMessage(addressMessage, "Address saved.", true);
        } catch (error) {
            setMessage(addressMessage, `Address could not be saved: ${error.message}`);
            console.error("Address save failed:", error);
        } finally {
            submit.disabled = false;
        }
    });
    await loadAddresses();

    const editButton = document.getElementById("editProfileButton");
    const saveButton = document.getElementById("saveProfileButton");
    editButton.addEventListener("click", () => {
        profileName.disabled = false;
        profileName.focus();
        editButton.hidden = true;
        saveButton.hidden = false;
        setMessage(profileMessage, "");
    });

    document.getElementById("profileForm").addEventListener("submit", async event => {
        event.preventDefault();
        const name = profileName.value.trim();
        if (!name) {
            setMessage(profileMessage, "Please enter your name.");
            profileName.focus();
            return;
        }
        saveButton.disabled = true;
        saveButton.textContent = "Saving…";
        setMessage(profileMessage, "");
        try {
            const data = await authorizedRequest("/api/users/profile", {
                method: "PUT",
                body: JSON.stringify({ name })
            });
            const updatedUser = { ...storedUser, ...data.user, name };
            localStorage.setItem("techstore_user", JSON.stringify(updatedUser));
            profileName.value = name;
            profileName.disabled = true;
            document.getElementById("accountWelcome").textContent = `Hello, ${name}.`;
            editButton.hidden = false;
            saveButton.hidden = true;
            setMessage(profileMessage, "Profile updated.", true);
        } catch (error) {
            setMessage(profileMessage, `Profile could not be saved: ${error.message}`);
            console.error("Profile update failed:", error);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save changes";
        }
    });

    document.getElementById("logoutButton").addEventListener("click", () => {
        localStorage.removeItem("techstore_token");
        localStorage.removeItem("techstore_user");
        window.location.assign("index.html");
    });
});
