"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const section = document.getElementById("san_pham");
    if (!section) return;

    const $ = id => document.getElementById(id);
    const form = $("pm-form");
    const table = $("pm-table-body");
    const panel = $("pm-form-panel");
    const imageContainer = $("pm-existing-images");

    let csrfToken = null;

    const esc = value => String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]
    );

    const isTrue = value =>
        [true, 1, "1", "t", "true"].includes(value);

    const money = value =>
        Number(value).toLocaleString("vi-VN") + " ₫";

    function notify(message, error = false) {
        const box = $("pm-message");

        box.hidden = false;
        box.classList.toggle("is-error", error);
        box.textContent = message;
    }

    // Goi API backend.
    async function api(url, options = {}) {
        const method = options.method || "GET";
        const headers = {};
        if (method !== "GET") {
            if (!csrfToken) {
                const csrfResponse = await fetch("/csrf-token", {
                    credentials: "same-origin",
                    cache: "no-store"
                });
                if (!csrfResponse.ok) {
                    throw new Error("Không lấy được CSRF token");
                }
                const csrf = await csrfResponse.json();
                csrfToken = csrf.csrf_token;
            }
            headers["X-CSRF-Token"] = csrfToken;
        }
        const response = await fetch(url, {
            method,
            headers,
            body: options.body,
            credentials: "same-origin",
            cache: "no-store"
        });
        const text = await response.text();
        let result;
        try {
            result = JSON.parse(text);
        } catch {
            throw new Error(
                "HTTP " + response.status + ": " + text.slice(0, 120)
            );
        }
        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Yêu cầu không thành công"
            );
        }
        return result.data;
    }

    // Lay thuong hieu cho datalist.
    async function loadProductOptions() {
        const data = await api("/api/product-options");

        function populateSelect(id, values, placeholder) {
            const select = document.getElementById(id);

            // Giữ lại giá trị đang được chọn nếu form đang mở.
            const currentValue = select.value;

            select.replaceChildren();

            const firstOption = document.createElement("option");
            firstOption.value = "";
            firstOption.textContent = placeholder;

            select.appendChild(firstOption);

            values.forEach(value => {
                const option = document.createElement("option");

                option.value = value;
                option.textContent = value;

                select.appendChild(option);
            });

            if (values.includes(currentValue)) {
                select.value = currentValue;
            }
        }

        populateSelect(
            "pm-brand",
            data.brands,
            "-- Chọn thương hiệu --"
        );

        populateSelect(
            "pm-origin",
            data.origins,
            "-- Chọn xuất xứ --"
        );
    }


    // Hien thi bang danh sach san pham.
    async function loadList() {
        const products = await api("/admin/products/list");

        if (!products.length) {
            table.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-table">
                        Chưa có sản phẩm. Nhấn + Thêm sản phẩm
                        để bắt đầu.
                    </td>
                </tr>
            `;
            return;
        }

        table.innerHTML = products.map(product => {
            const active = isTrue(product.dang_kinh_doanh);

            return `
                <tr>
                    <td>
                        ${product.anh
                            ? `<img class="pm-product-img"
                                src="${esc(product.anh)}" alt="">`
                            : `<span class="pm-no-image">Chưa có</span>`
                        }
                    </td>

                    <td>
                        <strong>${esc(product.ten_san_pham)}</strong>
                        <small>#${Number(product.id)}</small>
                    </td>

                    <td>${esc(product.ten_thuong_hieu)}</td>
                    <td>${Number(product.dung_tich_ml)}ml</td>
                    <td>${money(product.gia_ban)}</td>
                    <td>${Number(product.so_luong)}</td>

                    <td>
                        <span class="pm-status
                            ${active ? "" : "is-hidden"}">
                            ${active ? "Đang bán" : "Đã ẩn"}
                        </span>
                    </td>

                    <td>
                        <div class="pm-table-actions">
                            <button type="button" class="pm-btn"
                                data-action="edit"
                                data-id="${Number(product.id)}">
                                Sửa
                            </button>

                            <button type="button" class="pm-btn"
                                data-action="status"
                                data-id="${Number(product.id)}">
                                ${active ? "Ẩn" : "Hiện"}
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // Mo form them moi.
    function openNew() {
        form.reset();

        $("pm-id").value = "";
        $("pm-form-title").textContent = "Thêm sản phẩm mới";

        imageContainer.replaceChildren();
        panel.hidden = false;

        panel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function closeForm() {
        panel.hidden = true;
        form.reset();
    }

    // Hien thi anh da luu.
    function renderImages(images, id) {
        imageContainer.replaceChildren();

        images.forEach(image => {
            const card = document.createElement("div");
            card.className = "pm-image-card";

            const preview = document.createElement("img");
            preview.src = image.duong_dan_anh;
            preview.alt = "Ảnh sản phẩm";

            const caption = document.createElement("p");
            caption.textContent = isTrue(image.anh_chinh)
                ? "Ảnh chính"
                : "Ảnh phụ";

            const main = document.createElement("button");
            main.type = "button";
            main.className = "pm-btn";
            main.textContent = "Đặt ảnh chính";
            main.disabled = isTrue(image.anh_chinh);

            main.addEventListener("click", () => {
                changeImage("cover", id, image.id);
            });

            const del = document.createElement("button");
            del.type = "button";
            del.className = "pm-btn";
            del.textContent = "Xóa ảnh";

            del.addEventListener("click", () => {
                if (confirm("Xóa ảnh này khỏi sản phẩm?")) {
                    changeImage("delete-image", id, image.id);
                }
            });

            card.append(preview, caption, main, del);
            imageContainer.appendChild(card);
        });
    }

    // Mo form sua va dien du lieu da co.
    async function openEdit(id) {
        const p = await api(
            "/admin/products/detail?id=" + encodeURIComponent(id)
        );

        form.reset();

        $("pm-id").value = p.id;
        $("pm-name").value = p.ten_san_pham || "";
        $("pm-brand").value = p.ten_thuong_hieu || "";
        $("pm-gender").value = p.gioi_tinh || "";
        $("pm-origin").value = p.xuat_xu || "";
        $("pm-concentration").value = p.nong_do || "";
        $("pm-size").value = p.dung_tich_ml;
        $("pm-price").value = p.gia_ban;
        $("pm-stock").value = p.so_luong;

        $("pm-status").value =
            isTrue(p.dang_kinh_doanh) ? "1" : "0";

        $("pm-family").value = p.groups.join(", ");
        $("pm-style").value = p.phong_cach || "";
        $("pm-period").value = p.thoi_diem_su_dung || "";
        $("pm-notes").value = p.notes.join(", ");
        $("pm-description").value = p.mo_ta || "";

        section.querySelectorAll('input[name="mua[]"]')
            .forEach(input => {
                input.checked = p.seasons.includes(input.value);
            });

        $("pm-form-title").textContent =
            "Sửa sản phẩm #" + p.id;

        renderImages(p.images, p.id);

        panel.hidden = false;
        panel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // Dat anh chinh / xoa anh.
    async function changeImage(action, productId, imageId) {
        const body = new FormData();

        body.set("id", productId);
        body.set("image_id", imageId);

        try {
            await api("/admin/products/" + action, {
                method: "POST",
                body
            });

            await openEdit(productId);
            await loadList();

            notify("Cập nhật ảnh thành công");
        } catch (error) {
            notify(error.message, true);
        }
    }

    // Xu ly nut Sua va An/Hien trong bang.
    table.addEventListener("click", async event => {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const id = button.dataset.id;

        try {
            if (button.dataset.action === "edit") {
                await openEdit(id);
            }

            if (button.dataset.action === "status") {
                if (!confirm(
                    "Đổi trạng thái kinh doanh của sản phẩm này?"
                )) return;

                const body = new FormData();
                body.set("id", id);

                await api("/admin/products/status", {
                    method: "POST",
                    body
                });

                await loadList();
                notify("Đã cập nhật trạng thái kinh doanh");
            }
        } catch (error) {
            notify(error.message, true);
        }
    });

    // Gui form de luu vao PostgreSQL.
    form.addEventListener("submit", async event => {
        event.preventDefault();

        const button = $("pm-save");
        button.disabled = true;

        try {
            const result = await api("/admin/products/save", {
                method: "POST",
                body: new FormData(form)
            });

            await loadList();
            await loadProductOptions();
            await openEdit(result.id);

            $("pm-files").value = "";

            notify("Đã lưu sản phẩm thành công vào PostgreSQL");
        } catch (error) {
            notify(error.message, true);
        } finally {
            button.disabled = false;
        }
    });

    $("pm-add").addEventListener("click", openNew);
    $("pm-cancel").addEventListener("click", closeForm);
    $("pm-cancel-bottom").addEventListener("click", closeForm);

    $("pm-refresh").addEventListener("click", () => {
        loadList().catch(error => notify(error.message, true));
    });

    Promise.all([loadProductOptions(), loadList()])
        .catch(error => notify(error.message, true));
});
