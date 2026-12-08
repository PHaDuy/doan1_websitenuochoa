"use strict";

/*
 * TOPAZ - QUAN LY THUONG HIEU
 * 1. Lay danh sach tu PostgreSQL qua PHP API
 * 2. Them thuong hieu
 * 3. Sua thuong hieu
 * 4. An / hien thuong hieu
 */

document.addEventListener("DOMContentLoaded", () => {
    // 1. LAY CAC THANH PHAN GIAO DIEN
    const root = document.getElementById("thuong_hieu");
    if (!root) return;

    const $ = id => document.getElementById(id);
    const tableBody = $("brands-table-body");
    const formCard = $("brands-form-card");
    const form = $("brands-form");
    const message = $("brands-message");
    const saveButton = $("brands-save");

    // Danh sach thuong hieu duoc lay tu PostgreSQL.
    let brands = [];

    // Moi trang hien thi toi da 20 thuong hieu.
    const PAGE_SIZE = 20;

    // Trang hien tai.
    let currentPage = 1;

    // Tu khoa dang tim (rong = hien tat ca).
    let searchKeyword = "";

    // Danh sach sau khi loc theo ten (chua chia trang).
    function getVisibleBrands() {
        const keyword = searchKeyword.toLowerCase();

        if (!keyword) return brands;

        return brands.filter(brand =>
            String(brand.ten_thuong_hieu)
                .toLowerCase()
                .includes(keyword)
        );
    }

    // 2. HIEN THI THONG BAO
    function notify(text, isError = false) {
        message.textContent = text;
        message.classList.toggle("is-error", isError);
        message.hidden = false;
    }

    // 3. GOI API PHP
    async function api(url, options = {}) {
        const method = options.method || "GET";
        const headers = {};

        // Yeu cau ghi du lieu phai kem CSRF token.
        if (method !== "GET") {
            const csrfResponse = await fetch("/csrf-token", {
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!csrfResponse.ok) {
                throw new Error("Không lấy được CSRF token.");
            }

            const csrf = await csrfResponse.json();
            headers["X-CSRF-Token"] = csrf.csrf_token;
        }

        const response = await fetch(url, {
            method,
            headers,
            body: options.body,
            credentials: "same-origin",
            cache: "no-store"
        });

        const raw = await response.text();
        let result;

        try {
            result = JSON.parse(raw);
        } catch {
            throw new Error(
                `API phản hồi không phải JSON (HTTP ${response.status}).`
            );
        }

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Không thể xử lý yêu cầu."
            );
        }

        return result.data;
    }

    // 4. TAO O DU LIEU AN TOAN
    function cell(row, text) {
        const td = document.createElement("td");
        td.textContent = String(text ?? "");
        row.append(td);
        return td;
    }

    // 5. TAO NUT THAO TAC
    function makeButton(label, className, onClick) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = label;
        button.addEventListener("click", onClick);
        return button;
    }

    // 6. MO FORM THEM / SUA
    function openForm(brand = null) {
        form.reset();

        $("brands-id").value = brand
            ? String(brand.id)
            : "";

        $("brands-name").value =
            brand?.ten_thuong_hieu || "";

        $("brands-form-title").textContent = brand
            ? "Sửa thương hiệu"
            : "Thêm thương hiệu mới";

        formCard.hidden = false;

        formCard.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        $("brands-name").focus({
            preventScroll: true
        });
    }

    // 7. DONG FORM
    function closeForm() {
        form.reset();
        formCard.hidden = true;
    }

    
    // 8. PHAN TRANG DANH SACH THUONG HIEU
    function renderPagination() {
        const pager = $("brands-pagination");
        if (!pager) return;

        pager.replaceChildren();

            const totalPages = Math.ceil(getVisibleBrands().length / PAGE_SIZE);

        // Chi hien phan trang khi co tu 2 trang.
        pager.hidden = totalPages <= 1;

        if (totalPages <= 1) return;

        // Ham tao nut chuyen trang.
        function pageButton(label, page, disabled = false) {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "brands-page-btn";
            button.textContent = label;
            button.disabled = disabled;

            if (page === currentPage && !disabled) {
                button.classList.add("is-active");
            }

            if (label === String(page)) {
                if (page === currentPage) {
                    button.setAttribute("aria-current", "page");
                }
            }

            button.addEventListener("click", () => {
                if (disabled || currentPage === page) return;

                currentPage = page;
                render();

                // Cuon ve dau danh sach sau khi chuyen trang.
                root.querySelector(".admin-card").scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            });

            return button;
        }

        // Nut trang truoc.
        pager.append(
            pageButton(
                "← Trước",
                currentPage - 1,
                currentPage === 1
            )
        );

        // Danh sach so trang: 1, 2, 3...
        for (let page = 1; page <= totalPages; page++) {
            pager.append(
                pageButton(String(page), page)
            );
        }

        // Nut trang sau.
        pager.append(
            pageButton(
                "Sau →",
                currentPage + 1,
                currentPage === totalPages
            )
        );
    }

    // 8. HIEN THI DANH SACH THEO TRANG
    function render() {
        tableBody.replaceChildren();

        const visibleBrands = getVisibleBrands();

        const totalPages = Math.max(
            1,
            Math.ceil(visibleBrands.length / PAGE_SIZE)
        );

        // Dam bao trang hien tai luon hop le.
        currentPage = Math.min(
            Math.max(currentPage, 1),
            totalPages
        );

        $("brands-count").textContent =
            `${visibleBrands.length} thương hiệu - Trang ${currentPage}/${totalPages}`;

        // Khong co thuong hieu.
        if (visibleBrands.length === 0) {
            const tr = document.createElement("tr");
            const td = cell(
                tr,
                searchKeyword
                    ? "Không tìm thấy thương hiệu phù hợp."
                    : "Chưa có thương hiệu nào."
            );

            td.colSpan = 5;
            td.className = "empty-table";

            tableBody.append(tr);
            renderPagination();
            return;
        }

        // Xac dinh vi tri bat dau va ket thuc.
        const start = (currentPage - 1) * PAGE_SIZE;
        const end = start + PAGE_SIZE;

        // Chi lay 20 thuong hieu cua trang hien tai.
        const pageBrands = visibleBrands.slice(start, end);

        const fragment = document.createDocumentFragment();

        pageBrands.forEach((brand, index) => {
            const tr = document.createElement("tr");

            // STT lien tuc giua cac trang.
            cell(tr, start + index + 1);
            cell(tr, brand.ten_thuong_hieu);
            cell(tr, brand.so_san_pham);

            // Trang thai An / Hien.
            const active = Number(brand.trang_thai) === 1;
            const statusCell = cell(tr, "");

            const status = document.createElement("span");

            status.className = "brands-status" +
                (active ? "" : " is-hidden");

            status.textContent = active
                ? "Đang hiển thị"
                : "Đã ẩn";

            statusCell.append(status);

            // Cac nut thao tac.
            const actionCell = cell(tr, "");
            const actions = document.createElement("div");

            actions.className = "brands-actions";

            actions.append(
                makeButton(
                    "Sửa",
                    "pm-btn",
                    () => openForm(brand)
                ),
                makeButton(
                    active ? "Ẩn" : "Hiện",
                    "pm-btn",
                    () => toggleStatus(brand)
                )
            );

            actionCell.append(actions);
            fragment.append(tr);
        });

        tableBody.append(fragment);

        // Cap nhat cac nut phan trang.
        renderPagination();
    }

    // 9. TAI DANH SACH TU POSTGRESQL
    async function loadBrands() {
        const data = await api("/admin/brands/list");

        brands = Array.isArray(data?.brands)
            ? data.brands
            : [];

        render();
    }

    // 10. AN / HIEN THUONG HIEU
    async function toggleStatus(brand) {
        const active = Number(brand.trang_thai) === 1;
        const action = active ? "ẩn" : "hiển thị";

        
        const accepted = await window.TopazAdmin.confirmAction({
            title: active
                ? "Ẩn thương hiệu?"
                : "Hiển thị thương hiệu?",

            message:
                `Bạn muốn ${action} thương hiệu "${brand.ten_thuong_hieu}"?`,

            confirmText: active
                ? "Ẩn thương hiệu"
                : "Hiển thị",

            tone: active ? "danger" : "primary"
        });

        if (!accepted) return;


        const body = new FormData();
        body.set("id", String(brand.id));
        body.set("trang_thai", active ? "0" : "1");

        try {
            await api("/admin/brands/status", {
                method: "POST",
                body
            });

            await loadBrands();

            notify(
                `Đã cập nhật trạng thái: ${brand.ten_thuong_hieu}.`
            );
        } catch (error) {
            notify(error.message, true);
        }
    }

    // 11. XU LY CAC NUT GIAO DIEN
    $("brands-add").addEventListener("click", () => {
        openForm();
    });

    $("brands-refresh").addEventListener("click", () => {
        // Dat lai tu dau: bo tu khoa, xoa o tim kiem, ve trang 1.
        searchKeyword = "";
        $("brands-search-input").value = "";
        currentPage = 1;

        loadBrands().catch(error => {
            notify(error.message, true);
        });
    });

    // Tim kiem thuong hieu (bam nut hoac Enter).
    // Loc tren danh sach da tai san, khong goi lai server.
    $("brands-search-form").addEventListener("submit", event => {
        event.preventDefault();

        searchKeyword = $("brands-search-input").value.trim();
        currentPage = 1;

        render();
    });

    $("brands-cancel").addEventListener("click", () => {
        closeForm();
    });

    // 12. LUU THUONG HIEU
    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!form.reportValidity()) return;

        saveButton.disabled = true;

        try {
            await api("/admin/brands/save", {
                method: "POST",
                body: new FormData(form)
            });

            await loadBrands();
            closeForm();

            notify("Đã lưu thương hiệu thành công.");

        } catch (error) {
            notify(error.message, true);
        } finally {
            saveButton.disabled = false;
        }
    });

    // 13. TAI DU LIEU KHI MO TRANG
    loadBrands().catch(error => {
        notify(error.message, true);
    });
});
