"use strict";

/*
 * TOPAZ PERFUMES - GIO HANG
 */

document.addEventListener("DOMContentLoaded", () => {

    // 1. CAC THANH PHAN GIAO DIEN
    const list = document.getElementById("cart-list");
    const empty = document.getElementById("cart-empty");
    const message = document.getElementById("cart-message");
    const checkout = document.getElementById("checkout-button");
    // Mo trang thanh toan rieng khi nhan nut.
    checkout.addEventListener("click", () => {
        // Khong cho di tiep khi nut dang bi khoa.
        if (checkout.disabled) {
            return;
        }
        window.location.assign("thanh_toan.html");
    });

    const formatMoney = value =>
        Number(value).toLocaleString("vi-VN") + " ₫";
    let busy = false;

    // Tao phan tu HTML an toan, khong chen chuoi nguoi dung vao innerHTML.
    function element(tag, className = "", content = null) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (content !== null) node.textContent = String(content);
        return node;
    }

    // 2. HIEN THI THONG BAO
    function notify(text, success = false) {
        message.textContent = text;
        message.hidden = !text;
        message.classList.toggle("is-success", success);
    }

    // 3. GOI API VA DOC JSON
    async function request(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            cache: "no-store",
            ...options
        });
        if (response.status === 401) {
            window.location.assign("dang_nhap.html");
            throw new Error("Vui lòng đăng nhập.");
        }
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
            throw new Error(
                result?.message || "Không thể kết nối hệ thống giỏ hàng."
            );
        }
        return result.data;
    }

    // 4. GUI YEU CAU THAY DOI GIO HANG
    async function changeCart(action, productId, quantity = 1) {
        if (busy) return;

        busy = true;
        notify("");

        try {
            // Lay token tu PHP Session.
            const tokenResponse = await fetch("/csrf-token", {
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!tokenResponse.ok) {
                throw new Error("Không lấy được CSRF token.");
            }

            const token = await tokenResponse.json();

            // Them, cap nhat hoac xoa trong PostgreSQL.
            const data = await request("/api/cart", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": token.csrf_token
                },
                body: JSON.stringify({
                    action,
                    product_id: productId,
                    quantity
                })
            });

            renderCart(data);
            notify("Giỏ hàng đã được cập nhật.", true);

            // Dong bo so luong tren Header.
            if (window.Topaz?.updateCartCount) {
                window.Topaz.updateCartCount();
            }

        } catch (error) {
            notify(error.message);
            console.error("TOPAZ CART:", error);

        } finally {
            busy = false;
        }
    }

    // 5. TAO MOT DONG SAN PHAM
    function makeItem(item) {
        const row = element("article", "cart-item");

        // Anh san pham.
        const photoLink = element("a", "cart-item-photo");
        photoLink.href = "chi_tiet_san_pham.html?id="
            + encodeURIComponent(item.id);

        const fallback = () =>
            element("span", "cart-photo-fallback", "Chưa có ảnh");

        if (
            typeof item.image === "string"
            && item.image.startsWith("/")
            && !item.image.startsWith("//")
        ) {
            const img = element("img");
            img.src = item.image;
            img.alt = item.name;
            img.loading = "lazy";
            img.addEventListener("error", () => {
                img.replaceWith(fallback());
            });
            photoLink.appendChild(img);
        } else {
            photoLink.appendChild(fallback());
        }

        // Ten, thuong hieu, dung tich, gia.
        const info = element("div", "cart-item-info");

        info.appendChild(
            element("p", "cart-item-brand", item.brand)
        );

        const heading = element("h3", "cart-item-name");
        const nameLink = element("a", "", item.name);
        nameLink.href = photoLink.href;
        heading.appendChild(nameLink);
        info.appendChild(heading);

        info.appendChild(
            element("p", "cart-item-size", "Dung tích: " + item.size + "ml")
        );

        info.appendChild(
            element("p", "cart-item-price", formatMoney(item.price))
        );

        if (!item.available) {
            info.appendChild(
                element(
                    "p",
                    "cart-item-warning",
                    "Số lượng trong giỏ vượt tồn kho hoặc sản phẩm ngừng bán."
                )
            );
        }

        // Cac nut tang / giam.
        const actions = element("div", "cart-item-actions");
        const quantityBox = element("div", "cart-quantity");

        const minus = element("button", "", "−");
        minus.type = "button";
        minus.disabled = item.quantity <= 1;
        minus.setAttribute("aria-label", "Giảm số lượng");

        const number = element("span", "", item.quantity);

        const plus = element("button", "", "+");
        plus.type = "button";
        plus.disabled = item.quantity >= item.stock
            || item.quantity >= 99;
        plus.setAttribute("aria-label", "Tăng số lượng");

        minus.addEventListener("click", () => {
            changeCart("set", item.id, item.quantity - 1);
        });

        plus.addEventListener("click", () => {
            changeCart("set", item.id, item.quantity + 1);
        });

        quantityBox.append(minus, number, plus);

        // Thanh tien = don gia x so luong.
        const lineTotal = element(
            "strong",
            "cart-line-total",
            formatMoney(item.line_total)
        );

        // Xoa san pham.
        const remove = element("button", "cart-remove", "Xóa sản phẩm");
        remove.type = "button";

        remove.addEventListener("click", async () => {
            const accepted = await window.Topaz.confirmAction({
                title: "Xóa sản phẩm?",
                message: `Bạn có chắc muốn xóa "${item.name}" khỏi giỏ hàng?`,
                confirmText: "Xóa sản phẩm",
                cancelText: "Giữ lại"
            });

            if (!accepted) return;

            await changeCart("remove", item.id);
        });

        actions.append(quantityBox, lineTotal, remove);
        row.append(photoLink, info, actions);

        return row;
    }

    // 6. HIEN THI TOAN BO GIO HANG
    function renderCart(data) {
        const items = Array.isArray(data.items) ? data.items : [];

        list.replaceChildren();

        for (const item of items) {
            list.appendChild(makeItem(item));
        }

        const isEmpty = items.length === 0;

        empty.hidden = !isEmpty;

        document.getElementById("cart-item-count").textContent =
            isEmpty
                ? "Chưa có sản phẩm trong giỏ"
                : `${items.length} loại sản phẩm · ${data.count} sản phẩm`;

        document.getElementById("summary-count").textContent =
            data.count;

        document.getElementById("summary-subtotal").textContent =
            formatMoney(data.subtotal);

        // 1. Tong tien san pham lay tu PostgreSQL.
        const subtotal = Number(data.subtotal || 0);

        // 2. Phi giao hang co dinh 30.000 VND.
        // Gio hang rong thi khong tinh phi.
        const shippingFee = isEmpty ? 0 : 30000;

        // 3. Tong thanh toan COD.
        const grandTotal = subtotal + shippingFee;

        // 4. Hien thi tong tien hang.
        document.getElementById("summary-total").textContent =
            formatMoney(subtotal);

        // 5. Hien thi phi giao hang.
        document.getElementById("cart-fixed-shipping").textContent =
            formatMoney(shippingFee);

        // 6. Hien thi tong thanh toan bao gom phi.
        document.getElementById("cart-grand-total").textContent =
            formatMoney(grandTotal);

        // 7. Kiem tra san pham khong du ton kho.
        const hasUnavailable = items.some(item => !item.available);

        // 8. Khong cho thanh toan neu gio rong hoac het hang.
        checkout.disabled = isEmpty || hasUnavailable;

        // 9. Chi hien canh bao khi can thiet.
        const hint = document.getElementById("checkout-hint");

        hint.hidden = !hasUnavailable;

        hint.textContent = hasUnavailable
            ? "Có sản phẩm vượt tồn kho hoặc ngừng bán. Vui lòng điều chỉnh."
            : "";

    }

    // 7. TAI DU LIEU KHI MO TRANG
    async function loadCart() {
        list.replaceChildren(
            element("p", "", "Đang tải dữ liệu giỏ hàng...")
        );

        try {
            const data = await request("/api/cart");
            renderCart(data);

        } catch (error) {
            list.replaceChildren();
            notify(error.message);
        }
    }

    loadCart();
});
