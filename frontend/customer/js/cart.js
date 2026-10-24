"use strict";

/* TOPAZ PERFUMES - TRANG GIO HANG
 * Gio demo luu o localStorage khoa "topaz_cart_v1" dang { "Ten (100ml)": so_luong }.
 * Thong tin gia, anh, ton kho lay tu window.TOPAZ_PRODUCTS (js/products_data.js). */
(function () {
    // 1. TIEN ICH

    const CART_KEY = "topaz_cart_v1";
    const products = Array.isArray(window.TOPAZ_PRODUCTS) ? window.TOPAZ_PRODUCTS : [];

    function byId(id) { return document.getElementById(id); }
    function esc(text) {
        return String(text).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    function formatPrice(value) { return Number(value).toLocaleString("vi-VN") + " ₫"; }
    function toast(message, type) {
        if (window.Topaz && window.Topaz.toast) { window.Topaz.toast(message, type); }
    }

    // 2. DOC / GHI GIO HANG

    function readCart() {
        try {
            const data = JSON.parse(localStorage.getItem(CART_KEY));
            return data && typeof data === "object" && !Array.isArray(data) ? data : {};
        } catch (error) { return {}; }
    }
    function writeCart(cart) {
        try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
        catch (error) { toast("Không thể lưu giỏ hàng demo.", "error"); }
    }

    // 3. DOI KHOA "Ten (100ml)" THANH SAN PHAM + DUNG TICH

    // Mot dung tich = 1 bien the. San pham khong co bien_the thi chi co 1 dung tich.
    function variantsOf(p) {
        return (p.bien_the && p.bien_the.length)
            ? p.bien_the
            : [{ id: p.id, dung_tich_ml: p.dung_tich_ml, gia_ban: p.gia_ban, so_luong: p.so_luong }];
    }

    // Khoa co dang "Cedar Dusk (100ml)"; khoa chi co ten (them nhanh o trang danh sach) thi lay dung tich mac dinh
    function resolve(key, qty) {
        const match = /^(.*) \((\d+)ml\)$/.exec(key);
        const name = match ? match[1] : key;
        const product = products.find(function (p) { return p.ten_san_pham === name; });
        if (!product) { return { key: key, qty: qty, missing: true, name: key }; }

        const list = variantsOf(product);
        const variant = match
            ? list.find(function (v) { return v.dung_tich_ml === Number(match[2]); })
            : list.find(function (v) { return v.id === product.id; }) || list[0];
        if (!variant) { return { key: key, qty: qty, missing: true, name: key }; }

        return { key: key, qty: qty, product: product, variant: variant, name: product.ten_san_pham };
    }

    // 4. VE GIO HANG

    function imageHTML(p) {
        const src = p.hinh_anh && p.hinh_anh[0] ? p.hinh_anh[0] : p.anh;
        return src
            ? '<img src="' + esc(src) + '" alt="' + esc(p.ten_san_pham) + '">'
            : '<span class="product-image bottle" style="--c:' + esc(p.mau || "#b79a67") + '" role="img" aria-label="Chai nước hoa ' + esc(p.ten_san_pham) + '"></span>';
    }

    const SHIPPING_FEE = 30000;

    function statusInfo(n) {
        if (n <= 0) { return { cls: "is-out", text: "Hết hàng" }; }
        if (n <= 5) { return { cls: "is-low", text: "Chỉ còn " + n + " sản phẩm" }; }
        return { cls: "is-in", text: "Còn hàng" };
    }

    const TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';

    function rowHTML(item) {
        if (item.missing) {
            return '<div class="cart-row" data-key="' + esc(item.key) + '">' +
                '<span class="cart-thumb"></span>' +
                '<div><span class="cart-name">' + esc(item.name) + '</span>' +
                '<p class="cart-status is-out">Không còn trong danh mục, vui lòng xóa</p></div>' +
                '<span></span><span></span><span></span>' +
                '<button class="cart-remove" type="button" data-action="remove">' + TRASH + ' Xóa</button></div>';
        }
        const v = item.variant;
        const soldOut = v.so_luong <= 0;
        const status = statusInfo(v.so_luong);
        const line = soldOut ? 0 : v.gia_ban * item.qty;
        const link = "chi_tiet_san_pham.html?id=" + v.id;
        return '<div class="cart-row" data-key="' + esc(item.key) + '">' +
            '<a class="cart-thumb" href="' + link + '">' + imageHTML(item.product) + '</a>' +
            '<div>' +
            '<a class="cart-name" href="' + link + '">' + esc(item.name) + '</a>' +
            '<p class="cart-meta">Thương hiệu: ' + esc(item.product.thuong_hieu) + '<br>Dung tích: ' + v.dung_tich_ml + 'ml</p>' +
            '<span class="cart-status ' + status.cls + '">' + status.text + '</span>' +
            '</div>' +
            '<div class="cart-cell"><span class="cart-label">Đơn giá</span><span class="cart-price">' + formatPrice(v.gia_ban) + '</span></div>' +
            '<div class="cart-cell"><span class="cart-label">Số lượng</span>' +
            '<div class="qty">' +
            '<button type="button" data-action="minus" aria-label="Giảm số lượng"' + (soldOut || item.qty <= 1 ? " disabled" : "") + '>−</button>' +
            '<span>' + item.qty + '</span>' +
            '<button type="button" data-action="plus" aria-label="Tăng số lượng"' + (soldOut || item.qty >= v.so_luong ? " disabled" : "") + '>+</button>' +
            '</div></div>' +
            '<div class="cart-cell"><span class="cart-label">Thành tiền</span><span class="cart-line">' + formatPrice(line) + '</span></div>' +
            '<button class="cart-remove" type="button" data-action="remove" aria-label="Xóa ' + esc(item.name) + '">' + TRASH + ' Xóa</button>' +
            '</div>';
    }

    function render() {
        const cart = readCart();
        const items = Object.keys(cart).map(function (key) {
            return resolve(key, Math.max(0, Math.floor(Number(cart[key]) || 0)));
        }).filter(function (item) { return item.qty > 0; });

        // Giu so luong khong vuot ton kho
        items.forEach(function (item) {
            if (item.variant && item.variant.so_luong > 0 && item.qty > item.variant.so_luong) {
                item.qty = item.variant.so_luong;
                cart[item.key] = item.qty;
                writeCart(cart);
                toast("Số lượng " + item.name + " đã được điều chỉnh theo tồn kho.", "warning");
            }
        });

        const empty = items.length === 0;
        byId("cart-filled").hidden = empty;
        byId("cart-empty").hidden = !empty;
        refreshHeader();
        if (empty) { return; }

        byId("cart-list").innerHTML = items.map(rowHTML).join("");
        byId("cart-lines").textContent = items.length;

        // Tong tien (chi tinh san pham con hang)
        let count = 0;
        let subtotal = 0;
        let problem = false;
        items.forEach(function (item) {
            if (item.missing || item.variant.so_luong <= 0) { problem = true; return; }
            count += item.qty;
            subtotal += item.variant.gia_ban * item.qty;
        });
        const shipping = count > 0 ? SHIPPING_FEE : 0;
        byId("sum-count").textContent = count;
        byId("sum-subtotal").textContent = formatPrice(subtotal);
        byId("sum-ship").textContent = formatPrice(shipping);
        byId("sum-total").textContent = formatPrice(subtotal + shipping);

        const warning = byId("cart-warning");
        warning.hidden = !problem;
        warning.textContent = problem ? "Giỏ hàng có sản phẩm hết hàng hoặc không còn bán. Hãy xóa chúng để tiếp tục thanh toán." : "";
        byId("checkout").classList.toggle("is-disabled", problem || count === 0);
    }
    function render() {
        const cart = readCart();
        const items = Object.keys(cart).map(function (key) {
            return resolve(key, Math.max(0, Math.floor(Number(cart[key]) || 0)));
        }).filter(function (item) { return item.qty > 0; });

        // Giu so luong khong vuot ton kho
        items.forEach(function (item) {
            if (item.variant && item.variant.so_luong > 0 && item.qty > item.variant.so_luong) {
                item.qty = item.variant.so_luong;
                cart[item.key] = item.qty;
                writeCart(cart);
                toast("Số lượng " + item.name + " đã được điều chỉnh theo tồn kho.", "warning");
            }
        });

        const empty = items.length === 0;
        byId("cart-filled").hidden = empty;
        byId("cart-empty").hidden = !empty;
        refreshHeader();
        if (empty) { return; }

        byId("cart-list").innerHTML = items.map(rowHTML).join("");

        // Tong tien (chi tinh san pham con hang)
        let count = 0;
        let total = 0;
        let problem = false;
        items.forEach(function (item) {
            if (item.missing || item.variant.so_luong <= 0) { problem = true; return; }
            count += item.qty;
            total += item.variant.gia_ban * item.qty;
        });
        byId("sum-count").textContent = count;
        byId("sum-subtotal").textContent = formatPrice(total);
        byId("sum-total").textContent = formatPrice(total);

        const warning = byId("cart-warning");
        warning.hidden = !problem;
        warning.textContent = problem ? "Giỏ hàng có sản phẩm hết hàng hoặc không còn bán. Hãy xóa chúng để tiếp tục đặt hàng." : "";
        byId("checkout").classList.toggle("is-disabled", problem || count === 0);
    }

    function refreshHeader() {
        const badge = byId("cart-count");
        if (badge && window.Topaz) { badge.textContent = window.Topaz.cartTotal(); }
    }

    // 5. TANG, GIAM, XOA

    function change(key, delta) {
        const cart = readCart();
        const item = resolve(key, Number(cart[key]) || 0);
        const max = item.variant ? item.variant.so_luong : 0;
        const next = (Number(cart[key]) || 0) + delta;
        if (next > max) { toast("Chỉ còn " + max + " sản phẩm trong kho.", "warning"); return; }
        if (next < 1) { return; }
        cart[key] = next;
        writeCart(cart);
        render();
    }

    function remove(key) {
        const cart = readCart();
        delete cart[key];
        writeCart(cart);
        toast("Đã xóa sản phẩm khỏi giỏ hàng.", "info");
        render();
    }

    byId("cart-list").addEventListener("click", function (event) {
        const button = event.target.closest("button[data-action]");
        if (!button) { return; }
        const key = button.closest(".cart-row").dataset.key;
        if (button.dataset.action === "plus") { change(key, 1); }
        else if (button.dataset.action === "minus") { change(key, -1); }
        else if (button.dataset.action === "remove") { remove(key); }
    });

    byId("cart-clear").addEventListener("click", function () {
        if (!window.confirm("Xóa toàn bộ sản phẩm trong giỏ hàng?")) { return; }
        writeCart({});
        render();
    });

    // 6. KHOI TAO (cho common.js ve header xong roi cap nhat so tren icon gio)

    document.addEventListener("DOMContentLoaded", render);
})();