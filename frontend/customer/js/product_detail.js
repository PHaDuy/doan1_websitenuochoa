"use strict";

/* TOPAZ PERFUMES - TRANG CHI TIET SAN PHAM
 * Lay san pham theo ?id=... tren URL tu window.TOPAZ_PRODUCTS (js/products_data.js). */
(function () {
    // 1. TIEN ICH

    function byId(id) { return document.getElementById(id); }

    // Chong XSS khi chen chuoi vao HTML
    function esc(text) {
        return String(text).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    function formatPrice(value) {
        return Number(value).toLocaleString("vi-VN") + " ₫";
    }

    // 2. LAY SAN PHAM THEO ID TREN URL

    const CART_KEY = "topaz_cart_v1";
    const products = Array.isArray(window.TOPAZ_PRODUCTS) ? window.TOPAZ_PRODUCTS : [];
    const id = Number(new URLSearchParams(window.location.search).get("id"));
    const product = products.find(function (p) { return p.id === id; });

    if (!product) {
        byId("d-missing").hidden = false;
        byId("crumb-name").textContent = "Không tìm thấy";
        document.title = "Không tìm thấy sản phẩm | TOPAZ Perfumes";
        return;
    }

    // 3. DU LIEU PHU: CAC DUNG TICH VA ANH

    // Moi dung tich la 1 "bien the" co gia va so luong rieng.
    // San pham khong khai bao bien_the thi chi co 1 dung tich: chinh no.
    const variants = (product.bien_the && product.bien_the.length)
        ? product.bien_the
        : [{ id: product.id, dung_tich_ml: product.dung_tich_ml, gia_ban: product.gia_ban, gia_goc: product.gia_goc, so_luong: product.so_luong }];

    // Chua co anh that thi dung 3 khung nen khac nhau de thu doi anh
    const PLACEHOLDER_BG = [
        "radial-gradient(circle, #fff, #ece5d8)",
        "linear-gradient(160deg, #2b211b, #5b4330)",
        "linear-gradient(160deg, #f3ece0, #e4d6bd)"
    ];
    const gallery = (product.hinh_anh && product.hinh_anh.length)
        ? product.hinh_anh.map(function (src) { return { src: src }; })
        : PLACEHOLDER_BG.map(function (bg) { return { bg: bg }; });

    // 4. TRANG THAI

    const state = {
        variant: Math.max(0, variants.findIndex(function (v) { return v.id === product.id; })),
        qty: 1,
        image: 0
    };

    // 5. VE ANH

    function imageHTML(item) {
        return item.src
            ? '<img src="' + esc(item.src) + '" alt="' + esc(product.ten_san_pham) + '">'
            : '<span class="product-image bottle" style="--c:' + esc(product.mau || "#b79a67") + '" role="img" aria-label="Chai nước hoa ' + esc(product.ten_san_pham) + '"></span>';
    }

    function renderGallery() {
        const main = byId("gallery-main");
        main.innerHTML = imageHTML(gallery[state.image]);
        main.style.background = gallery[state.image].bg || "#fff";

        byId("gallery-thumbs").innerHTML = gallery.map(function (item, i) {
            return '<button class="thumb' + (i === state.image ? " is-active" : "") + '" type="button" data-index="' + i + '"' +
                ' style="background:' + (item.bg || "#fff") + '" aria-label="Xem ảnh ' + (i + 1) + '">' + imageHTML(item) + '</button>';
        }).join("");
    }

    // 6. VE GIA, TINH TRANG, DUNG TICH, SO LUONG (chay lai moi khi doi dung tich)

    function stockInfo(n) {
        if (n <= 0) { return { cls: "is-out", text: "Hết hàng" }; }
        if (n <= 5) { return { cls: "is-low", text: "Sắp hết hàng: chỉ còn " + n + " trong kho" }; }
        return { cls: "is-in", text: "Còn " + n + " trong kho" };
    }

    function tags(list) {
        return (list || []).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join("") || "Đang cập nhật";
    }

    function renderSpecs(v) {
        const rows = [
            ["Thương hiệu", esc(product.thuong_hieu)],
            ["Nồng độ", esc(product.nong_do)],
            ["Giới tính", esc(product.gioi_tinh)],
            ["Xuất xứ", esc(product.xuat_xu || "Đang cập nhật")],
            ["Dung tích", v.dung_tich_ml + " ml"],
            ["Nhóm hương", tags(product.nhom_huong)]
        ];
        byId("d-specs").innerHTML = rows.map(function (r) {
            return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>";
        }).join("");
    }

    function renderVariant() {
        const v = variants[state.variant];
        const stock = stockInfo(v.so_luong);

        byId("d-price").textContent = formatPrice(v.gia_ban);
        byId("sb-price").textContent = formatPrice(v.gia_ban);          // gia tren thanh duoi
        byId("d-size-label").textContent = v.dung_tich_ml + "ml";       // "Dung tich: 100ml"

        const stockEl = byId("d-stock");
        stockEl.className = "stock " + stock.cls;
        stockEl.textContent = stock.text;

        byId("d-sizes").innerHTML = variants.map(function (item, i) {
            return '<button class="size-btn' + (i === state.variant ? " is-selected" : "") + (item.so_luong <= 0 ? " is-out" : "") +
                '" type="button" data-index="' + i + '">' + item.dung_tich_ml + 'ml</button>';
        }).join("");

        // So luong khong duoc vuot ton kho
        const soldOut = v.so_luong <= 0;
        state.qty = soldOut ? 1 : Math.min(Math.max(1, state.qty), v.so_luong);
        byId("qty-input").value = state.qty;
        byId("qty-input").max = v.so_luong;
        ["qty-minus", "qty-plus", "qty-input"].forEach(function (name) { byId(name).disabled = soldOut; });

        const add = byId("d-add");
        add.disabled = soldOut;
        add.textContent = soldOut ? "Hết hàng" : "Thêm giỏ hàng";
        byId("d-buy").disabled = soldOut;
        byId("sb-add").disabled = soldOut;

        renderSpecs(v);
    }

    // 7. THONG TIN CO DINH (khong doi theo dung tich)

    function renderStatic() {
        document.title = product.ten_san_pham + " | TOPAZ Perfumes";
        byId("crumb-name").textContent = product.ten_san_pham;
        byId("d-name").textContent = product.ten_san_pham;
        byId("d-desc").textContent = product.mo_ta || "Thông tin mô tả đang được cập nhật.";
        byId("detail").hidden = false;
        byId("detail-more").hidden = false;
        byId("sb-name").textContent = product.ten_san_pham;
        byId("sb-img").innerHTML = imageHTML(gallery[0]);
        renderSeasons();
        initDescToggle();
    }

    // Mua phu hop: 4 o, o nao co trong product.mua thi sang mau
    function renderSeasons() {
        const SEASONS = [
            { name: "Xuân", color: "#8fd16b" }, { name: "Hè", color: "#f0766c" },
            { name: "Thu", color: "#f3a954" }, { name: "Đông", color: "#6cc4e8" }
        ];
        const mine = product.mua || [];
        if (!mine.length) { return; }
        byId("d-season-row").innerHTML = SEASONS.map(function (s) {
            return '<div class="season' + (mine.indexOf(s.name) !== -1 ? " is-on" : "") + '" style="--bar:' + s.color + '">' + s.name + '</div>';
        }).join("");
        byId("d-seasons").hidden = false;
    }

    // Mo ta: thu gon 150px, bam "Xem them" de mo; mo ta ngan thi khong can nut
    function initDescToggle() {
        const box = byId("desc-box");
        const btn = byId("desc-toggle");
        if (byId("d-desc").offsetHeight <= 150) { box.classList.add("is-short"); return; }
        btn.hidden = false;
        btn.addEventListener("click", function () {
            const open = box.classList.toggle("is-open");
            btn.textContent = open ? "Thu gọn" : "Xem thêm";
        });
    }

    // 8. THEM VAO GIO (dung chung khoa topaz_cart_v1 voi common.js)

    function addToCart() {
        const v = variants[state.variant];
        if (v.so_luong <= 0) { return; }

        const key = product.ten_san_pham + " (" + v.dung_tich_ml + "ml)";
        let cart = {};
        try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch (error) { cart = {}; }
        cart[key] = (Number(cart[key]) || 0) + state.qty;

        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            window.Topaz.toast("Không thể lưu giỏ hàng demo.", "error");
            return;
        }

        const count = byId("cart-count");                       // cap nhat so tren header
        if (count && window.Topaz) { count.textContent = window.Topaz.cartTotal(); }
        window.Topaz.toast("Đã thêm " + state.qty + " × " + key + " vào giỏ hàng demo.", "success");
    }

    // 9. SU KIEN

    // Bam anh nho -> doi anh lon
    byId("gallery-thumbs").addEventListener("click", function (event) {
        const thumb = event.target.closest(".thumb");
        if (!thumb) { return; }
        state.image = Number(thumb.dataset.index);
        renderGallery();
    });

    // Bam nut dung tich -> doi gia, tinh trang, so luong
    byId("d-sizes").addEventListener("click", function (event) {
        const btn = event.target.closest(".size-btn");
        if (!btn) { return; }
        state.variant = Number(btn.dataset.index);
        renderVariant();
    });

    // So luong: nut - / + va go truc tiep vao o
    function setQty(value) {
        const max = variants[state.variant].so_luong;
        if (value > max) { window.Topaz.toast("Chỉ còn " + max + " sản phẩm trong kho.", "warning"); }
        state.qty = Math.min(Math.max(1, value || 1), max);
        byId("qty-input").value = state.qty;
    }
    byId("qty-minus").addEventListener("click", function () { setQty(state.qty - 1); });
    byId("qty-plus").addEventListener("click", function () { setQty(state.qty + 1); });
    byId("qty-input").addEventListener("change", function () { setQty(parseInt(byId("qty-input").value, 10)); });

    // Nut Them gio (2 cho: nut chinh va thanh duoi) va Mua ngay
    byId("d-add").addEventListener("click", addToCart);
    byId("sb-add").addEventListener("click", addToCart);
    byId("d-buy").addEventListener("click", function () {
        addToCart();
        // Khi co trang gio hang: window.location.href = "gio_hang.html";
    });

    // Thanh mua hang duoi man hinh: hien khi nut "Them gio" chinh cuon khuat len tren
    const bar = byId("sticky-bar");
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
            const visible = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
            bar.classList.toggle("is-visible", visible);
            bar.setAttribute("aria-hidden", visible ? "false" : "true");
        }).observe(byId("d-add"));
    }

    // 10. KHOI TAO

    renderStatic();
    renderGallery();
    renderVariant();
})();