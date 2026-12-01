
// TechStore Application

function getCart() {
    try {
        return JSON.parse(localStorage.getItem("techstore_cart")) || [];
    } catch (error) {
        console.error("Unable to read cart:", error);
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem("techstore_cart", JSON.stringify(cart));
}

function addToCart(productId, name, price, quantity = 1) {
    const cart = getCart();

    const existingProduct = cart.find(
        item => Number(item.productId) === Number(productId)
    );

    const safePrice =
        Number.isFinite(Number(price)) && price !== null && Number(price) > 0
            ? Number(price)
            : null;

    if (existingProduct) {
        existingProduct.quantity += quantity;

        // Update price if a valid price is supplied later.
        if (safePrice !== null) {
            existingProduct.price = safePrice;
        }
    } else {
        cart.push({
            productId: Number(productId),
            name: name,
            price: safePrice,
            quantity: quantity
        });
    }

    saveCart(cart);
    alert(name + " added to your cart successfully!");
}

function getCartCount() {
    return getCart().reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );
}

function getCartTotal() {
    return getCart().reduce((total, item) => {
        if (item.price === null || item.price === undefined) {
            return total;
        }

        return total + Number(item.price) * Number(item.quantity || 0);
    }, 0);
}

function hasPendingPrices() {
    return getCart().some(
        item => item.price === null || item.price === undefined
    );
}

function formatPrice(price) {
    if (price === null || price === undefined || !Number.isFinite(Number(price))) {
        return "Price to be updated";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(Number(price));
}

document.addEventListener("DOMContentLoaded", function () {
    console.log("TechStore Frontend Loaded Successfully");

    const cartLinks = document.querySelectorAll('a[href="cart.html"]');

    cartLinks.forEach(link => {
        const count = getCartCount();
        if (count > 0) {
            link.textContent = `Cart (${count})`;
        }
    });
});
