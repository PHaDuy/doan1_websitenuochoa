"use strict";

/*
 * TOPAZ PERFUMES - TRANG DANH SACH, TIM KIEM VA LOC SAN PHAM
 * Du lieu lay tu window.TOPAZ_PRODUCTS (js/products_data.js).
 * Khi tich hop PHP chi can thay muc 2 bang fetch, cac muc con lai giu nguyen.
 *
 * Quy tac loc:  trong CUNG 1 nhom -> HOAC (chon Dior va Chanel: ra ca hai hang)
 *               giua CAC nhom    -> VA   (Nam + Dior: chi ra nuoc hoa nam cua Dior)
 */
(function () {
    // 1. TIEN ICH

    const PAGE_SIZE = 8;

    function byId(id) { return document.getElementById(id); }

    // Bo dau + chu thuong de tim "blanc petale" van ra "Blanc Pétale"
    function normalize(text) {
        return String(text).normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/đ/g, "d").replace(/Đ/g, "D")
            .toLowerCase().trim();
    }

    // Chong XSS khi chen chuoi vao HTML (du lieu that se den tu CSDL)
    function esc(text) {
        return String(text).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    function formatPrice(value) {
        return Number(value).toLocaleString("vi-VN") + " ₫";
    }

    function sortedUnique(values) {
        return Array.from(new Set(values)).sort(function (a, b) { return a.localeCompare(b, "vi"); });
    }

    // 2. LAY DU LIEU

    const products = Array.isArray(window.TOPAZ_PRODUCTS) ? window.TOPAZ_PRODUCTS : [];

    // 3. KHAI BAO CAC NHOM LOC (them nhom moi chi can them 1 dong o day)
    //    key: ten dung tren URL va trong state | get: lay gia tri cua san pham cho nhom nay

    const PRICE_RANGES = [
        { value: "0-1500000",        label: "Dưới 1.500.000 ₫" },
        { value: "1500000-2500000",  label: "1.500.000 – 2.500.000 ₫" },
        { value: "2500000-4000000",  label: "2.500.000 – 4.000.000 ₫" },
        { value: "4000000-",         label: "Trên 4.000.000 ₫" }
    ];

    const GROUPS = [
        { key: "gender", label: "Giới tính",  get: function (p) { return [p.gioi_tinh]; },   options: ["Nam", "Nữ", "Unisex"] },
        { key: "brand",  label: "Thương hiệu", get: function (p) { return [p.thuong_hieu]; }, search: true },
        { key: "scent",  label: "Nhóm hương",  get: function (p) { return p.nhom_huong; },    search: true },
        { key: "season", label: "Mùa",         get: function (p) { return p.mua; },           options: ["Xuân", "Hè", "Thu", "Đông"] },
        { key: "conc",   label: "Nồng độ",     get: function (p) { return [p.nong_do]; } },
        { key: "price",  label: "Khoảng giá",  ranges: PRICE_RANGES }
    ];

    // 4. TRANG THAI

    const state = { q: "", sort: "default", page: 1, selected: {} };
    GROUPS.forEach(function (g) { state.selected[g.key] = new Set(); });

    const el = {
        groups: byId("filter-groups"),
        grid: byId("catalog-grid"),
        empty: byId("empty-state"),
        message: byId("result-message"),
        title: byId("page-title"),
        crumb: byId("crumb-current"),
        sort: byId("sort-select"),
        pager: byId("pagination"),
        active: byId("active-filters"),
        activeCount: byId("active-count"),
        chips: byId("active-chips"),
        clearAll: byId("clear-all"),
        emptyReset: byId("empty-reset"),
        sidebar: byId("filter-sidebar"),
        backdrop: byId("filter-backdrop"),
        open: byId("filter-open"),
        close: byId("filter-close")
    };
    if (!el.grid) { return; }

    // 5. DUNG CAC NHOM LOC (chi dung 1 lan luc mo trang)

    function optionsOf(group) {
        if (group.ranges) { return group.ranges; }
        const values = group.options || sortedUnique(products.flatMap(group.get));
        return values.map(function (v) { return { value: v, label: v }; });
    }

    function buildGroups() {
        el.groups.innerHTML = GROUPS.map(function (g) {
            const items = optionsOf(g).map(function (o) {
                return '<li><label class="filter-option" data-label="' + esc(normalize(o.label)) + '">' +
                    '<input type="checkbox" data-group="' + g.key + '" value="' + esc(o.value) + '">' +
                    '<span>' + esc(o.label) + '</span></label></li>';
            }).join("");
            return '<section class="filter-group">' +
                '<h2>' + esc(g.label) + '</h2>' +
                '<div class="filter-box">' +
                    (g.search ? '<input class="filter-search" type="search" placeholder="Tìm kiếm..." data-search="' + g.key + '" aria-label="Tìm trong ' + esc(g.label) + '">' : "") +
                    '<ul class="filter-list" id="list-' + g.key + '">' + items + '</ul>' +
                '</div></section>';
        }).join("");
    }

    // Ghi trang thai ra cac o checkbox (dung khi doc URL, xoa chip, xoa tat ca)
    function syncCheckboxes() {
        el.groups.querySelectorAll('input[type="checkbox"]').forEach(function (box) {
            box.checked = state.selected[box.dataset.group].has(box.value);
        });
    }

    // 6. DOC / GHI URL

    function readUrl() {
        const params = new URLSearchParams(window.location.search);
        state.q = (params.get("q") || "").trim();
        state.sort = params.get("sort") || "default";
        state.page = Math.max(1, Number(params.get("page")) || 1);
        const cat = { nam: "Nam", nu: "Nữ", unisex: "Unisex" }[params.get("cat")];
        GROUPS.forEach(function (g) {
            const raw = params.get(g.key);
            state.selected[g.key] = new Set(raw ? raw.split("|") : []);
        });
        if (cat) { state.selected.gender = new Set([cat]); }
        el.sort.value = Array.from(el.sort.options).some(function (o) { return o.value === state.sort; }) ? state.sort : "default";
        state.sort = el.sort.value;
    }

    function writeUrl() {
        const params = new URLSearchParams();
        if (state.q) { params.set("q", state.q); }
        if (state.sort !== "default") { params.set("sort", state.sort); }
        if (state.page > 1) { params.set("page", state.page); }
        GROUPS.forEach(function (g) {
            if (state.selected[g.key].size) { params.set(g.key, Array.from(state.selected[g.key]).join("|")); }
        });
        const query = params.toString();
        history.replaceState(null, "", window.location.pathname + (query ? "?" + query : ""));
    }

    // 7. LOC VA SAP XEP

    function matchGroup(group, product) {
        const chosen = state.selected[group.key];
        if (chosen.size === 0) { return true; }                 // chua chon gi thi bo qua nhom nay
        if (group.ranges) {
            return Array.from(chosen).some(function (range) {
                const parts = range.split("-");
                const min = Number(parts[0]) || 0;
                const max = parts[1] ? Number(parts[1]) : Infinity;
                return product.gia_ban >= min && product.gia_ban < max;
            });
        }
        return group.get(product).some(function (v) { return chosen.has(v); });   // HOAC trong cung nhom
    }

    function applyFilters() {
        const keyword = normalize(state.q);
        const list = products.filter(function (p) {
            if (keyword && !normalize(p.ten_san_pham + " " + p.thuong_hieu).includes(keyword)) { return false; }
            return GROUPS.every(function (g) { return matchGroup(g, p); });          // VA giua cac nhom
        });
        if (state.sort === "price-asc")  { list.sort(function (a, b) { return a.gia_ban - b.gia_ban; }); }
        if (state.sort === "price-desc") { list.sort(function (a, b) { return b.gia_ban - a.gia_ban; }); }
        if (state.sort === "name-asc")   { list.sort(function (a, b) { return a.ten_san_pham.localeCompare(b.ten_san_pham, "vi"); }); }
        return list;
    }

    // 8. VE THE SAN PHAM

    function cardHTML(p) {
        const soldOut = p.so_luong <= 0;
        const low = !soldOut && p.so_luong <= 5;
        const discount = p.gia_goc && p.gia_goc > p.gia_ban ? Math.round((1 - p.gia_ban / p.gia_goc) * 100) : 0;
        const link = "chi_tiet_san_pham.html?id=" + p.id;
        const image = p.anh
            ? '<img class="product-image" src="' + esc(p.anh) + '" alt="' + esc(p.ten_san_pham) + '" loading="lazy">'
            : '<span class="product-image bottle" style="--c:' + esc(p.mau || "#b79a67") + '" role="img" aria-label="Chai nước hoa ' + esc(p.ten_san_pham) + '"></span>';
        return '' +
            '<article class="product-card' + (soldOut ? " is-out" : "") + '">' +
                (discount ? '<span class="badge">-' + discount + '%</span>' : "") +
                (soldOut ? '<span class="badge badge-out">Hết hàng</span>' : low ? '<span class="badge badge-low">Sắp hết</span>' : "") +
                '<div class="product-thumb">' +
                    '<a class="product-image-link" href="' + link + '">' + image + '</a>' +
                    (soldOut ? "" : '<button class="button button-primary button-sm quick-add add-to-cart" type="button" data-product="' + esc(p.ten_san_pham) + '">Thêm vào giỏ</button>') +
                '</div>' +
                '<div class="product-info">' +
                    '<h3><a href="' + link + '">' + esc(p.ten_san_pham) + '</a></h3>' +
                    '<p class="product-meta">' + esc(p.thuong_hieu) + ' · ' + esc(p.nong_do) + ' · ' + p.dung_tich_ml + 'ml</p>' +
                    '<p class="product-price">' + formatPrice(p.gia_ban) + (discount ? '<span class="price-old">' + formatPrice(p.gia_goc) + '</span>' : "") + '</p>' +
                '</div>' +
            '</article>';
    }

    // 9. PHAN TRANG

    function pageList(current, total) {
        if (total <= 7) { return Array.from({ length: total }, function (_, i) { return i + 1; }); }
        const set = new Set([1, total, current - 1, current, current + 1]);
        const pages = Array.from(set).filter(function (n) { return n >= 1 && n <= total; }).sort(function (a, b) { return a - b; });
        const out = [];
        pages.forEach(function (n, i) {
            if (i > 0 && n - pages[i - 1] > 1) { out.push("..."); }
            out.push(n);
        });
        return out;
    }

    function renderPager(totalPages) {
        if (totalPages <= 1) { el.pager.innerHTML = ""; return; }
        const cur = state.page;
        el.pager.innerHTML =
            '<button class="page-btn" type="button" data-page="' + (cur - 1) + '"' + (cur === 1 ? " disabled" : "") + ' aria-label="Trang trước">‹</button>' +
            pageList(cur, totalPages).map(function (n) {
                return n === "..." ? '<span class="page-dots">…</span>'
                    : '<button class="page-btn' + (n === cur ? " is-current" : "") + '" type="button" data-page="' + n + '"' + (n === cur ? ' aria-current="page"' : "") + '>' + n + '</button>';
            }).join("") +
            '<button class="page-btn" type="button" data-page="' + (cur + 1) + '"' + (cur === totalPages ? " disabled" : "") + ' aria-label="Trang sau">›</button>';
    }

    // 10. CHIP "DANG LOC"

    function renderChips() {
        const chips = [];
        GROUPS.forEach(function (g) {
            const labels = {};
            optionsOf(g).forEach(function (o) { labels[o.value] = o.label; });
            state.selected[g.key].forEach(function (value) {
                chips.push('<button class="chip" type="button" data-group="' + g.key + '" data-value="' + esc(value) + '">' +
                    esc(g.label) + ': ' + esc(labels[value] || value) + ' ✕</button>');
            });
        });
        if (state.q) { chips.push('<button class="chip" type="button" data-clear-q="1">Từ khóa: ' + esc(state.q) + ' ✕</button>'); }
        el.active.hidden = chips.length === 0;
        el.activeCount.textContent = chips.length;
        el.chips.innerHTML = chips.join("");
    }

    // 11. VE LAI TOAN BO TRANG

    function pageTitle() {
        const gender = Array.from(state.selected.gender);
        const brand = Array.from(state.selected.brand);
        if (state.q) { return 'Kết quả cho "' + state.q + '"'; }
        if (brand.length === 1 && gender.length === 0) { return brand[0]; }
        if (gender.length === 1 && brand.length === 0) {
            return { "Nam": "Nước hoa nam", "Nữ": "Nước hoa nữ", "Unisex": "Nước hoa unisex" }[gender[0]];
        }
        return "Tất cả sản phẩm";
    }

    function render() {
        const list = applyFilters();
        const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
        state.page = Math.min(state.page, totalPages);
        const start = (state.page - 1) * PAGE_SIZE;

        el.grid.innerHTML = list.slice(start, start + PAGE_SIZE).map(cardHTML).join("");
        el.grid.hidden = list.length === 0;
        el.empty.hidden = list.length > 0;
        el.message.textContent = list.length > 0
            ? "Có " + list.length + " sản phẩm" : "Không có sản phẩm nào";
        el.title.textContent = pageTitle();        // textContent nen an toan voi chuoi tim kiem
        el.crumb.textContent = pageTitle();
        document.title = pageTitle() + " | TOPAZ Perfumes";
        renderPager(totalPages);
        renderChips();
        writeUrl();
    }

    // 12. SU KIEN

    // Tick / bo tick checkbox
    el.groups.addEventListener("change", function (event) {
        const box = event.target.closest('input[type="checkbox"]');
        if (!box) { return; }
        const set = state.selected[box.dataset.group];
        if (box.checked) { set.add(box.value); } else { set.delete(box.value); }
        state.page = 1;
        render();
    });

    // O "Tim kiem..." ben trong tung nhom: chi an/hien muc trong danh sach
    el.groups.addEventListener("input", function (event) {
        const input = event.target.closest("[data-search]");
        if (!input) { return; }
        const keyword = normalize(input.value);
        const list = byId("list-" + input.dataset.search);
        let shown = 0;
        list.querySelectorAll(".filter-option").forEach(function (label) {
            const match = !keyword || label.dataset.label.includes(keyword);
            label.parentElement.hidden = !match;
            if (match) { shown++; }
        });
        let note = list.nextElementSibling;
        if (shown === 0 && !note) {
            note = document.createElement("p");
            note.className = "filter-no-match";
            note.textContent = "Không có kết quả.";
            list.after(note);
        } else if (shown > 0 && note) {
            note.remove();
        }
    });

    // Bam chip de bo tung dieu kien
    el.chips.addEventListener("click", function (event) {
        const chip = event.target.closest(".chip");
        if (!chip) { return; }
        if (chip.dataset.clearQ) {
            state.q = "";
            const header = byId("search-input");
            if (header) { header.value = ""; }
        } else {
            state.selected[chip.dataset.group].delete(chip.dataset.value);
            syncCheckboxes();
        }
        state.page = 1;
        render();
    });

    function resetAll() {
        GROUPS.forEach(function (g) { state.selected[g.key].clear(); });
        state.q = "";
        state.page = 1;
        const header = byId("search-input");
        if (header) { header.value = ""; }
        syncCheckboxes();
        render();
    }
    el.clearAll.addEventListener("click", resetAll);
    el.emptyReset.addEventListener("click", resetAll);

    el.sort.addEventListener("change", function () {
        state.sort = el.sort.value;
        state.page = 1;
        render();
    });

    el.pager.addEventListener("click", function (event) {
        const btn = event.target.closest("[data-page]");
        if (!btn || btn.disabled) { return; }
        state.page = Number(btn.dataset.page);
        render();
        el.title.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Thanh tim kiem o header (common.js phat su kien topaz:search).
    // preventDefault() de trang tu loc, khong tai lai trang.
    document.addEventListener("topaz:search", function (event) {
        event.preventDefault();
        state.q = event.detail.query;
        state.page = 1;
        render();
    });

    // Ngan keo bo loc tren dien thoai
    function setDrawer(open) {
        el.sidebar.classList.toggle("is-open", open);
        el.backdrop.hidden = !open;
        document.body.style.overflow = open ? "hidden" : "";
    }
    el.open.addEventListener("click", function () { setDrawer(true); });
    el.close.addEventListener("click", function () { setDrawer(false); });
    el.backdrop.addEventListener("click", function () { setDrawer(false); });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape") { setDrawer(false); } });

    // 13. KHOI TAO

    buildGroups();
    readUrl();
    syncCheckboxes();
    render();
})();
