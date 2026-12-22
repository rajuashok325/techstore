
const PRODUCT_API = "/api";
const token = localStorage.getItem("techstore_token");

const productForm = document.getElementById("productForm");
const productTableBody = document.getElementById("productTableBody");
const totalProducts = document.getElementById("totalProducts");

// Load all products
async function loadProducts() {
    try {
        const response = await fetch(`${PRODUCT_API}/products`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to load products");
        }

        const data = await response.json();

        const products = Array.isArray(data) ? data : data.products || [];

        totalProducts.textContent = products.length;

        productTableBody.innerHTML = "";

        if (products.length === 0) {
            productTableBody.innerHTML =
                `<tr><td colspan="6">No products found</td></tr>`;
            return;
        }

        products.forEach(product => {
            const row = document.createElement("tr");

            const values = [
                product.id,
                product.name,
                product.price == null ? "Not confirmed" : `₹${Number(product.price).toLocaleString("en-IN")}`,
                product.category,
                product.stock == null ? "Not confirmed" : product.stock
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "";
                row.appendChild(cell);
            });

            const actionCell = document.createElement("td");
            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";
            deleteButton.type = "button";
            deleteButton.addEventListener("click", () => {
                deleteProduct(product.id);
            });

            actionCell.appendChild(deleteButton);
            row.appendChild(actionCell);

            productTableBody.appendChild(row);
        });

    } catch (error) {
        console.error(error);
        productTableBody.innerHTML =
            `<tr><td colspan="6">Unable to load products. Check backend connection.</td></tr>`;
    }
}

// Add new product
productForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const product = {
        name: document.getElementById("productName").value.trim(),
        price: Number(document.getElementById("productPrice").value),
        category: document.getElementById("productCategory").value.trim(),
        stock: Number(document.getElementById("productStock").value),
        description: document.getElementById("productDescription").value.trim()
    };

    try {
        const response = await fetch(`${PRODUCT_API}/products`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(product)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Product addition failed");
        }

        alert("Product added successfully!");
        productForm.reset();
        loadProducts();

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
});

// Delete product
async function deleteProduct(productId) {
    if (!confirm("Are you sure you want to delete this product?")) {
        return;
    }

    try {
        const response = await fetch(
            `${PRODUCT_API}/products/${productId}`,
            {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Product deletion failed");
        }

        alert("Product deleted successfully!");
        loadProducts();

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

// Initial load
if (!token) {
    window.location.href = "login.html";
} else {
    loadProducts();
}
