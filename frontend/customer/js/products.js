"use strict";
/* TOPAZ - Danh sach, tim kiem, loc va sap xep san pham. */
(function () {
    // Danh sach san pham cua trang hien tai.
    let PRODUCTS = [];

    // Quan ly yeu cau API.
    let currentRequest = 0;

    // Tong san pham va tong so trang do PostgreSQL tra ve.
    let totalProducts = 0;
    let totalPages = 1;
    const LABELS = {
        gender: "Giới tính",
        brand: "Thương hiệu",
        price: "Giá bán",
        seasons: "Mùa thích hợp",
        groups: "Nhóm hương",
        concentration: "Nồng độ",
        origin: "Xuất xứ"
    };
    const PRICE_OPTIONS = [
        {value:"under-2",label:"Dưới 2 triệu",min:0,max:2000000},
        {value:"2-4",label:"2 – dưới 4 triệu",min:2000000,max:4000000},
        {value:"4-6",label:"4 – dưới 6 triệu",min:4000000,max:6000000},
        {value:"over-6",label:"Từ 6 triệu",min:6000000,max:Infinity}
    ];
    const OPTIONS = {
        gender: [
        { value: "nam", label: "Nam" },
        { value: "nu", label: "Nữ" },
        { value: "unisex", label: "Unisex" }
        ],
        brand: [],
        price: PRICE_OPTIONS,
        seasons: ["Xuân", "Hạ", "Thu", "Đông"].map(toOption),
        groups: [],
        concentration: [],
        origin: []
    };
    const params = new URLSearchParams(location.search);
    // DOC BO LOC TU URL
    // Ho tro ca URL cu va URL moi co dau [].
    const selected = Object.fromEntries(
        Object.keys(LABELS).map(key => [
            key,
            new Set([
                ...params.getAll(key),
                ...params.getAll(key + "[]")
            ])
        ])
    );

    if (!selected.gender.size && params.has("cat")) {
        selected.gender.add(params.get("cat"));
    }
    const state = {
        query: params.get("q") || "",
        sort: params.get("sort") || "default",

        // Lay so trang tu URL, mac dinh la trang 1.
        page: Math.max(
            1,
            parseInt(params.get("page"), 10) || 1
        )
    };
    const grid=document.getElementById("products-grid");
    const filters=document.getElementById("catalog-filters");
    const sorter=document.getElementById("sort-order");
    if (!grid || !filters || !sorter) return;
    if (!["default","price-desc","price-asc"].includes(state.sort)) {
        state.sort="default";
    }
    sorter.value=state.sort;

    function toOption(value) { return {value,label:value}; }
    function noteKey(value) {
        return String(value ?? "")
            .normalize("NFC")
            .trim()
            .replace(/\s+/g, " ")
            .toLocaleLowerCase("vi");
    }
    function noteLabel(value) {
        return noteKey(value)
            .split(" ")
            .filter(Boolean)
            .map(word =>
                word[0].toLocaleUpperCase("vi") + word.slice(1)
            )
            .join(" ");
    }
    function unique(key) {
        const result = new Map();
        PRODUCTS.forEach(product => {
            const raw = product[key];
            const values = Array.isArray(raw)
                ? raw
                : [raw];
            values.forEach(value => {
                if (
                    typeof value !== "string" ||
                    value.trim() === ""
                ) {
                    return;
                }
                const label = key === "notes"
                    ? noteLabel(value)
                    : value.trim();
                const identity = key === "notes"
                    ? noteKey(value)
                    : label;
                if (!result.has(identity)) {
                    result.set(identity, {
                        value: label,
                        label: label
                    });
                }
            });
        });
        return [...result.values()].sort((a, b) =>
            a.label.localeCompare(b.label, "vi")
        );
    }

    function clean(value) {
        return String(value).normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/đ/g, "d")
        .replace(/\bbleu\b/g, "blue")
        .trim();
    }
    function esc(value) {
        return String(value).replace(/[&<>"']/g,ch=>({
            "&":"&amp;","<":"&lt;",">":"&gt;",
            "\"":"&quot;","'":"&#39;"
        })[ch]);
    }

    function removeInvalidFilters() {
        for (const key of Object.keys(selected)) {
            const validValues = new Set(
                OPTIONS[key].map(option => String(option.value))
            );

            for (const value of selected[key]) {
                if (!validValues.has(value)) {
                    selected[key].delete(value);
                }
            }
        }
    }

    function renderFilters() {
        filters.innerHTML=Object.entries(LABELS).map(([key,label])=>`
            <details class="catalog-filter" open>
                <summary>${label}</summary>
                <div class="catalog-filter-options">
                    ${OPTIONS[key].map(item=>`
                        <label class="catalog-option">
                            <input type="checkbox" data-filter="${key}"
                                value="${esc(item.value)}"
                                ${selected[key].has(item.value)?"checked":""}>
                            <span>${esc(item.label)}</span>
                        </label>
                    `).join("")}
                </div>
            </details>
        `).join("");
    }

    function inPrice(price) {
        return PRICE_OPTIONS.some(item=>
            selected.price.has(item.value) &&
            price>=item.min && price<item.max
        );
    }

    function matches(product) {
        if (state.query && !clean([
            product.name,product.brand,...product.notes
        ].join(" ")).includes(clean(state.query))) return false;

        return Object.keys(selected).every(key=>{
            const choices=selected[key];
            if (!choices.size) return true;
            if (key==="price") return inPrice(product.price);
            
                const values = Array.isArray(product[key])
                    ? product[key]
                    : [product[key]];

                // Note hương phải so sánh bằng tên đã chuẩn hóa.
                if (key === "notes") {
                    return values.some(value =>
                        choices.has(noteLabel(value))
                    );
                }
                return values.some(value => choices.has(value));
        });
    }

    
    function card(product) {
        const detailUrl =
            "chi_tiet_san_pham.html?id=" +
            encodeURIComponent(product.id);

        const photo = product.image
            ? `<img
                src="${esc(product.image)}"
                alt="${esc(product.name)}"
                loading="lazy"
            >`
            : `<div class="catalog-bottle"
                    style="--bottle-color:${esc(product.color || "#b79a67")}">
                    <span>${esc(product.brand)}</span>
            </div>`;

        return `
            <article class="catalog-product">

                <a href="${detailUrl}"
                class="catalog-product-link"
                aria-label="Xem chi tiết ${esc(product.name)}">

                    <div class="catalog-media">
                        ${photo}
                    </div>
                </a>

                <div class="catalog-product-body">

                    <p class="catalog-brand">
                        ${esc(product.brand)}
                    </p>

                    <h2 class="catalog-name">
                        <a href="${detailUrl}"
                        class="catalog-product-link">
                            ${esc(product.name)}
                        </a>
                    </h2>

                    <div class="catalog-bottom">

                        <p class="catalog-price">
                            ${Number(product.price).toLocaleString("vi-VN")} ₫
                        </p>

                        <button
                            type="button"
                            class="catalog-cart-btn add-to-cart"
                            data-product-id="${Number(product.id)}"
                            aria-label="Thêm ${esc(product.name)} vào giỏ">
                            🛒
                        </button>

                    </div>
                </div>
            </article>
        `;
    }


    
    function updateTitle() {
        const genders = [...selected.gender];
        const names = {
            nam: "Nước hoa nam",
            nu: "Nước hoa nữ",
            unisex: "Nước hoa unisex"
        };
        const title = genders.length === 1
            ? names[genders[0]] || "Sản phẩm"
            : "Sản phẩm";
        const titleElement = document.getElementById("catalog-title");
        if (titleElement) {
            titleElement.textContent = title;
        }
        document.title = title + " | TOPAZ Perfumes";
    }


    function renderChips() {
        const box=document.getElementById("active-filters");
        const chips=[];
        for (const key of Object.keys(selected)) {
            for (const value of selected[key]) {
                const label=OPTIONS[key].find(
                    x=>x.value===value
                )?.label||value;
                chips.push(`
                    <button class="catalog-chip" type="button"
                        data-remove="${key}" data-value="${esc(value)}">
                        ${esc(LABELS[key])}: ${esc(label)} ×
                    </button>
                `);
            }
        }
        if (state.query) {
            chips.push(`
                <button class="catalog-chip" type="button" data-remove="q">
                    Tìm: ${esc(state.query)} ×
                </button>
            `);
        }
        box.innerHTML=chips.join("");
        box.hidden=!chips.length;
    }

    // CAP NHAT URL THEO BO LOC DA CHON
    function updateUrl() {
        const p = new URLSearchParams();

        // Tu khoa tim kiem.
        if (state.query) {
            p.set("q", state.query);
        }

        // Loc gioi tinh.
        if (selected.gender.size === 1) {
            p.set(
                "cat",
                [...selected.gender][0]
            );
        } else {
            selected.gender.forEach(value => {
                p.append("gender[]", value);
            });
        }

        // Cac bo loc khac.
        for (const key of Object.keys(selected)) {
            if (key === "gender") continue;

            selected[key].forEach(value => {
                // PHP doc thanh mang $_GET[key].
                p.append(key + "[]", value);
            });
        }

        // Sap xep.
        if (state.sort !== "default") {
            p.set("sort", state.sort);
        }

        // Phan trang.
        if (state.page > 1) {
            p.set("page", String(state.page));
        }

        // Giu trang hien tai, khong tai lai HTML.
        history.replaceState(
            null,
            "",
            location.pathname +
                (p.size ? "?" + p.toString() : "") +
                location.hash
        );
    }


    // HIEN THI SAN PHAM CUA TRANG HIEN TAI
    function render() {

        // Backend da loc va chia trang.
        // Chi render danh sach PostgreSQL tra ve.
        grid.innerHTML = PRODUCTS.map(card).join("");
        document.getElementById("products-count").textContent =
            `Hiển thị ${PRODUCTS.length}/${totalProducts} sản phẩm`;
        document.getElementById("catalog-empty").hidden =
            totalProducts > 0;
        updateTitle();
        renderChips();
        renderPages();
    }

    // TAO THANH PHAN TRANG
    function renderPages() {
        const nav = document.getElementById(
            "catalog-pagination"
        );
        nav.replaceChildren();

        // Chi co mot trang thi khong hien phan trang.
        nav.hidden = totalPages <= 1;

        if (totalPages <= 1) return;

        // Ham tao nut chuyen trang.
        function makeButton(
            text,
            page,
            disabled = false,
            active = false
        ) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = text;
            button.disabled = disabled;
            button.dataset.page = String(page);
            if (active) {
                button.classList.add("is-active");
                button.setAttribute("aria-current", "page");
            }
            nav.append(button);
        }

        // Nut quay ve trang truoc.
        makeButton(
            "‹ Trước",
            state.page - 1,
            state.page === 1
        );

        // Trang dau, trang cuoi va cac trang gan trang hien tai.
        const numbers = new Set([1, totalPages]);

        for (
            let i = Math.max(1, state.page - 2);
            i <= Math.min(totalPages, state.page + 2);
            i++
        ) {
            numbers.add(i);
        }

        let previous = 0;

        for (
            const number of [...numbers].sort((a, b) => a - b)
        ) {
            if (previous && number - previous > 1) {
                const dots = document.createElement("span");
                dots.textContent = "…";
                dots.className = "catalog-page-dots";
                nav.append(dots);
            }

            makeButton(
                String(number),
                number,
                false,
                number === state.page
            );

            previous = number;
        }

        // Nut chuyen sang trang tiep theo.
        makeButton(
            "Sau ›",
            state.page + 1,
            state.page === totalPages
        );
    }

    // XU LY KHI KHACH BAM CHUYEN TRANG
    document.getElementById("catalog-pagination")
        .addEventListener("click", event => {

            const btn = event.target.closest(
                "button[data-page]"
            );

            if (!btn || btn.disabled) return;

            // Cap nhat so trang moi.
            state.page = Number(btn.dataset.page);

            // Cap nhat URL.
            updateUrl();

            // Tai san pham cua trang moi tu PostgreSQL.
            refresh();

            // Cuon len dau khu vuc san pham.
            document.querySelector(".catalog-toolbar")
                .scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
        });

    
    // XOA TOAN BO BO LOC
    function resetFilters() {
        Object.values(selected).forEach(set => set.clear());

        state.query = "";
        state.sort = "default";
        state.page = 1;

        sorter.value = "default";

        const input = document.getElementById("search-input");
        if (input) input.value = "";

        renderFilters();
        updateUrl();
        refresh();
    }

    // KHACH CHON GIOI TINH, THUONG HIEU, MUA...
    filters.addEventListener("change", event => {
        const input = event.target.closest(
            "input[data-filter]"
        );

        if (!input) return;

        const set = selected[input.dataset.filter];

        if (input.checked) {
            set.add(input.value);
        } else {
            set.delete(input.value);
        }

        // Moi khi thay doi bo loc, quay ve trang 1.
        state.page = 1;

        updateUrl();
        refresh();
    });

    // KHACH XOA MOT BO LOC DANG CHON
    document.getElementById("active-filters")
        .addEventListener("click", event => {

            const button = event.target.closest(
                "button[data-remove]"
            );

            if (!button) return;

            if (button.dataset.remove === "q") {
                state.query = "";

                const input = document.getElementById(
                    "search-input"
                );

                if (input) input.value = "";
            } else {
                selected[button.dataset.remove].delete(
                    button.dataset.value
                );
            }

            state.page = 1;

            renderFilters();
            updateUrl();
            refresh();
        });

    // KHACH DOI CACH SAP XEP GIA
    sorter.addEventListener("change", () => {
        state.sort = sorter.value;
        state.page = 1;

        updateUrl();
        refresh();
    });

    // NUT XOA TAT CA
    document.getElementById("clear-filters")
        .addEventListener("click", resetFilters);

    document.getElementById("empty-reset")
        .addEventListener("click", resetFilters);

    // BO LOC TREN DIEN THOAI
    const toggle = document.getElementById("toggle-filters");

    toggle.addEventListener("click", () => {
        const open = document.getElementById("catalog-sidebar")
            .classList.toggle("is-open");

        toggle.setAttribute(
            "aria-expanded",
            String(open)
        );
    });

    // NHAN SU KIEN TIM KIEM TU THANH HEADER
    document.addEventListener("topaz:search", event => {
        event.preventDefault();

        state.query = event.detail.query.trim();
        state.page = 1;

        updateUrl();
        refresh();
    });

    
    // 1. LAY DANH MUC BO LOC TU POSTGRESQL
    async function loadOptions() {
        const response = await fetch(
            "/api/catalog-options",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error("Không tải được danh mục lọc.");
        }

        const json = await response.json();
        const data = json.data;

        if (
            !json.success ||
            !Array.isArray(data?.brands) ||
            !Array.isArray(data?.origins) ||
            !Array.isArray(data?.groups) ||
            !Array.isArray(data?.concentrations)
        ) {
            throw new Error(
                "Dữ liệu danh mục không hợp lệ."
            );
        }

        // Danh muc khong phu thuoc trang 1, 2, 3...
        OPTIONS.brand = data.brands.map(toOption);
        OPTIONS.origin = data.origins.map(toOption);

        // Nhom huong lay tu PostgreSQL.
        OPTIONS.groups = data.groups.map(toOption);

        OPTIONS.concentration =
            data.concentrations.map(toOption);

        selected.groups = new Set(
            [...selected.groups].map(String)
        );

        removeInvalidFilters();

        renderFilters();
        updateUrl();
    }

    // 2. TAI DANH SACH SAN PHAM CO PHAN TRANG
    async function loadProducts() {
        const request = ++currentRequest;

        document.getElementById("products-count")
            .textContent = "Đang tải...";

        // Luu tat ca bo loc va so trang tren URL.
        const query = new URLSearchParams(location.search);

        query.set("page", String(state.page));

        const response = await fetch(
            "/api/catalog-products?" + query.toString(),
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(
                "API trả HTTP " + response.status
            );
        }

        const json = await response.json();

        if (
            !json.success ||
            !Array.isArray(json.data?.products)
        ) {
            throw new Error(
                json.message ||
                "Dữ liệu sản phẩm không hợp lệ."
            );
        }

        // Bo qua du lieu cua yeu cau cu khi loc qua nhanh.
        if (request !== currentRequest) return;

        // Backend chi tra ve toi da 16 san pham.
        PRODUCTS = json.data.products;

        // Nhan thong tin phan trang.
        totalProducts = Number(json.data.total);
        totalPages = Number(json.data.pages);
        state.page = Number(json.data.page);

        updateUrl();
        render();
    }

    // 3. HIEN THI THONG BAO KHI API BI LOI
    function showError(error) {
        console.error("TOPAZ catalog:", error);

        document.getElementById("products-count")
            .textContent = "Không thể tải sản phẩm";

        grid.replaceChildren();

        document.getElementById("catalog-pagination")
            .replaceChildren();

        const empty = document.getElementById("catalog-empty");

        empty.hidden = false;

        empty.querySelector("h2").textContent =
            "Lỗi tải dữ liệu sản phẩm";

        empty.querySelector("p").textContent =
            "Vui lòng kiểm tra PHP server và /api/catalog-products.";
    }

    // 4. TAI LAI SAN PHAM KHI THAY DOI BO LOC
    function refresh() {
        loadProducts().catch(showError);
    }

    
    // 5. KHOI DONG TRANG SAN PHAM
    // Tai danh muc bo loc va danh sach san pham doc lap.

    async function initializeCatalog() {

        // Tai danh muc bo loc tu PostgreSQL.
        try {
            await loadOptions();

        } catch (error) {
            console.error(
                "TOPAZ - Loi tai danh muc bo loc:",
                error
            );

            // Van hien thi cac bo loc mac dinh.
            renderFilters();
        }

        // Du danh muc bo loc loi, van thu tai san pham.
        refresh();
    }

    // Bat dau khoi tao trang.
    initializeCatalog();


})();