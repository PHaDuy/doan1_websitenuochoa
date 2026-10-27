"use strict";

// TOPAZ PERFUMES - QUAN LY TAI KHOAN VA DON HANG
document.addEventListener("DOMContentLoaded", () => {

    // 1. CAC HAM DUNG CHUNG
    const $ = id => document.getElementById(id);

    const money = value =>
        Number(value || 0).toLocaleString("vi-VN") + " đ";

    const date = value =>
        value
            ? new Date(value).toLocaleString("vi-VN")
            : "—";

    const active = value =>
        value === true ||
        value === "t" ||
        value === "true" ||
        value === "1" ||
        value === 1;

    // TEN HIEN THI CUA CAC TRANG THAI DON HANG
    const labels = {
        DANG_XU_LY: "Đang xử lý",
        DANG_CHUAN_BI: "Đang chuẩn bị",
        DANG_GIAO: "Đang giao",
        DA_HOAN_THANH: "Đã hoàn thành",
        DA_HUY: "Đã hủy",
        HOAN_HANG: "Hoàn hàng"
    };

    // CAC BUOC CHUYEN TRANG THAI HOP LE
    const nextStatus = {
        DANG_XU_LY: ["DANG_CHUAN_BI", "DA_HUY"],
        DANG_CHUAN_BI: ["DANG_GIAO", "DA_HUY"],
        DANG_GIAO: ["DA_HOAN_THANH"],
        DA_HOAN_THANH: ["HOAN_HANG"]
    };

    // 2. HAM GOI API PHP
    async function api(path, options = {}) {

        const headers = {};

        // POST phai co CSRF token.
        if (options.method === "POST") {
            const tokenRes = await fetch("/csrf-token", {
                credentials: "same-origin"
            });

            if (!tokenRes.ok) {
                throw new Error("Không lấy được CSRF token.");
            }

            const token = await tokenRes.json();

            headers["X-CSRF-Token"] = token.csrf_token;
        }

        const res = await fetch(path, {
            method: options.method || "GET",
            body: options.body,
            headers,
            credentials: "same-origin",
            cache: "no-store"
        });

        const raw = await res.text();
        let json;

        try {
            json = JSON.parse(raw);
        } catch {
            throw new Error(
                `Máy chủ trả về HTTP ${res.status}, không phải JSON.`
            );
        }

        if (!res.ok || json.success !== true) {
            throw new Error(
                json.message ||
                `Yêu cầu thất bại (HTTP ${res.status}).`
            );
        }

        return json.data ?? json;
    }

    // 3. TAO PHAN TU HTML AN TOAN
    function textNode(tag, text, className = "") {

        const node = document.createElement(tag);

        node.textContent = String(text ?? "—");

        if (className) {
            node.className = className;
        }

        return node;
    }

    function cell(row, value) {
        const td = textNode("td", value);
        row.append(td);
        return td;
    }

    function actionButton(label, onClick, danger = false) {

        const btn = textNode(
            "button",
            label,
            danger ? "am-btn am-danger" : "am-btn"
        );

        btn.type = "button";
        btn.addEventListener("click", onClick);

        return btn;
    }

    function message(id, value, error = false) {

        const node = $(id);

        node.textContent = value;
        node.classList.toggle("am-error", error);
        node.hidden = !value;
    }

    function emptyRow(tbody, colspan, text) {

        const tr = document.createElement("tr");
        const td = cell(tr, text);

        td.colSpan = colspan;
        td.className = "empty-table";

        tbody.append(tr);
    }

    function detailLine(container, label, value) {

        const p = document.createElement("p");

        p.append(
            textNode("strong", label + ": "),
            document.createTextNode(String(value ?? "—"))
        );

        container.append(p);
    }

    // 4. HAM PHAN TRANG DUNG CHUNG
    function pager(id, data, callback) {

        const root = $(id);

        root.replaceChildren();

        const pages = Number(data.pages) || 1;
        const current = Number(data.page) || 1;

        root.hidden = pages <= 1;

        if (pages <= 1) return;

        function pageButton(label, target, disabled = false) {

            const button = actionButton(label, () => {
                callback(target);
            });

            button.disabled = disabled;

            if (
                target === current &&
                label === String(current)
            ) {
                button.classList.add("am-selected");

                button.setAttribute(
                    "aria-current",
                    "page"
                );
            }

            root.append(button);
        }

        // Nut trang truoc.
        pageButton(
            "← Trước",
            current - 1,
            current === 1
        );

        // Hien toi da 5 nut so trang gan trang hien tai.
        for (
            let p = Math.max(1, current - 2);
            p <= Math.min(pages, current + 2);
            p++
        ) {
            pageButton(String(p), p);
        }

        // Nut trang sau.
        pageButton(
            "Sau →",
            current + 1,
            current === pages
        );
    }

    // ================================================
    // A. QUAN LY TAI KHOAN KHACH HANG
    // ================================================

    let userPage = 1;

    // 5. TAI DANH SACH KHACH HANG
    async function loadUsers(page = userPage) {

        const tbody = $("users-table-body");

        message("users-message", "");

        tbody.replaceChildren();

        emptyRow(tbody, 6, "Đang tải dữ liệu...");

        try {
            const q = $("users-query").value.trim();

            const params = new URLSearchParams({
                q,
                page
            });

            const data = await api(
                "/admin/users?" + params
            );

            userPage = Number(data.page);

            tbody.replaceChildren();

            $("users-count").textContent =
                `${data.total} khách hàng · Trang ${data.page}/${data.pages}`;

            if (!data.users.length) {
                emptyRow(
                    tbody,
                    6,
                    "Không tìm thấy khách hàng."
                );
            }

            for (const user of data.users) {

                const tr = document.createElement("tr");

                cell(tr, user.ho_ten);
                cell(tr, user.email || "—");
                cell(tr, user.so_dien_thoai || "—");

                cell(
                    tr,
                    active(user.trang_thai)
                        ? "Hoạt động"
                        : "Đã khóa"
                );

                cell(tr, date(user.ngay_tao));

                const td = cell(tr, "");

                const viewButton = actionButton(
                    "Chi tiết",
                    () => showUser(user.id)
                );

                const lockButton = actionButton(
                    active(user.trang_thai)
                        ? "Khóa"
                        : "Mở khóa",
                    () => toggleUser(
                        user.id,
                        active(user.trang_thai)
                    ),
                    active(user.trang_thai)
                );

                td.replaceChildren(
                    viewButton,
                    lockButton
                );

                td.className = "am-actions";

                tbody.append(tr);
            }

            pager(
                "users-pagination",
                data,
                loadUsers
            );

        } catch (error) {

            tbody.replaceChildren();

            emptyRow(
                tbody,
                6,
                "Không tải được dữ liệu."
            );

            message(
                "users-message",
                error.message,
                true
            );
        }
    }

    // 6. XEM HO SO VA LICH SU MUA HANG
    async function showUser(id) {

        try {
            const data = await api(
                "/admin/users/detail?id=" +
                encodeURIComponent(id)
            );

            const customer = data.customer;
            const box = $("users-detail");

            box.replaceChildren(
                textNode("h3", "Chi tiết khách hàng")
            );

            detailLine(
                box,
                "Họ tên",
                customer.ho_ten
            );

            detailLine(
                box,
                "Điện thoại",
                customer.so_dien_thoai
            );

            detailLine(
                box,
                "Email",
                customer.email
            );

            detailLine(
                box,
                "Địa chỉ",
                customer.dia_chi
            );

            detailLine(
                box,
                "Tình trạng",
                active(customer.trang_thai)
                    ? "Hoạt động"
                    : "Đã khóa"
            );

            box.append(
                textNode(
                    "h4",
                    "Lịch sử mua hàng (tối đa 50 đơn gần nhất)"
                )
            );

            if (!data.orders.length) {
                box.append(
                    textNode("p", "Chưa có đơn hàng.")
                );
            }

            for (const order of data.orders) {

                const status =
                    labels[order.trang_thai] ||
                    order.trang_thai;

                detailLine(
                    box,
                    "Đơn " + order.ma_don_hang,
                    `${date(order.ngay_dat)} · ${money(order.tong_tien)} · ${status}`
                );
            }

            box.append(
                actionButton(
                    "Đóng chi tiết",
                    () => {
                        box.hidden = true;
                    }
                )
            );

            box.hidden = false;

            box.scrollIntoView({
                behavior: "smooth",
                block: "nearest"
            });

        } catch (error) {

            message(
                "users-message",
                error.message,
                true
            );
        }
    }

    // 7. KHOA HOAC MO KHOA TAI KHOAN
    async function toggleUser(id, isActive) {

        const action = isActive
            ? "lock"
            : "unlock";

        const text = isActive
            ? "khóa"
            : "mở khóa";

        
        const accepted = await window.TopazAdmin.confirmAction({
            title: isActive
                ? "Khóa tài khoản?"
                : "Mở khóa tài khoản?",

            message: `Xác nhận ${text} tài khoản khách hàng?`,

            confirmText: isActive
                ? "Khóa tài khoản"
                : "Mở khóa",

            tone: isActive ? "danger" : "primary"
        });

        if (!accepted) return;


        const body = new FormData();

        body.set("user_id", String(id));
        body.set("action", action);

        try {
            await api(
                "/admin/users/status",
                {
                    method: "POST",
                    body
                }
            );

            $("users-detail").hidden = true;

            await loadUsers();

            message(
                "users-message",
                "Cập nhật tài khoản thành công."
            );

        } catch (error) {

            message(
                "users-message",
                error.message,
                true
            );
        }
    }

    // ================================================
    // B. QUAN LY DON HANG ADMIN
    // ================================================

    let orderPage = 1;

    // 8. TAI DANH SACH DON HANG
    async function loadOrders(page = orderPage) {

        const tbody = $("orders-admin-body");

        message("orders-admin-message", "");

        tbody.replaceChildren();

        emptyRow(tbody, 7, "Đang tải dữ liệu...");

        try {
            const q =
                $("orders-admin-query").value.trim();

            const status =
                $("orders-admin-status").value;

            const params = new URLSearchParams({
                q,
                status,
                page
            });

            const data = await api(
                "/admin/orders/list?" + params
            );

            orderPage = Number(data.page);

            tbody.replaceChildren();

            $("orders-admin-count").textContent =
                `${data.total} đơn hàng · Trang ${data.page}/${data.pages}`;

            if (!data.orders.length) {
                emptyRow(
                    tbody,
                    7,
                    "Không tìm thấy đơn hàng."
                );
            }

            for (const order of data.orders) {

                const tr = document.createElement("tr");

                cell(tr, order.ma_don_hang);

                cell(tr, order.ten_khach_hang);

                cell(tr, date(order.ngay_dat));

                cell(tr, order.so_luong);

                cell(tr, money(order.tong_tien));

                cell(
                    tr,
                    labels[order.trang_thai] ||
                    order.trang_thai
                );

                const td = cell(tr, "");

                td.replaceChildren(
                    actionButton(
                        "Xem chi tiết",
                        () => showOrder(order.id)
                    )
                );

                tbody.append(tr);
            }

            pager(
                "orders-admin-pagination",
                data,
                loadOrders
            );

        } catch (error) {

            tbody.replaceChildren();

            emptyRow(
                tbody,
                7,
                "Không tải được dữ liệu."
            );

            message(
                "orders-admin-message",
                error.message,
                true
            );
        }
    }

    // 9. XEM CHI TIET DON HANG
    async function showOrder(id) {

        try {
            const data = await api(
                "/admin/orders/detail?id=" +
                encodeURIComponent(id)
            );

            const order = data.order;
            const box = $("orders-admin-detail");

            box.replaceChildren(
                textNode(
                    "h3",
                    "Chi tiết đơn " + order.ma_don_hang
                )
            );

            detailLine(
                box,
                "Khách hàng",
                order.ten_khach_hang
            );

            detailLine(
                box,
                "Người nhận",
                order.ten_nguoi_nhan
            );

            detailLine(
                box,
                "Số điện thoại",
                order.so_dien_thoai_nhan
            );

            detailLine(
                box,
                "Email người nhận",
                order.email_nguoi_nhan
            );

            detailLine(
                box,
                "Địa chỉ giao",
                order.dia_chi_giao
            );

            detailLine(
                box,
                "Ghi chú",
                order.ghi_chu
            );

            detailLine(
                box,
                "Ngày đặt",
                date(order.ngay_dat)
            );

            detailLine(
                box,
                "Trạng thái",
                labels[order.trang_thai] ||
                order.trang_thai
            );

            detailLine(
                box,
                "Phí giao hàng",
                money(order.phi_van_chuyen)
            );

            detailLine(
                box,
                "Tổng COD",
                money(order.tong_tien)
            );

            // SAN PHAM TRONG DON
            box.append(
                textNode("h4", "Các sản phẩm trong đơn")
            );

            for (const item of data.items) {

                const info =
                    `${item.dung_tich_ml}ml · ` +
                    `SL: ${item.so_luong} · ` +
                    money(item.thanh_tien);

                detailLine(
                    box,
                    item.ten_san_pham,
                    info
                );
            }

            // LICH SU THAY DOI TRANG THAI
            box.append(
                textNode("h4", "Lịch sử trạng thái")
            );

            for (const event of data.history) {

                const before =
                    labels[event.trang_thai_cu] ||
                    "Mới tạo";

                const after =
                    labels[event.trang_thai_moi] ||
                    event.trang_thai_moi;

                detailLine(
                    box,
                    date(event.thoi_gian),
                    `${before} → ${after} · ${event.ghi_chu || ""}`
                );
            }

            if (!data.history.length) {
                box.append(
                    textNode("p", "Chưa có lịch sử.")
                );
            }

            // CAC NUT CAP NHAT TRANG THAI
            const actions = document.createElement("div");

            actions.className = "am-actions";

            const targets =
                nextStatus[order.trang_thai] || [];

            for (const target of targets) {

                const isDanger = [
                    "DA_HUY",
                    "HOAN_HANG"
                ].includes(target);

                actions.append(
                    actionButton(
                        labels[target],
                        () => updateOrder(order.id, target),
                        isDanger
                    )
                );
            }

            actions.append(
                actionButton(
                    "Đóng",
                    () => {
                        box.hidden = true;
                    }
                )
            );

            box.append(actions);

            box.hidden = false;

            box.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {

            message(
                "orders-admin-message",
                error.message,
                true
            );
        }
    }

    // 10. ADMIN CAP NHAT TRANG THAI DON HANG
    async function updateOrder(id, target) {

        let warning;

        if (target === "HOAN_HANG") {

            warning =
                "Chỉ xác nhận HOÀN HÀNG khi đã nhận lại " +
                "và kiểm tra hàng. Hệ thống sẽ cộng tồn kho.";

        } else if (target === "DA_HUY") {

            warning =
                "Hủy đơn sẽ hoàn tồn kho. Bạn chắc chắn?";

        } else {

            warning =
                `Chuyển đơn sang trạng thái: ${labels[target]}?`;
        }

        
        const accepted = await window.TopazAdmin.confirmAction({
            title: target === "HOAN_HANG"
                ? "Xác nhận hoàn hàng?"
                : target === "DA_HUY"
                    ? "Hủy đơn hàng?"
                    : "Cập nhật trạng thái đơn hàng?",

            message: warning,

            confirmText: target === "HOAN_HANG"
                ? "Xác nhận hoàn hàng"
                : target === "DA_HUY"
                    ? "Hủy đơn"
                    : "Cập nhật",

            tone: (
                target === "HOAN_HANG" ||
                target === "DA_HUY"
            ) ? "danger" : "primary"
        });

        if (!accepted) return;


        const body = new FormData();

        body.set("id", String(id));
        body.set("target_status", target);

        try {
            await api(
                "/admin/orders/status",
                {
                    method: "POST",
                    body
                }
            );

            // Nap lai danh sach va chi tiet.
            await loadOrders();
            await showOrder(id);

            message(
                "orders-admin-message",
                "Cập nhật trạng thái đơn hàng thành công."
            );

        } catch (error) {

            message(
                "orders-admin-message",
                error.message,
                true
            );
        }
    }

    // ================================================
    // C. SU KIEN TUONG TAC GIAO DIEN
    // ================================================

    // TIM KIEM TAI KHOAN
    $("users-filter").addEventListener(
        "submit",
        event => {
            event.preventDefault();
            loadUsers(1);
        }
    );

    // XOA BO LOC TAI KHOAN
    $("users-reset").addEventListener(
        "click",
        () => {
            $("users-filter").reset();
            loadUsers(1);
        }
    );

    // TIM KIEM / LOC DON HANG
    $("orders-admin-filter").addEventListener(
        "submit",
        event => {
            event.preventDefault();
            loadOrders(1);
        }
    );

    // XOA BO LOC DON HANG
    $("orders-admin-reset").addEventListener(
        "click",
        () => {
            $("orders-admin-filter").reset();
            loadOrders(1);
        }
    );

    // DONG BO VOI MENU ADMIN HIEN TAI
    document.querySelector(
        '[data-page="tai_khoan"]'
    )?.addEventListener(
        "click",
        () => loadUsers(1)
    );

    document.querySelector(
        '[data-page="don_hang"]'
    )?.addEventListener(
        "click",
        () => loadOrders(1)
    );

    // CHUYEN TRANG BANG URL HOAC NUT BACK/FORWARD
    const routeChanged = () => {

        if (location.hash === "#tai_khoan") {
            loadUsers(1);
        }

        if (location.hash === "#don_hang") {
            loadOrders(1);
        }
    };

    window.addEventListener(
        "popstate",
        routeChanged
    );

    window.addEventListener(
        "hashchange",
        routeChanged
    );

    // TAI DU LIEU NEU MO LINK TRUC TIEP
    routeChanged();
});
