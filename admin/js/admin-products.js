const PRODUCT_API = "/api/products";
const token = localStorage.getItem("techstore_token");
const productForm = document.getElementById("productForm");
const productTableBody = document.getElementById("productTableBody");
const totalProducts = document.getElementById("totalProducts");
const variantProduct = document.getElementById("variantProductId");
const productMessage = document.getElementById("productFormMessage");
const variantMessage = document.getElementById("variantFormMessage");
const productSubmit = document.getElementById("productSubmitButton");
const cancelEdit = document.getElementById("cancelProductEdit");
const initialVariantFields = document.getElementById("initialVariantFields");
let editingProductId = null;
let products = [];

function showMessage(element, message, success = false) {
    element.textContent = message;
    element.classList.toggle("success", success);
}

async function request(path, options = {}) {
    const headers = {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
    };
    const response = await fetch(`${PRODUCT_API}${path}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
}

function parseLines(value) {
    return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function parseSpecifications(value) {
    return parseLines(value).map(line => {
        const separator = line.indexOf(":");
        if (separator < 1 || separator === line.length - 1) {
            throw new Error("Write each specification as “Title: Value”.");
        }
        return {
            title: line.slice(0, separator).trim(),
            value: line.slice(separator + 1).trim()
        };
    });
}

function setProductForm(product = null) {
    editingProductId = product?.id ?? null;
    productForm.elements.productName.value = product?.name || "";
    productForm.elements.productCategory.value = product?.category || "";
    productForm.elements.productDescription.value = product?.description || "";
    productForm.elements.productSourceUrl.value = product?.sourceUrl || "";
    productForm.elements.productImageUrl.value = product?.imageUrl || "";
    productForm.elements.productImages.value = Array.isArray(product?.images)
        ? product.images.filter(image => image !== product.imageUrl).join("\n")
        : "";
    productForm.elements.productSpecifications.value = Array.isArray(product?.specifications)
        ? product.specifications.map(item => `${item.title}: ${item.value}`).join("\n")
        : "";
    productForm.elements.productVariantLabel.value = "";
    productForm.elements.productColour.value = "";
    productForm.elements.productStorage.value = "";
    productForm.elements.productPrice.value = "";
    productForm.elements.productStock.value = "";
    productForm.elements.productSourceUrl.required = !product;
    initialVariantFields.hidden = Boolean(product);
    productSubmit.textContent = product ? "Save product" : "Add product";
    document.querySelector(".content-section h2").textContent = product ? "Edit Product" : "Add New Product";
    cancelEdit.hidden = !product;
    showMessage(productMessage, "");
}

function productPrice(product) {
    const prices = (product.variants || [])
        .filter(variant => variant.isActive !== false && variant.price != null)
        .map(variant => Number(variant.price))
        .filter(Number.isFinite);
    return prices.length ? `From ${new Intl.NumberFormat("en-IN", {
        style: "currency", currency: "INR", maximumFractionDigits: 2
    }).format(Math.min(...prices))}` : "Not confirmed";
}

function productStock(product) {
    const variants = (product.variants || []).filter(variant => variant.isActive !== false);
    if (!variants.length || variants.some(variant => variant.stock == null)) return "Not confirmed";
    return variants.reduce((total, variant) => total + Number(variant.stock), 0);
}

function textCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value == null ? "" : String(value);
    row.appendChild(cell);
    return cell;
}

function button(label, action, disabled = false) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.disabled = disabled;
    element.addEventListener("click", action);
    return element;
}

async function updateProductStatus(product) {
    try {
        await request(`/${product.id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ isActive: !product.isActive })
        });
        await loadProducts();
    } catch (error) {
        showMessage(productMessage, `Product status could not be updated: ${error.message}`);
    }
}

