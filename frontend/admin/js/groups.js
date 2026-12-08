"use strict";

/*
 * TOPAZ - QUAN LY NHOM HUONG
 *
 * Chuc nang:
 * 1. Tai danh sach nhom huong tu PostgreSQL
 * 2. Them nhom huong
 * 3. Sua nhom huong
 * 4. Xoa nhom huong khong co san pham lien ket
 * 5. Phan trang 20 nhom huong/trang
 */

document.addEventListener("DOMContentLoaded", () => {

    // 1. LAY CAC THANH PHAN HTML
    const root = document.getElementById("nhom_huong");
    if (!root) return;

    const $ = id => document.getElementById(id);

    const tableBody = $("groups-table-body");
    const formCard = $("groups-form-card");
    const form = $("groups-form");
    const saveButton = $("groups-save");
    const message = $("groups-message");
    const pager = $("groups-pagination");

    // 2. KHAI BAO DU LIEU PHAN TRANG
    const PAGE_SIZE = 20;

    let groups = [];
    let currentPage = 1;

    // Tu khoa dang tim (rong = hien tat ca).
    let searchKeyword = "";

    // Danh sach sau khi loc theo ten (chua chia trang).
    function getVisibleGroups() {
        const keyword = searchKeyword.toLowerCase();

        if (!keyword) return groups;

        return groups.filter(group =>
            String(group.ten_nhom_huong)
                .toLowerCase()
                .includes(keyword)
        );
    }

    // 3. HIEN THI THONG BAO
    function notify(text, isError = false) {
        message.textContent = text;

        message.classList.toggle(
            "is-error",
            isError
        );

        message.hidden = false;
    }

    // 4. GOI API PHP
    async function api(path, options = {}) {
        const method = options.method || "GET";
        const headers = {};

        // POST bat buoc co CSRF token.
        if (method !== "GET") {
            const tokenResponse = await fetch("/csrf-token", {
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!tokenResponse.ok) {
                throw new Error(
                    "Không lấy được CSRF token."
                );
            }

            const tokenData = await tokenResponse.json();

            if (!tokenData.csrf_token) {
                throw new Error(
                    "CSRF token không hợp lệ."
                );
            }

            headers["X-CSRF-Token"] = tokenData.csrf_token;
        }

        // Gui yeu cau den Backend.
        const response = await fetch(path, {
            method,
            body: options.body,
            headers,
            credentials: "same-origin",
            cache: "no-store"
        });

        const raw = await response.text();
        let result;

        try {
            result = JSON.parse(raw);
        } catch {
            if (
                response.status === 401 ||
                response.status === 403
            ) {
                throw new Error(
                    "Phiên đăng nhập hết hạn hoặc không đủ quyền Admin."
                );
            }

            throw new Error(
                `API trả về dữ liệu không hợp lệ (HTTP ${response.status}).`
            );
        }

        if (!response.ok || result.success !== true) {
            throw new Error(
                result.message ||
                `Yêu cầu thất bại (HTTP ${response.status}).`
            );
        }

        return result.data;
    }

    // 5. TAO O DU LIEU CHO BANG
    function cell(row, value) {
        const td = document.createElement("td");

        td.textContent = String(value ?? "");

        row.append(td);

        return td;
    }

    // 6. TAO NUT THAO TAC
    function button(label, handler, extraClass = "") {
        const el = document.createElement("button");

        el.type = "button";
        el.className = `pm-btn ${extraClass}`.trim();
        el.textContent = label;

        el.addEventListener("click", handler);

        return el;
    }

    // 7. MO FORM THEM HOAC SUA
    function openForm(group = null) {
        form.reset();

        $("groups-id").value = group
            ? String(group.id)
            : "";

        $("groups-name").value =
            group?.ten_nhom_huong || "";

        $("groups-form-title").textContent = group
            ? "Sửa nhóm hương"
            : "Thêm nhóm hương mới";

        formCard.hidden = false;

        formCard.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        $("groups-name").focus({
            preventScroll: true
        });
    }

    // 8. DONG FORM
    function closeForm() {
        form.reset();
        formCard.hidden = true;
    }

    // 9. TAO CAC NUT PHAN TRANG
    function renderPagination() {
        pager.replaceChildren();

        const totalPages = Math.ceil(
            getVisibleGroups().length / PAGE_SIZE
        );

        // Chi hien khi co nhieu hon 1 trang.
        pager.hidden = totalPages <= 1;

        if (totalPages <= 1) return;

        // Ham tao nut chuyen trang.
        function pageButton(
            label,
            page,
            disabled = false,
            isPageNumber = false
        ) {
            const el = document.createElement("button");

            el.type = "button";
            el.className = "groups-page-btn";
            el.textContent = label;
            el.disabled = disabled;

            if (isPageNumber && page === currentPage) {
                el.classList.add("is-active");
                el.setAttribute("aria-current", "page");
            }

            el.addEventListener("click", () => {
                if (el.disabled || page === currentPage) {
                    return;
                }

                currentPage = page;
                render();

                $("groups-list-card").scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            });

            return el;
        }

        // Nut trang truoc.
        pager.append(
            pageButton(
                "← Trước",
                currentPage - 1,
                currentPage === 1
            )
        );

        // Cac nut so trang.
        for (let page = 1; page <= totalPages; page++) {
            pager.append(
                pageButton(
                    String(page),
                    page,
                    false,
                    true
                )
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

    // 10. HIEN THI DANH SACH NHOM HUONG
    function render() {
        const visibleGroups = getVisibleGroups();

        const totalPages = Math.max(
            1,
            Math.ceil(visibleGroups.length / PAGE_SIZE)
        );

        // Kiem tra trang hien tai hop le.
        currentPage = Math.min(
            Math.max(currentPage, 1),
            totalPages
        );

        // Hien thi tong so nhom huong.
        $("groups-count").textContent =
            `${visibleGroups.length} nhóm hương · Trang ${currentPage}/${totalPages}`;

        tableBody.replaceChildren();

        // Truong hop khong co nhom huong nao de hien thi.
        if (visibleGroups.length === 0) {
            const tr = document.createElement("tr");

            const td = cell(
                tr,
                searchKeyword
                    ? "Không tìm thấy nhóm hương phù hợp."
                    : "Chưa có nhóm hương nào."
            );

            td.colSpan = 4;
            td.className = "empty-table";

            tableBody.append(tr);
            renderPagination();
            return;
        }

        // Lay dung 20 nhom huong cua trang hien tai.
        const start = (currentPage - 1) * PAGE_SIZE;

        const pageGroups = visibleGroups.slice(
            start,
            start + PAGE_SIZE
        );

        const fragment = document.createDocumentFragment();

        pageGroups.forEach((group, index) => {
            const tr = document.createElement("tr");

            // STT lien tuc giua cac trang.
            cell(tr, start + index + 1);

            // Ten nhom huong.
            cell(tr, group.ten_nhom_huong);

            // So san pham dang su dung nhom.
            cell(tr, group.so_san_pham);

            // Cot thao tac.
            const actionCell = cell(tr, "");

            const actions = document.createElement("div");
            actions.className = "groups-actions";

            // Nut Sua.
            const edit = button(
                "Sửa",
                () => openForm(group)
            );

            // Nut Xoa.
            const remove = button(
                "Xóa",
                () => deleteGroup(group),
                "groups-delete"
            );

            // Khong cho xoa neu nhom dang co san pham.
            if (Number(group.so_san_pham) > 0) {
                remove.disabled = true;

                remove.title =
                    "Nhóm hương đang có sản phẩm liên kết, không thể xóa.";
            }

            actions.append(edit, remove);
            actionCell.append(actions);

            fragment.append(tr);
        });

        tableBody.append(fragment);

        // Cap nhat phan trang.
        renderPagination();
    }

    // 11. TAI DANH SACH TU POSTGRESQL
    async function loadGroups() {
        const data = await api("/admin/groups/list");

        if (!Array.isArray(data?.groups)) {
            throw new Error(
                "API không trả về danh sách nhóm hương hợp lệ."
            );
        }

        groups = data.groups;

        render();
    }

    // 12. XOA NHOM HUONG
    async function deleteGroup(group) {
        // Kiem tra so san pham lien ket.
        if (Number(group.so_san_pham) > 0) {
            notify(
                "Nhóm hương đang được sản phẩm sử dụng, không thể xóa.",
                true
            );
            return;
        }

        // Xac nhan truoc khi xoa.
        
        const confirmed = await window.TopazAdmin.confirmAction({
            title: "Xóa nhóm hương?",

            message:
                `Xóa vĩnh viễn nhóm hương "${group.ten_nhom_huong}"?`,

            confirmText: "Xóa nhóm hương"
        });

        if (!confirmed) return;

        const body = new FormData();
        body.set("id", String(group.id));

        try {
            await api("/admin/groups/delete", {
                method: "POST",
                body
            });

            await loadGroups();

            notify(
                `Đã xóa nhóm hương "${group.ten_nhom_huong}".`
            );

        } catch (error) {
            notify(error.message, true);
        }
    }

    // 13. XU LY NUT THEM NHOM HUONG
    $("groups-add").addEventListener("click", () => {
        openForm();
    });

    // 14. XU LY NUT LAM MOI
    $("groups-refresh").addEventListener("click", () => {
        // Dat lai tu dau: bo tu khoa, xoa o tim kiem, ve trang 1.
        searchKeyword = "";
        $("groups-search-input").value = "";
        currentPage = 1;

        loadGroups().catch(error => {
            notify(error.message, true);
        });
    });

    // Tim kiem nhom huong (bam nut hoac Enter).
    // Loc tren danh sach da tai san, khong goi lai server.
    $("groups-search-form").addEventListener("submit", event => {
        event.preventDefault();

        searchKeyword = $("groups-search-input").value.trim();
        currentPage = 1;

        render();
    });

    // 15. XU LY NUT HUY FORM
    $("groups-cancel").addEventListener("click", () => {
        closeForm();
    });

    // 16. XU LY LUU NHOM HUONG
    form.addEventListener("submit", async event => {
        event.preventDefault();

        // Kiem tra cac truong bat buoc.
        if (!form.reportValidity()) return;

        saveButton.disabled = true;

        try {
            await api("/admin/groups/save", {
                method: "POST",
                body: new FormData(form)
            });

            // Tai lai du lieu sau khi luu.
            await loadGroups();

            closeForm();

            notify("Đã lưu nhóm hương thành công.");

        } catch (error) {
            notify(error.message, true);

        } finally {
            saveButton.disabled = false;
        }
    });

    // 17. KHOI TAO DU LIEU KHI MO TRANG
    loadGroups().catch(error => {
        notify(error.message, true);
    });

});
