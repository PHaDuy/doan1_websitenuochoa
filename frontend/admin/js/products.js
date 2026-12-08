"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const section = document.getElementById("san_pham");
    if (!section) return;

    const $ = id => document.getElementById(id);
    const form = $("pm-form");
    const table = $("pm-table-body");
    const panel = $("pm-form-panel");
    const imageContainer = $("pm-existing-images");
    // Kiem tra co dang o trang them/sua rieng hay khong.
    const isFormPage =
        window.location.pathname === "/admin/product-form";

    // Trang hien tai cua bang san pham.
    const urlParams = new URLSearchParams(
        window.location.search
    );

    let currentPage = Math.max(
        1,
        Number.parseInt(
            urlParams.get("pm_page"),
            10
        ) || 1
    );
    // Tu khoa dang tim (rong = hien tat ca).
    let searchKeyword = "";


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

    // ==========================================
    // DINH DANG GIA BAN KHI NHAP
    // ==========================================

    const priceInput = $("pm-price");

    // Chuyen chuoi so thanh dang 2.000.000
    function formatPriceInput(value) {
        const digits = String(value ?? "")
            .replace(/[^0-9]/g, "")
            .slice(0, 10);

        return digits.replace(
            /\B(?=(\d{3})+(?!\d))/g,
            "."
        );
    }

    // Dinh dang gia lay tu PostgreSQL.
    // VD: "6300000.00" -> "6.300.000".
    function formatStoredPrice(value) {
        const number = Number(value);

        if (
            !Number.isFinite(number) ||
            number < 0
        ) {
            return "";
        }

        return formatPriceInput(
            String(Math.trunc(number))
        );
    }

    // Tu dong them dau cham khi nguoi dung nhap.
    priceInput.addEventListener("input", () => {

        const oldValue = priceInput.value;

        // Vi tri con tro truoc khi dinh dang.
        const oldCaret =
            priceInput.selectionStart ?? oldValue.length;

        // Dem so chu so dung truoc con tro.
        const digitsBeforeCaret = oldValue
            .slice(0, oldCaret)
            .replace(/[^0-9]/g, "")
            .length;

        const formatted = formatPriceInput(oldValue);

        priceInput.value = formatted;

        // Khoi phuc vi tri con tro.
        let newCaret = 0;
        let count = 0;

        while (
            newCaret < formatted.length &&
            count < digitsBeforeCaret
        ) {
            if (/[0-9]/.test(formatted[newCaret])) {
                count++;
            }

            newCaret++;
        }

        if (formatted[newCaret] === ".") {
            newCaret++;
        }

        priceInput.setSelectionRange(
            newCaret,
            newCaret
        );
    });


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

        // NAP NHOM HUONG TU POSTGRESQL
        const groupContainer = $("pm-family-options");
        groupContainer.replaceChildren();

        if (!Array.isArray(data.groups)) {
            throw new Error("Danh mục nhóm hương không hợp lệ");
        }

        data.groups.forEach(groupName => {
            const label = document.createElement("label");

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.value = groupName;
            checkbox.name = "nhom_huong_lua_chon[]";

            label.append(
                checkbox,
                document.createTextNode(groupName)
            );

            groupContainer.append(label);
        });

    }


    // TAO CAC NUT PHAN TRANG
    function renderPagination(totalPages) {
        const pagination = $("pm-pagination");

        pagination.replaceChildren();
        pagination.hidden = totalPages <= 1;

        if (totalPages <= 1) return;

        function addButton(
            label,
            page,
            disabled = false,
            active = false
        ) {
            const button = document.createElement("button");

            button.type = "button";
            button.textContent = label;
            button.dataset.page = String(page);
            button.disabled = disabled;

            if (active) {
                button.classList.add("is-active");
                button.setAttribute("aria-current", "page");
            }

            pagination.appendChild(button);
        }

        // Nut trang truoc.
        addButton(
            "‹ Trước",
            currentPage - 1,
            currentPage <= 1
        );

        // Trang dau, trang cuoi va cac trang lan can.
        const pages = new Set([1, totalPages]);

        for (
            let i = Math.max(1, currentPage - 2);
            i <= Math.min(totalPages, currentPage + 2);
            i++
        ) {
            pages.add(i);
        }

        let previous = 0;

        [...pages].sort((a, b) => a - b)
            .forEach(page => {

                if (previous && page - previous > 1) {
                    const dots = document.createElement("span");
                    dots.className = "pm-dots";
                    dots.textContent = "…";
                    pagination.append(dots);
                }

                addButton(
                    String(page),
                    page,
                    false,
                    page === currentPage
                );

                previous = page;
            });

        // Nut trang sau.
        addButton(
            "Sau ›",
            currentPage + 1,
            currentPage >= totalPages
        );
    }

    // Hien thi bang danh sach san pham.
    async function loadList() {

        // Goi PostgreSQL voi so trang hien tai.
                const data = await api(
            "/admin/products/list?page=" + currentPage +
            (searchKeyword
                ? "&q=" + encodeURIComponent(searchKeyword)
                : "")
        );

        // Backend tra ve danh sach va thong tin phan trang.
        const products = data.products;

        currentPage = Number(data.page);

        // Hien thi nut trang.
        renderPagination(Number(data.total_pages));



        if (!products.length) {
            const emptyText = searchKeyword
                ? "Không tìm thấy sản phẩm phù hợp."
                : "Chưa có sản phẩm. Nhấn + Thêm sản phẩm.";

            table.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-table">
                        ${emptyText}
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

    // XU LY BAM NUT PHAN TRANG
    $("pm-pagination").addEventListener("click", event => {

        const button = event.target.closest(
            "button[data-page]"
        );

        if (!button || button.disabled) return;

        const page = Number(button.dataset.page);

        if (!Number.isInteger(page) || page < 1) return;

        // Cap nhat trang.
        currentPage = page;

        // Luu so trang tren URL.
        const url = new URL(window.location.href);

        url.searchParams.set(
            "pm_page",
            String(currentPage)
        );

        window.history.replaceState(
            null,
            "",
            url.pathname + url.search + url.hash
        );

        // Lay du lieu cua trang moi.
        loadList().catch(error => {
            notify(error.message, true);
        });

        // Cuon len khu vuc danh sach.
        $("pm-list-panel").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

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

    
    // QUAY LAI DANH SACH SAN PHAM
    function closeForm() {

        const params = new URLSearchParams(
            window.location.search
        );

        const backPage = Math.max(
            1,
            Number.parseInt(
                params.get("from_page"),
                10
            ) || 1
        );

        window.location.href =
            "/admin?pm_page=" + backPage + "#san_pham";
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

            
            del.addEventListener("click", async () => {

                const accepted = await window.TopazAdmin.confirmAction({
                    title: "Xóa ảnh sản phẩm?",

                    message: "Xóa ảnh này khỏi sản phẩm?",

                    confirmText: "Xóa ảnh"
                });

                if (accepted) {
                    await changeImage("delete-image", id, image.id);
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
        $("pm-price").value = formatStoredPrice(p.gia_ban);
        $("pm-stock").value = p.so_luong;

        $("pm-status").value =
            isTrue(p.dang_kinh_doanh) ? "1" : "0";

        // DANH DAU NHOM HUONG CUA SAN PHAM DANG SUA
        const currentGroups = new Set(p.groups || []);
        $("pm-family-options")
            .querySelectorAll('input[type="checkbox"]')
            .forEach(checkbox => {
                checkbox.checked = currentGroups.has(
                    checkbox.value
                );
            });
        $("pm-style").value = p.phong_cach || "";
        $("pm-period").value = p.thoi_diem_su_dung || "";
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

                // Chuyen sang trang sua san pham rieng.
                window.location.href =
                    "/admin/product-form?id=" +
                    encodeURIComponent(id) +
                    "&from_page=" + currentPage;

                return;
            }

            if (button.dataset.action === "status") {
                
            const accepted = await window.TopazAdmin.confirmAction({
                title: "Đổi trạng thái sản phẩm?",

                message:
                    "Đổi trạng thái kinh doanh của sản phẩm này?",

                confirmText: "Xác nhận thay đổi",

                tone: "primary"
            });

            if (!accepted) return;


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
            // Lay du lieu bieu mau.
            const body = new FormData(form);

            // Gia hien thi: 2.000.000
            // Gia gui Backend: 2000000
            const rawPrice = priceInput.value.replace(
                /[^0-9]/g,
                ""
            );

            // Kiem tra gia tri gia ban.
            if (!/^[0-9]{1,10}$/.test(rawPrice)) {
                throw new Error(
                    "Giá bán không hợp lệ. Vui lòng kiểm tra lại."
                );
            }

            // Thay gia da format bang chuoi so thuan.
            body.set("gia_ban", rawPrice);

            // Gui du lieu toi PHP Backend.
            
            // LAY CAC NHOM HUONG DA CHON
            const selectedGroups = [
                ...$("pm-family-options").querySelectorAll(
                    'input[type="checkbox"]:checked'
                )
            ].map(input => input.value);

            // THEM NHOM HUONG VAO BODY DA KHAI BAO O TREN
            body.set("nhom_huong", selectedGroups.join(", "));

            // GUI DU LIEU TOI PHP BACKEND
            const result = await api("/admin/products/save", {
                method: "POST",
                body
            });


            // Nap lai danh muc va du lieu vua luu.
            await loadProductOptions();
            await openEdit(result.id);

            // Sau khi them moi, URL chuyen sang trang sua.
            // Giu nguyen from_page de quay ve dung trang.
            const url = new URL(window.location.href);

            url.searchParams.set(
                "id",
                String(result.id)
            );

            window.history.replaceState(
                null,
                "",
                url.pathname + url.search
            );


            $("pm-files").value = "";

            notify("Đã lưu sản phẩm thành công");
        } catch (error) {
            notify(error.message, true);
        } finally {
            button.disabled = false;
        }
    });

    // MO TRANG THEM SAN PHAM RIENG
    $("pm-add").addEventListener("click", () => {

        window.location.href =
            "/admin/product-form?from_page=" + currentPage;
    });

    $("pm-cancel").addEventListener("click", closeForm);
    $("pm-cancel-bottom").addEventListener("click", closeForm);

    $("pm-refresh").addEventListener("click", () => {
        // Dat lai tu dau: bo tu khoa, xoa o tim kiem, ve trang 1.
        searchKeyword = "";
        const searchInput = $("pm-search-input");
        if (searchInput) searchInput.value = "";

        currentPage = 1;

        const url = new URL(window.location.href);
        url.searchParams.set("pm_page", "1");
        window.history.replaceState(
            null,
            "",
            url.pathname + url.search + url.hash
        );
        loadList().catch(error => notify(error.message, true));
    });

    // Tim kiem san pham (bam nut hoac Enter).
    const searchForm = $("pm-search-form");

    if (searchForm) {
        searchForm.addEventListener("submit", event => {
            event.preventDefault();

            searchKeyword = $("pm-search-input").value.trim();
            currentPage = 1;

            // Dong bo so trang tren URL ve 1.
            const url = new URL(window.location.href);
            url.searchParams.set("pm_page", "1");

            window.history.replaceState(
                null,
                "",
                url.pathname + url.search + url.hash
            );

            loadList().catch(error => {
                notify(error.message, true);
            });
        });
    }
    
    // KHOI TAO TRANG QUAN LY SAN PHAM

    if (isFormPage) {

        // Che do trang them/sua san pham rieng.
        document.body.classList.add("pm-form-mode");

        // Khong hien danh sach san pham.
        $("pm-list-panel").hidden = true;

        // Khong hien nut Them san pham tren trang form.
        $("pm-add").hidden = true;

        // Hien thi bieu mau.
        panel.hidden = false;

        const params = new URLSearchParams(
            window.location.search
        );

        const id = params.get("id");

        // Thay tieu de cua trang.
        const heading = section.querySelector(
            ".pm-heading h2"
        );

        heading.textContent = id
            ? "Chỉnh sửa sản phẩm"
            : "Thêm sản phẩm";

        // Nap danh muc truoc khi nap chi tiet san pham.
        loadProductOptions()
            .then(async () => {

                if (id) {
                    // Co ID: nap du lieu cu de sua.
                    await openEdit(id);
                } else {
                    // Khong co ID: tao san pham moi.
                    openNew();
                }

            })
            .catch(error => {
                notify(error.message, true);
            });

    } else {

        // Che do danh sach san pham Admin.
        panel.hidden = true;

        loadList().catch(error => {
            notify(error.message, true);
        });
    }

});
