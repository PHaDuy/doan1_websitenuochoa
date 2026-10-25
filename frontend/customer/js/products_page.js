"use strict";
/* TOPAZ - Bo loc frontend demo; thay PRODUCTS bang API trong job backend. */
(function () {
    let PRODUCTS = [];
    const LABELS = {
        gender:"Giới tính",brand:"Thương hiệu",price:"Giá bán",
        seasons:"Mùa thích hợp",notes:"Note hương",
        concentration:"Nồng độ",origin:"Xuất xứ"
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
        notes: [],
        concentration: [],
        origin: []
    };
    const params = new URLSearchParams(location.search);
    const selected = Object.fromEntries(
        Object.keys(LABELS).map(key=>[key,new Set(params.getAll(key))])
    );
    if (!selected.gender.size && params.has("cat")) {
        selected.gender.add(params.get("cat"));
    }
    const state = {
        query:params.get("q")||"",
        sort:params.get("sort")||"default"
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
                            data-product="${esc(product.name)}"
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

    function updateUrl() {
        const p=new URLSearchParams();
        if (state.query) p.set("q",state.query);
        if (selected.gender.size===1) {
            p.set("cat",[...selected.gender][0]);
        } else {
            selected.gender.forEach(value=>p.append("gender",value));
        }
        for (const key of Object.keys(selected)) {
            if (key==="gender") continue;
            selected[key].forEach(value=>p.append(key,value));
        }
        if (state.sort!=="default") p.set("sort",state.sort);
        history.replaceState(null,"",
            location.pathname+(p.size?"?"+p.toString():"")+location.hash);
    }

    function render() {
        const result=PRODUCTS.filter(matches);
        if (state.sort==="price-desc") {
            result.sort((a,b)=>b.price-a.price||a.id-b.id);
        }
        if (state.sort==="price-asc") {
            result.sort((a,b)=>a.price-b.price||a.id-b.id);
        }
        grid.innerHTML=result.map(card).join("");
        document.getElementById("products-count").textContent=
            `Hiển thị ${result.length} sản phẩm`;
        document.getElementById("catalog-empty").hidden=result.length>0;
        updateTitle();
        renderChips();
    }

    function resetFilters() {
        Object.values(selected).forEach(set=>set.clear());
        state.query="";
        state.sort="default";
        sorter.value="default";
        const input=document.getElementById("search-input");
        if (input) input.value="";
        renderFilters();
        updateUrl();
        render();
    }

    filters.addEventListener("change",event=>{
        const input=event.target.closest("input[data-filter]");
        if (!input) return;
        const set=selected[input.dataset.filter];
        if (input.checked) set.add(input.value);
        else set.delete(input.value);
        updateUrl();
        render();
    });

    document.getElementById("active-filters").addEventListener("click",event=>{
        const button=event.target.closest("button[data-remove]");
        if (!button) return;
        if (button.dataset.remove==="q") {
            state.query="";
            const input=document.getElementById("search-input");
            if (input) input.value="";
        } else {
            selected[button.dataset.remove].delete(button.dataset.value);
        }
        renderFilters();
        updateUrl();
        render();
    });

    sorter.addEventListener("change",()=>{
        state.sort=sorter.value;
        updateUrl();
        render();
    });
    document.getElementById("clear-filters").addEventListener("click",resetFilters);
    document.getElementById("empty-reset").addEventListener("click",resetFilters);

    const toggle=document.getElementById("toggle-filters");
    toggle.addEventListener("click",()=>{
        const open=document.getElementById("catalog-sidebar")
            .classList.toggle("is-open");
        toggle.setAttribute("aria-expanded",String(open));
    });

    document.addEventListener("topaz:search",event=>{
        event.preventDefault();
        state.query=event.detail.query.trim();
        updateUrl();
        render();
    });

    async function loadProducts() {
        document.getElementById("products-count").textContent =
        "Đang tải sản phẩm từ hệ thống...";

        // Lấy dữ liệu sản phẩm và danh mục song song.
        const [productsResponse, optionsResponse] = await Promise.all([
            fetch("/api/products", {
                cache: "no-store"
            }),

            fetch("/api/product-options", {
                cache: "no-store"
            })
        ]);

        if (!productsResponse.ok) {
            throw new Error(
                "API sản phẩm trả HTTP " + productsResponse.status
            );
        }

        if (!optionsResponse.ok) {
            throw new Error(
                "API danh mục trả HTTP " + optionsResponse.status
            );
        }

        const productsResult = await productsResponse.json();
        const optionsResult = await optionsResponse.json();

        if (
            !productsResult.success ||
            !Array.isArray(productsResult.data)
        ) {
            throw new Error("Dữ liệu sản phẩm không hợp lệ");
        }

        if (
            !optionsResult.success ||
            !Array.isArray(optionsResult.data?.brands) ||
            !Array.isArray(optionsResult.data?.origins)
        ) {
            throw new Error("Dữ liệu danh mục không hợp lệ");
        }

        // Sản phẩm thật từ PostgreSQL.
        PRODUCTS = productsResult.data;

        // Danh mục cố định, không phụ thuộc sản phẩm.
        OPTIONS.brand = optionsResult.data.brands.map(toOption);
        OPTIONS.origin = optionsResult.data.origins.map(toOption);

        // Các danh mục còn lại lấy từ sản phẩm thực tế.
        OPTIONS.notes = unique("notes");
        OPTIONS.concentration = unique("concentration");

        // Chuẩn hóa những note cũ đang lưu trên URL.
        selected.notes = new Set(
            [...selected.notes].map(noteLabel)
        );

        // Loại bỏ điều kiện lọc không còn hợp lệ.
        removeInvalidFilters();

        // Cập nhật URL và giao diện.
        updateUrl();
        renderFilters();
        render();
    }

    loadProducts().catch(error => {
        console.error("TOPAZ products:", error);
        document.getElementById("products-count").textContent =
            "Không thể tải sản phẩm";
        grid.replaceChildren();
        const empty = document.getElementById("catalog-empty");
        empty.hidden = false;

        empty.querySelector("h2").textContent =
            "Lỗi tải dữ liệu sản phẩm";

        empty.querySelector("p").textContent =
            "Không thể kết nối API. Hãy kiểm tra PHP server và /api/products.";
    });

})();