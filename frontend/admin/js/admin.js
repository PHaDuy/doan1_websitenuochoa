"use strict";

window.TopazAdmin = window.TopazAdmin || {};

window.TopazAdmin.confirmAction = function (options = {}) {
    return new Promise(resolve => {

        if (document.querySelector("dialog.topaz-admin-confirm")) {
            resolve(false);
            return;
        }

        const previousFocus = document.activeElement;

        const dialog = document.createElement("dialog");
        dialog.className = "topaz-admin-confirm";

        dialog.setAttribute(
            "aria-labelledby",
            "topaz-admin-confirm-title"
        );

        dialog.setAttribute(
            "aria-describedby",
            "topaz-admin-confirm-message"
        );

        const header = document.createElement("div");
        header.className = "topaz-admin-confirm-header";

        const icon = document.createElement("span");
        icon.className = "topaz-admin-confirm-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "!";

        const title = document.createElement("h2");
        title.id = "topaz-admin-confirm-title";
        title.textContent = options.title || "Xác nhận thao tác";

        header.append(icon, title);

        const description = document.createElement("p");
        description.id = "topaz-admin-confirm-message";
        description.className = "topaz-admin-confirm-description";

        description.textContent =
            options.message || "Bạn có chắc chắn muốn tiếp tục?";

        const actions = document.createElement("div");
        actions.className = "topaz-admin-confirm-actions";

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = "topaz-admin-confirm-cancel";

        cancelButton.textContent =
            options.cancelText || "Giữ lại";

        const acceptButton = document.createElement("button");
        acceptButton.type = "button";
        acceptButton.className = "topaz-admin-confirm-submit";

        acceptButton.textContent =
            options.confirmText || "Xác nhận";

        if (options.tone === "primary") {
            acceptButton.classList.add("is-primary");
        }

        actions.append(cancelButton, acceptButton);

        dialog.append(header, description, actions);

        document.body.appendChild(dialog);

        let finished = false;

        function finish(accepted) {
            if (finished) return;

            finished = true;

            dialog.close();
            dialog.remove();

            if (
                previousFocus &&
                previousFocus.isConnected &&
                typeof previousFocus.focus === "function"
            ) {
                previousFocus.focus();
            }

            resolve(accepted);
        }

        cancelButton.addEventListener("click", () => {
            finish(false);
        });

        acceptButton.addEventListener("click", () => {
            finish(true);
        });

        dialog.addEventListener("cancel", event => {
            event.preventDefault();
            finish(false);
        });

        dialog.showModal();
        cancelButton.focus();
    });
};

