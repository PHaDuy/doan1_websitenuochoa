"use strict";

// TOPAZ - TRANG LICH SU VA THEO DOI DON HANG
document.addEventListener("DOMContentLoaded", () => {

    // 1. LAY CAC PHAN TU GIAO DIEN
    const list = document.getElementById("orders-list");
    const pager = document.getElementById("orders-pagination");
    const filter = document.getElementById("orders-filter");
    const message = document.getElementById("orders-message");

    const modal = document.getElementById("orders-modal");
    const detail = document.getElementById("orders-detail");
    const close = document.getElementById("orders-close");

    let page = 1;

    // 2. TEN HIEN THI CAC TRANG THAI
    const labels = {
        DANG_XU_LY: "Đang xử lý",
        DANG_CHUAN_BI: "Đang chuẩn bị",
        DANG_GIAO: "Đang giao hàng",
        DA_HOAN_THANH: "Đã hoàn thành",
        DA_HUY: "Đã hủy",
        HOAN_HANG: "Hoàn hàng"
    };

    const money = value =>
        Number(value || 0).toLocaleString("vi-VN") + " ₫";

    const date = value => value
        ? new Date(String(value).replace(" ", "T"))
            .toLocaleString("vi-VN")
        : "—";

    const statusText = code =>
        labels[code] || "Không xác định";

    // 3. TAO PHAN TU HTML AN TOAN
    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = String(text);
        }

        return node;
    }

    // 4. HIEN THI THONG BAO
    function showMessage(text, error = false) {
        message.textContent = text;

        message.className = error
            ? "orders-message is-error"
            : "orders-message";

        message.hidden = !text;
    }

    // 5. GOI API PHP
    async function api(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            cache: "no-store",
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.headers || {})
            }
        });

        if (response.status === 401) {
            location.assign("dang_nhap.html");
            throw new Error("Vui lòng đăng nhập để xem đơn hàng.");
        }

        const data = await response.json().catch(() => null);

        if (!response.ok || data?.success !== true) {
            throw new Error(
                data?.message || "Không tải được dữ liệu đơn hàng."
            );
        }

        return data.data;
    }

    // 6. HIEN THI DANH SACH DON
    async function loadOrders() {
        list.replaceChildren(
            element("p", "orders-loading", "Đang tải đơn hàng...")
        );

        pager.replaceChildren();
        showMessage("");

        try {
            const params = new URLSearchParams({
                page: String(page)
            });

            if (filter.value) {
                params.set("status", filter.value);
            }

            const data = await api("/api/orders?" + params);

            page = data.page;

            if (!data.orders.length) {
                list.replaceChildren(
                    element(
                        "p",
                        "orders-empty",
                        "Chưa có đơn hàng phù hợp."
                    )
                );
                return;
            }

            list.replaceChildren();

            for (const order of data.orders) {
                const card = element("article", "orders-card");

                const head = element("div", "orders-card-head");

                const code = element(
                    "strong",
                    "orders-code",
                    order.ma_don_hang
                );

                const badge = element(
                    "span",
                    "orders-status",
                    statusText(order.trang_thai)
                );

                badge.dataset.status = order.trang_thai;
                head.append(code, badge);

                // Ngay dat, so luong va tong tien.
                
                // 1. HIEN THI NGAY DAT, SO LUONG VA TONG TIEN
                const info = element("div", "orders-meta");

                info.append(
                    element(
                        "span",
                        "",
                        "Ngày đặt: " + date(order.ngay_dat)
                    ),
                    element(
                        "span",
                        "",
                        "Tổng số lượng: " + order.so_luong
                    ),
                    element(
                        "strong",
                        "orders-price",
                        money(order.tong_tien)
                    )
                );

                // 2. TAO KHU VUC HIEN THI SAN PHAM TRONG DON
                const productsBox = element(
                    "div",
                    "orders-products-preview"
                );

                const productsTitle = element(
                    "p",
                    "orders-products-title",
                    "Sản phẩm:"
                );

                productsBox.append(productsTitle);

                // 3. TAO DANH SACH TEN SAN PHAM
                const productsList = element(
                    "ul",
                    "orders-products-list"
                );

                const previewProducts = Array.isArray(
                    order.san_pham_tom_tat
                ) ? order.san_pham_tom_tat : [];

                // 4. HIEN THI TEN, DUNG TICH VA SO LUONG
                if (previewProducts.length > 0) {
                    previewProducts.forEach(product => {
                        const line =
                            `${product.ten_san_pham} ` +
                            `(${product.dung_tich_ml}ml) ` +
                            `× ${product.so_luong}`;

                        productsList.append(
                            element("li", "", line)
                        );
                    });
                } else {
                    productsList.append(
                        element(
                            "li",
                            "",
                            "Không có dữ liệu sản phẩm."
                        )
                    );
                }

                productsBox.append(productsList);


                const actions = element("div", "orders-actions");

                // Nut xem chi tiet.
                const view = element(
                    "button",
                    "orders-btn",
                    "Xem chi tiết"
                );

                view.type = "button";
                view.addEventListener("click", () => {
                    openDetail(order.id);
                });

                actions.append(view);

                // Chi hien nut huy neu don dang xu ly.
                if (order.trang_thai === "DANG_XU_LY") {
                    const cancel = element(
                        "button",
                        "orders-btn orders-danger",
                        "Hủy đơn"
                    );

                    cancel.type = "button";

                    cancel.addEventListener("click", () => {
                        cancelOrder(order.id);
                    });

                    actions.append(cancel);
                }

                card.append(head, info, productsBox, actions);
                list.append(card);
            }

            // 7. PHAN TRANG
            const back = element(
                "button",
                "orders-btn",
                "← Trang trước"
            );

            const next = element(
                "button",
                "orders-btn",
                "Trang sau →"
            );

            back.type = "button";
            next.type = "button";

            back.disabled = page <= 1;
            next.disabled = page >= data.pages;

            back.addEventListener("click", () => {
                page--;
                loadOrders();
            });

            next.addEventListener("click", () => {
                page++;
                loadOrders();
            });

            pager.append(
                back,
                element(
                    "span",
                    "",
                    `Trang ${page}/${data.pages} · ${data.total} đơn`
                ),
                next
            );

        } catch (error) {
            list.replaceChildren();
            showMessage(error.message, true);
        }
    }

    // 8. XEM CHI TIET DON HANG
    async function openDetail(id) {
        detail.replaceChildren(
            element("p", "", "Đang tải chi tiết...")
        );

        modal.showModal();

        try {
            const data = await api(
                "/api/orders/detail?id=" + encodeURIComponent(id)
            );

            const order = data.order;

            const status = element(
                "p",
                "orders-status",
                statusText(order.trang_thai)
            );

            status.dataset.status = order.trang_thai;

            const info = element("div", "orders-detail-info");

            info.append(
                element("h3", "", "Mã đơn: " + order.ma_don_hang),
                status,
                element(
                    "p",
                    "",
                    "Ngày đặt: " + date(order.ngay_dat)
                ),
                element(
                    "p",
                    "",
                    "Người nhận: " + order.ten_nguoi_nhan
                ),
                element(
                    "p",
                    "",
                    "Điện thoại: " + order.so_dien_thoai_nhan
                ),
                element(
                    "p",
                    "",
                    "Địa chỉ: " + order.dia_chi_giao
                ),
                element(
                    "p",
                    "",
                    "Hình thức: Thanh toán khi nhận hàng (COD)"
                )
            );

            if (order.email_nguoi_nhan) {
                info.append(
                    element(
                        "p",
                        "",
                        "Email: " + order.email_nguoi_nhan
                    )
                );
            }

            if (order.ghi_chu) {
                info.append(
                    element(
                        "p",
                        "",
                        "Ghi chú: " + order.ghi_chu
                    )
                );
            }

            // San pham trong don.
            const items = element("ul", "orders-items");

            for (const item of data.items) {
                items.append(
                    element(
                        "li",
                        "",
                        `${item.ten_san_pham} ` +
                        `(${item.dung_tich_ml}ml) × ` +
                        `${item.so_luong} — ${money(item.thanh_tien)}`
                    )
                );
            }

            // Lich su theo doi trang thai.
            const timeline = element("ol", "orders-timeline");

            for (const step of data.history) {
                timeline.append(
                    element(
                        "li",
                        "",
                        `${date(step.thoi_gian)} — ` +
                        statusText(step.trang_thai_moi)
                    )
                );
            }

            detail.replaceChildren(
                info,
                element("h3", "", "Sản phẩm đã đặt"),
                items,
                element(
                    "p",
                    "",
                    "Tiền hàng: " +
                    money(
                        Number(order.tong_tien) -
                        Number(order.phi_van_chuyen)
                    )
                ),
                element(
                    "p",
                    "",
                    "Phí giao hàng: " +
                    money(order.phi_van_chuyen)
                ),
                element(
                    "p",
                    "orders-final-total",
                    "Tổng COD: " + money(order.tong_tien)
                ),
                element("h3", "", "Lịch sử trạng thái"),
                timeline
            );

            if (order.trang_thai === "DANG_XU_LY") {
                const cancel = element(
                    "button",
                    "orders-btn orders-danger",
                    "Hủy đơn hàng này"
                );

                cancel.type = "button";

                cancel.addEventListener("click", async () => {
                    const cancelled = await cancelOrder(order.id);

                    if (cancelled) {
                        modal.close();
                    }
                });

                detail.append(cancel);
            }

        } catch (error) {
            detail.replaceChildren(
                element("p", "orders-error", error.message)
            );
        }
    }

    // 9. HUY DON HANG
    async function cancelOrder(id) {
        const accepted = await window.Topaz.confirmAction({
            title: "Xác nhận hủy đơn hàng",
            message:
                "Bạn có chắc chắn muốn hủy đơn hàng này? " +
                "Đơn hàng sẽ chuyển sang trạng thái Đã hủy.",
            confirmText: "Hủy đơn hàng",
            cancelText: "Giữ đơn hàng"
        });

        if (!accepted) {
            return false;
        }

        try {
            const csrf = await getCsrfToken();

            await api("/api/orders/cancel", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrf
                },
                body: JSON.stringify({
                    id: Number(id)
                })
            });

            await loadOrders();

            showMessage("Đã hủy đơn hàng và hoàn tồn kho.");
            return true;

        } catch (error) {
            showMessage(error.message, true);
            return false;
        }
    }

    // 10. LAY CSRF TOKEN TRUOC KHI HUY DON
    async function getCsrfToken() {
        const response = await fetch("/csrf-token", {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Không lấy được CSRF token.");
        }

        const data = await response.json();

        if (typeof data.csrf_token !== "string") {
            throw new Error("CSRF token không hợp lệ.");
        }

        return data.csrf_token;
    }

    // 11. SU KIEN GIAO DIEN
    filter.addEventListener("change", () => {
        page = 1;
        loadOrders();
    });

    close.addEventListener("click", () => {
        modal.close();
    });

    // 12. TAI DON HANG KHI MO TRANG
    loadOrders();
});
