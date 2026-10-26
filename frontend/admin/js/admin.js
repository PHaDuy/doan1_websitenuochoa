"use strict";

/* TOPAZ PERFUMES - ADMIN JAVASCRIPT */
document.addEventListener("DOMContentLoaded", function () {
    // 1. LAY CAC THANH PHAN GIAO DIEN
    const layout = document.getElementById("admin-layout");
    const sidebar = document.getElementById("admin-sidebar");
    const collapseButton = document.getElementById("sidebar-collapse");
    const mobileButton = document.getElementById("mobile-menu-button");
    const overlay = document.getElementById("sidebar-overlay");
    const pageTitle = document.getElementById("page-title");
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

    // 7. KHOI TAO TRANG
    syncPageFromURL();
});
