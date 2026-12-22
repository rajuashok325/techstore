(function () {
    const AI_COMPARISON_ENABLED = false;
    const grid = document.getElementById("productGrid");
    const search = document.getElementById("productSearch");
    const category = document.getElementById("categoryFilter");
    const sort = document.getElementById("sortFilter");
    const count = document.getElementById("productCount");
    const compareToolbar = document.getElementById("compareToolbar");
    const compareSelection = document.getElementById("compareSelection");
    const compareButton = document.getElementById("compareProducts");
    const comparison = document.getElementById("productComparison");
    if (!grid || !search || !category || !count) return;

    let activeController;
    let requestNumber = 0;
    const selectedProductIds = new Set();
    window.TECHSTORE_PRODUCTS = [];

    function updateCompareToolbar(message = "") {
        if (!AI_COMPARISON_ENABLED) return;
        compareToolbar.hidden = selectedProductIds.size === 0;
        compareSelection.textContent = message ||
            `${selectedProductIds.size} selected. Choose 2–4 products to compare.`;
        compareButton.disabled = selectedProductIds.size < 2 || selectedProductIds.size > 4;
    }

    function showFailure(error) {
        grid.replaceChildren();
        const message = document.createElement("p");
        message.className = "empty-state";
        message.textContent = `The catalogue could not be loaded: ${error.message}`;
        grid.appendChild(message);
        count.textContent = "Catalogue unavailable";
    }

    function render(products) {
        grid.replaceChildren();
        window.TECHSTORE_PRODUCTS = products;
        count.textContent = `${products.length} ${products.length === 1 ? "product" : "products"}`;
        if (!products.length) {
            const empty = document.createElement("p");
            empty.className = "empty-state";
            empty.textContent = "No products match your search. Try another name or category.";
            grid.appendChild(empty);
            return;
        }

        products.forEach((product, index) => {
            const card = document.createElement("article");
            card.className = "product-card reveal";
            card.style.transitionDelay = `${Math.min(index % 6, 5) * 35}ms`;

            const media = document.createElement("div");
            media.className = "product-card-media";
            if (product.imageUrl) {
                const image = document.createElement("img");
                image.src = product.imageUrl;
                image.alt = product.name;
                image.loading = "lazy";
                image.decoding = "async";
                image.addEventListener("error", () => {
                    image.hidden = true;
                    media.classList.add("image-unavailable");
                }, { once: true });
                media.appendChild(image);
            } else {
                media.classList.add("image-unavailable");
            }

            const label = document.createElement("p");
            label.className = "eyebrow";
            label.textContent = product.category;

            const title = document.createElement("h3");
            title.textContent = product.name;

            const description = document.createElement("p");
            description.className = "product-description";
            description.textContent = product.description;

            const price = document.createElement("p");
            price.className = "product-price";
            price.textContent = product.price == null
                ? "Price not confirmed"
                : `From ${window.formatPrice(product.price)}`;

            const stock = document.createElement("p");
            stock.className = "product-price";
            stock.textContent = product.availability === "in_stock"
                ? `${product.stock} available`
                : product.availability === "out_of_stock"
                    ? "Currently unavailable"
                    : "Availability not confirmed";

            const link = document.createElement("a");
            link.className = "button";
            link.href = `product.html?id=${encodeURIComponent(product.id)}`;
            link.textContent = "Explore";

            card.append(media, label, title, description, price, stock, link);
            if (AI_COMPARISON_ENABLED) {
                const compareLabel = document.createElement("label");
                compareLabel.className = "compare-select";
                const compareInput = document.createElement("input");
                compareInput.type = "checkbox";
                compareInput.checked = selectedProductIds.has(Number(product.id));
                compareInput.setAttribute("aria-label", `Compare ${product.name}`);
                compareInput.addEventListener("change", () => {
                    const id = Number(product.id);
                    if (compareInput.checked && selectedProductIds.size >= 4) {
                        compareInput.checked = false;
                        updateCompareToolbar("You can compare up to four products at a time.");
                        return;
                    }
                    if (compareInput.checked) selectedProductIds.add(id);
                    else selectedProductIds.delete(id);
                    comparison.hidden = true;
                    updateCompareToolbar();
                });
                compareLabel.append(compareInput, document.createTextNode("Compare"));
                card.appendChild(compareLabel);
            }
            grid.appendChild(card);
            requestAnimationFrame(() => card.classList.add("is-visible"));
        });
        updateCompareToolbar();
    }

    async function load() {
        const thisRequest = ++requestNumber;
        activeController?.abort();
        activeController = new AbortController();
        const params = new URLSearchParams();
        const query = search.value.trim();
        if (query) params.set("q", query);
        if (category.value !== "all") params.set("category", category.value);
        if (sort?.value) params.set("sort", sort.value);

        try {
            const data = await window.apiRequest(`/api/products${params.size ? `?${params}` : ""}`, {
                signal: activeController.signal
            });
            if (thisRequest !== requestNumber) return;
            if (!Array.isArray(data.products)) throw new Error("The product service returned an invalid catalogue.");
            render(data.products);
        } catch (error) {
            if (error.name === "AbortError" || thisRequest !== requestNumber) return;
            showFailure(error);
            console.error("Product catalogue request failed:", error);
        }
    }

    async function loadCategories() {
        try {
            const data = await window.apiRequest("/api/categories");
            if (!Array.isArray(data.categories)) throw new Error("The category service returned invalid data.");
            const selected = new URLSearchParams(window.location.search).get("category") || "all";
            category.replaceChildren(new Option("All categories", "all"));
            data.categories.forEach(item => {
                const option = new Option(item.name, item.name);
                category.add(option);
            });
            category.value = data.categories.some(item => item.name === selected) ? selected : "all";
        } catch (error) {
            console.error("Category list request failed:", error);
            throw error;
        }
    }

    const params = new URLSearchParams(window.location.search);
    search.value = params.get("q") || "";
    category.addEventListener("change", load);
    sort?.addEventListener("change", load);
    let timer;
    search.addEventListener("input", () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 180);
    });

    async function compareSelectedProducts() {
        if (selectedProductIds.size < 2 || selectedProductIds.size > 4) return;
        compareButton.disabled = true;
        compareButton.textContent = "Comparing…";
        comparison.hidden = false;
        comparison.replaceChildren();
        const loading = document.createElement("p");
        loading.textContent = "Comparing verified catalogue details…";
        comparison.appendChild(loading);
        try {
            const data = await window.apiRequest("/api/ai/compare", {
                method: "POST",
                body: JSON.stringify({ productIds: [...selectedProductIds] })
            });
            if (!Array.isArray(data.products) || typeof data.analysis !== "string") {
                throw new Error("The comparison service returned invalid data.");
            }
            comparison.replaceChildren();
            const heading = document.createElement("h2");
            heading.textContent = "A closer look";
            const productGrid = document.createElement("div");
            productGrid.className = "comparison-grid";
            data.products.forEach(product => {
                const card = document.createElement("article");
                card.className = "comparison-card";
                const name = document.createElement("h3");
                name.textContent = product.name;
                const categoryLabel = document.createElement("p");
                categoryLabel.className = "eyebrow";
                categoryLabel.textContent = product.category;
                const priceLabel = document.createElement("p");
                priceLabel.textContent = product.price == null
                    ? "Price not confirmed"
                    : `From ${window.formatPrice(product.price)}`;
                const specifications = document.createElement("ul");
                (Array.isArray(product.specifications) ? product.specifications : []).forEach(specification => {
                    const item = document.createElement("li");
                    item.textContent = `${specification.title || "Detail"}: ${specification.value || "Not confirmed"}`;
                    specifications.appendChild(item);
                });
                card.append(categoryLabel, name, priceLabel, specifications);
                if (product.sourceUrl) {
                    const source = document.createElement("a");
                    source.href = product.sourceUrl;
                    source.target = "_blank";
                    source.rel = "noopener noreferrer";
                    source.className = "text-link";
                    source.textContent = "Official product information";
                    card.appendChild(source);
                }
                productGrid.appendChild(card);
            });
            const summary = document.createElement("p");
            summary.className = "comparison-summary";
            summary.textContent = data.analysis;
            comparison.append(heading, productGrid, summary);
        } catch (error) {
            comparison.replaceChildren();
            const failure = document.createElement("p");
            failure.textContent = `Comparison is unavailable: ${error.message}`;
            comparison.appendChild(failure);
            console.error("Product comparison request failed:", error);
        } finally {
            compareButton.textContent = "Compare selected";
            updateCompareToolbar();
        }
    }

    if (AI_COMPARISON_ENABLED) {
        document.getElementById("clearComparison").addEventListener("click", () => {
            selectedProductIds.clear();
            grid.querySelectorAll(".compare-select input").forEach(input => { input.checked = false; });
            comparison.replaceChildren();
            comparison.hidden = true;
            updateCompareToolbar();
        });
        compareButton.addEventListener("click", compareSelectedProducts);
    }

    loadCategories().then(load).catch(showFailure);
})();