async function saveVariant(product, variant, fields) {
    try {
        await request(`/${product.id}/variants/${variant.id}`, {
            method: "PUT",
            body: JSON.stringify({
                label: fields.label.value.trim(),
                colour: fields.colour.value.trim() || null,
                storage: fields.storage.value.trim() || null,
                price: fields.price.value.trim() || null
            })
        });
        await loadProducts();
        showMessage(productMessage, "Variant details saved.", true);
    } catch (error) {
        showMessage(productMessage, `Variant could not be updated: ${error.message}`);
    }
}

async function saveStock(product, variant, input) {
    try {
        const quantity = input.value.trim() === "" ? null : Number(input.value);
        await request(`/${product.id}/variants/${variant.id}/stock`, {
            method: "PATCH",
            body: JSON.stringify({ quantity })
        });
        await loadProducts();
        showMessage(productMessage, "Stock updated.", true);
    } catch (error) {
        showMessage(productMessage, `Stock could not be updated: ${error.message}`);
    }
}

async function toggleVariant(product, variant) {
    try {
        await request(`/${product.id}/variants/${variant.id}`, {
            method: "PUT",
            body: JSON.stringify({ isActive: !variant.isActive })
        });
        await loadProducts();
    } catch (error) {
        showMessage(productMessage, `Variant status could not be updated: ${error.message}`);
    }
}

function renderVariant(product, variant) {
    const row = document.createElement("tr");
    row.className = "product-variant-row";
    textCell(row, `↳ ${variant.id}`);

    const details = textCell(row, "");
    const label = document.createElement("input");
    label.type = "text";
    label.maxLength = 160;
    label.value = variant.label || "";
    label.setAttribute("aria-label", `${product.name} variant label`);
    const colour = document.createElement("input");
    colour.type = "text";
    colour.maxLength = 80;
    colour.value = variant.colour || "";
    colour.placeholder = "Colour / finish";
    colour.setAttribute("aria-label", `${product.name} variant colour`);
    const storage = document.createElement("input");
    storage.type = "text";
    storage.maxLength = 80;
    storage.value = variant.storage || "";
    storage.placeholder = "Storage / capacity";
    storage.setAttribute("aria-label", `${product.name} variant storage`);
    details.append(label, colour, storage);

    const priceCell = textCell(row, "");
    const price = document.createElement("input");
    price.type = "number";
    price.min = "0.01";
    price.max = "9999999999.99";
    price.step = "0.01";
    price.value = variant.price ?? "";
    price.placeholder = "Unconfirmed";
    price.setAttribute("aria-label", `${product.name} variant price`);
    priceCell.appendChild(price);

    textCell(row, "");
    const stockCell = textCell(row, "");
    const stock = document.createElement("input");
    stock.type = "number";
    stock.min = "0";
    stock.max = "2147483647";
    stock.step = "1";
    stock.value = variant.stock ?? "";
    stock.placeholder = "Unconfirmed";
    stock.setAttribute("aria-label", `${product.name} variant stock`);
    stockCell.appendChild(stock);

    const actions = textCell(row, "");
    actions.append(
        button("Save variant", () => saveVariant(product, variant, { label, colour, storage, price })),
        button("Save stock", () => saveStock(product, variant, stock)),
        button(variant.isActive ? "Deactivate" : "Reactivate", () => toggleVariant(product, variant))
    );
    productTableBody.appendChild(row);
}

function renderProduct(product) {
    const row = document.createElement("tr");
    textCell(row, product.id);
    textCell(row, `${product.name}${product.isActive ? "" : " (archived)"}`);
    textCell(row, productPrice(product));
    textCell(row, product.category);
    textCell(row, productStock(product));
    const actions = textCell(row, "");
    actions.append(
        button("Edit", () => setProductForm(product)),
        button(product.isActive ? "Archive" : "Reactivate", () => updateProductStatus(product))
    );
    productTableBody.appendChild(row);
    (product.variants || []).forEach(variant => renderVariant(product, variant));
}

