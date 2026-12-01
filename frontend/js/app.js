
// TechStore Application

// Get cart from browser local storage
function getCart() {
    return JSON.parse(localStorage.getItem("techstore_cart")) || [];
}

// Save cart to browser local storage
function saveCart(cart) {
    localStorage.setItem("techstore_cart", JSON.stringify(cart));
}

// Add product to cart
function addToCart(productId, name, price) {

    let cart = getCart();

    let existingProduct = cart.find(
        item => item.productId === productId
    );

    if (existingProduct) {
        existingProduct.quantity += 1;
    } else {
        cart.push({
            productId: productId,
            name: name,
            price: price,
            quantity: 1
        });
    }

    saveCart(cart);

    alert(name + " added to your cart successfully!");
}

// Get total cart items
function getCartCount() {

    let cart = getCart();

    return cart.reduce(
        (total, item) => total + item.quantity,
        0
    );
}

// Calculate total cart price
function getCartTotal() {

    let cart = getCart();

    return cart.reduce(
        (total, item) => total + item.price * item.quantity,
        0
    );
}

// Format price in Indian currency
function formatPrice(price) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(price);
}

// Display welcome message
document.addEventListener("DOMContentLoaded", function () {

    console.log("TechStore Frontend Loaded Successfully");

});