/* TOPAZ PERFUMES - ADMIN JAVASCRIPT */
document.addEventListener("DOMContentLoaded", function () {
    // 1. LAY CAC THANH PHAN GIAO DIEN
    const layout = document.getElementById("admin-layout");
    const sidebar = document.getElementById("admin-sidebar");
    const collapseButton = document.getElementById("sidebar-collapse");
    const mobileButton = document.getElementById("mobile-menu-button");
    const overlay = document.getElementById("sidebar-overlay");
    const pageTitle = document.getElementById("page-title");
    const logoutButton = document.getElementById("admin-logout");
    const navLinks = document.querySelectorAll(".sidebar-link[data-page]");
    const pages = document.querySelectorAll("[data-admin-page]");
    const mobileScreen = window.matchMedia("(max-width: 768px)");
    const STORAGE_KEY = "topaz_admin_sidebar_collapsed";

    const PAGE_TITLES = {
        dashboard: "Dashboard",
        san_pham: "Sản phẩm",
        thuong_hieu: "Thương hiệu",
        nhom_huong: "Nhóm hương",
        don_hang: "Đơn hàng",
        tai_khoan: "Tài khoản"
    };

    if (!layout || !sidebar) return;

    // 2. THU GON / MO RONG SIDEBAR DESKTOP
    function setSidebarCollapsed(collapsed) {
        layout.classList.toggle("sidebar-collapsed", collapsed);

        if (collapseButton) {
            collapseButton.setAttribute("aria-expanded", String(!collapsed));
            collapseButton.setAttribute(
                "aria-label",
                collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"
            );
            collapseButton.title = collapsed ? "Mở rộng menu" : "Thu gọn menu";
        }
    }

    let savedCollapsed = false;
    try {
        savedCollapsed = localStorage.getItem(STORAGE_KEY) === "true";
    } catch (error) {
        savedCollapsed = false;
    }
    setSidebarCollapsed(savedCollapsed);

    if (collapseButton) {
        collapseButton.addEventListener("click", function () {
            const collapsed = !layout.classList.contains("sidebar-collapsed");
            setSidebarCollapsed(collapsed);

            try {
                localStorage.setItem(STORAGE_KEY, String(collapsed));
            } catch (error) {
                // Van cho phep thu gon menu neu khong luu duoc.
            }
        });
    }

    // 3. DONG / MO MENU TREN DIEN THOAI
    function setMobileMenu(open) {
        const shouldOpen = open && mobileScreen.matches;
        layout.classList.toggle("sidebar-open", shouldOpen);

        if (overlay) overlay.hidden = !shouldOpen;
        if (mobileButton) {
            mobileButton.setAttribute("aria-expanded", String(shouldOpen));
            mobileButton.setAttribute(
                "aria-label",
                shouldOpen ? "Đóng menu quản trị" : "Mở menu quản trị"
            );
        }
    }

    if (mobileButton) {
        mobileButton.addEventListener("click", function () {
            const isOpen = layout.classList.contains("sidebar-open");
            setMobileMenu(!isOpen);
        });
    }

    if (overlay) {
        overlay.addEventListener("click", function () {
            setMobileMenu(false);
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" &&
            layout.classList.contains("sidebar-open")) {
            setMobileMenu(false);
            if (mobileButton) mobileButton.focus();
        }
    });

    mobileScreen.addEventListener("change", function () {
        setMobileMenu(false);
    });

    // 4. HIEN THI TRANG QUAN TRI DUOC CHON
    function showPage(pageName) {
        const validPage = Object.hasOwn(PAGE_TITLES, pageName)
            ? pageName
            : "dashboard";

        pages.forEach(function (page) {
            page.hidden = page.dataset.adminPage !== validPage;
        });

        navLinks.forEach(function (link) {
            const active = link.dataset.page === validPage;
            link.classList.toggle("active", active);

            if (active) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });

        if (pageTitle) pageTitle.textContent = PAGE_TITLES[validPage];
        document.title = PAGE_TITLES[validPage] + " | TOPAZ Admin";

        setMobileMenu(false);
        window.scrollTo({ top: 0, behavior: "instant" });
    }

    // 5. XU LY NHAN MENU BEN TRAI
    navLinks.forEach(function (link) {
        link.addEventListener("click", function (event) {
            event.preventDefault();

            const selectedPage = link.dataset.page;
            if (!Object.hasOwn(PAGE_TITLES, selectedPage)) return;
            // Neu dang o trang form rieng,
            // chuyen ve Dashboard khi chon menu khac.
            if (
                window.location.pathname ===
                "/admin/product-form"
            ) {
                window.location.href =
                    "/admin#" + selectedPage;
                return;
            }


            showPage(selectedPage);

            if (window.location.hash !== "#" + selectedPage) {
                history.pushState(null, "", "#" + selectedPage);
            }
        });
    });
    
    // DONG BO TRANG ADMIN THEO URL
    function syncPageFromURL() {

        // Trang them/sua san pham rieng.
        if (
            window.location.pathname ===
            "/admin/product-form"
        ) {
            showPage("san_pham");
            return;
        }

        // Cac trang Admin thong thuong.
        const pageName =
            window.location.hash.slice(1) || "dashboard";

        showPage(pageName);
    }
    window.addEventListener("popstate", syncPageFromURL);
    window.addEventListener("hashchange", syncPageFromURL);
    // DANG XUAT ADMIN
    if (logoutButton) {
        logoutButton.addEventListener("click", async function () {
            const confirmed = await window.TopazAdmin.confirmAction({
                title: "Đăng xuất",
                message: "Bạn có chắc chắn muốn đăng xuất khỏi TOPAZ Admin?",
                confirmText: "Đăng xuất",
                cancelText: "Ở lại"
            });

            if (!confirmed) return;

            logoutButton.disabled = true;

            try {
                const csrfResponse = await fetch("/csrf-token", {
                    credentials: "same-origin",
                    cache: "no-store"
                });

                if (!csrfResponse.ok) {
                    throw new Error("Không lấy được CSRF Token.");
                }

                const csrfData = await csrfResponse.json();

                if (!csrfData.csrf_token) {
                    throw new Error("CSRF Token không hợp lệ.");
                }

                const response = await fetch("/logout", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type":
                            "application/x-www-form-urlencoded;charset=UTF-8"
                    },
                    body: new URLSearchParams({
                        _csrf: csrfData.csrf_token
                    }).toString()
                });
                if (!response.ok) {
                    throw new Error("Không thể đăng xuất.");
                }
                const data = await response.json();
                if (data.success !== true) {
                    throw new Error("Đăng xuất thất bại.");
                }
                window.location.replace(
                    "/frontend/customer/dang_nhap.html?logged_out=1"
                );
            } catch (error) {
                alert(error.message || "Đã có lỗi xảy ra.");
            } finally {
                logoutButton.disabled = false;
            }
        });
    }
    
    // 7. KHOI TAO TRANG
    syncPageFromURL();
});