async function loadProducts() {
    productTableBody.replaceChildren();
    const loading = document.createElement("tr");
    textCell(loading, "Loading products…").colSpan = 6;
    productTableBody.appendChild(loading);
    try {
        const data = await request("/admin");
        if (!Array.isArray(data.products)) throw new Error("Product service returned an invalid product list.");
        products = data.products;
        totalProducts.textContent = String(products.length);
        variantProduct.replaceChildren(new Option("Choose a product", ""));
        products.filter(product => product.isActive).forEach(product => {
            variantProduct.add(new Option(product.name, String(product.id)));
        });
        productTableBody.replaceChildren();
        if (!products.length) {
            const empty = document.createElement("tr");
            textCell(empty, "No products found.").colSpan = 6;
            productTableBody.appendChild(empty);
            return;
        }
        products.forEach(renderProduct);
    } catch (error) {
        productTableBody.replaceChildren();
        const failure = document.createElement("tr");
        textCell(failure, `Unable to load products: ${error.message}`).colSpan = 6;
        productTableBody.appendChild(failure);
        console.error("Product list request failed:", error);
    }
}

productForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!productForm.reportValidity()) return;
    let specifications;
    try {
        specifications = parseSpecifications(productForm.elements.productSpecifications.value);
    } catch (error) {
        showMessage(productMessage, error.message);
        return;
    }
    const wasEditing = Boolean(editingProductId);
    const product = {
        name: productForm.elements.productName.value.trim(),
        category: productForm.elements.productCategory.value.trim(),
        description: productForm.elements.productDescription.value.trim(),
        imageUrl: productForm.elements.productImageUrl.value.trim() || null,
        images: parseLines(productForm.elements.productImages.value),
        specifications
    };
    const sourceUrl = productForm.elements.productSourceUrl.value.trim();
    if (sourceUrl) product.sourceUrl = sourceUrl;
    if (!editingProductId) {
        product.variants = [{
            label: productForm.elements.productVariantLabel.value.trim(),
            colour: productForm.elements.productColour.value.trim() || null,
            storage: productForm.elements.productStorage.value.trim() || null,
            price: productForm.elements.productPrice.value.trim() || null,
            stock: productForm.elements.productStock.value.trim() || null
        }];
    }
    productSubmit.disabled = true;
    showMessage(productMessage, "");
    try {
        await request(wasEditing ? `/${editingProductId}` : "", {
            method: wasEditing ? "PUT" : "POST",
            body: JSON.stringify(product)
        });
        setProductForm();
        showMessage(productMessage, wasEditing ? "Product updated." : "Product created.", true);
        await loadProducts();
    } catch (error) {
        showMessage(productMessage, `Product could not be saved: ${error.message}`);
        console.error("Product save failed:", error);
    } finally {
        productSubmit.disabled = false;
    }
});

document.getElementById("variantForm").addEventListener("submit", async event => {
    event.preventDefault();
    const productId = Number(variantProduct.value);
    if (!Number.isSafeInteger(productId) || productId < 1) {
        showMessage(variantMessage, "Choose a product first.");
        return;
    }
    const payload = {
        label: document.getElementById("variantLabel").value.trim(),
        colour: document.getElementById("variantColour").value.trim() || null,
        storage: document.getElementById("variantStorage").value.trim() || null,
        price: document.getElementById("variantPrice").value.trim() || null,
        stock: document.getElementById("variantStock").value.trim() || null
    };
    const submit = event.currentTarget.querySelector('[type="submit"]');
    submit.disabled = true;
    showMessage(variantMessage, "");
    try {
        await request(`/${productId}/variants`, {
            method: "POST",
            body: JSON.stringify(payload)
        });
        event.currentTarget.reset();
        await loadProducts();
        showMessage(variantMessage, "Variant created.", true);
    } catch (error) {
        showMessage(variantMessage, `Variant could not be added: ${error.message}`);
        console.error("Variant creation failed:", error);
    } finally {
        submit.disabled = false;
    }
});

cancelEdit.addEventListener("click", () => setProductForm());

if (!token) {
    window.location.href = "login.html";
} else {
    loadProducts();
}
