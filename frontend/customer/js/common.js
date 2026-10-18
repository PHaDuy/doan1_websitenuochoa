"use strict";

/*
 * TOPAZ PERFUMES
 * Chức năng: Xử lý các thành phần dùng chung.
 */

(function () {
    // 1. CẤU HÌNH CHUNG

    const CART_KEY = "topaz_cart_v1";
    const SEARCH_PAGE = "san_pham.html";
    const BRAND_NAMES = [
        "Dior",
        "Chanel",
        "Yves Saint Laurent",
        "Versace",
        "Gucci",
        "Giorgio Armani",
        "Burberry",
        "Bvlgari",
        "Tom Ford",
        "Prada",
        "Maison Margiela",
        "Jo Malone",
        "Byredo",
        "Roja Dove",
        "Le Labo"
    ];
    const NAV_ITEMS = [
        { label: "Trang chủ", href: "index.html" },
        { label: "Sản phẩm", href: "san_pham.html" },
        { label: "Nước hoa nam", href: "san_pham.html?cat=nam", cat: "nam" },
        { label: "Nước hoa nữ", href: "san_pham.html?cat=nu", cat: "nu" },
        { label: "Nước hoa unisex", href: "san_pham.html?cat=unisex", cat: "unisex" },
        { label: "Thương hiệu", brands: BRAND_NAMES }
    ];

    // 2. XÁC ĐỊNH TRANG HIỆN TẠI

    function currentFile() {
        return window.location.pathname.split("/").pop() || "index.html";
    }
    function isActive(item) {
        const file = item.href.split(/[?#]/)[0];
        if (file !== currentFile()) {
            return false;
        }
        if (item.hash) {
            return window.location.hash === item.hash;
        }
        if (file === "index.html") {
            return window.location.hash !== "#new";
        }
        if (file === SEARCH_PAGE) {
            const params = new URLSearchParams(window.location.search);
            return (params.get("cat") || "") === (item.cat || "");
        }
        return true;
    }

    // 3. TẠO HEADER

    function headerHTML() {
        const menu = NAV_ITEMS.map(function (item) {
            if (item.brands) {
                const brandOptions = item.brands.map(function (name) {
                    return `
                        <li>
                            <span class="brand-option">${name}</span>
                        </li>
                    `;
                }).join("");

                return `
                    <li class="brand-menu" id="brand-menu">
                        <button
                            class="brand-trigger"
                            id="brand-trigger"
                            type="button"
                            aria-expanded="false"
                            aria-controls="brand-dropdown"
                        >
                            Thương hiệu
                            <span class="brand-chevron" aria-hidden="true">▼</span>
                        </button>
                        <ul class="brand-dropdown" id="brand-dropdown">
                            ${brandOptions}
                        </ul>
                    </li>
                `;
            }

            const active = isActive(item);
            return `
                <li>
                    <a class="nav-link ${active ? "active" : ""}"
                    href="${item.href}"
                    ${active ? 'aria-current="page"' : ""}>
                        ${item.label}
                    </a>
                </li>
            `;
        }).join("");
        return `
            <header class="site-header">
                <div class="container header-top">
                    <!-- Logo TOPAZ -->
                    <a
                        class="brand"
                        href="index.html"
                        aria-label="TOPAZ Perfumes - Trang chủ"
                    >
                        <img
                            class="brand-logo"
                            src="images/Topaz Perfume Logo.png"
                            alt="TOPAZ Perfumes"
                        >
                    </a>
                    <!-- Thanh tìm kiếm -->
                    <form class="search-form" id="search-form" role="search">
                        <label class="visually-hidden" for="search-input">
                            Tìm kiếm nước hoa
                        </label>
                        <input
                            type="search"
                            id="search-input"
                            name="q"
                            placeholder="Tìm kiếm nước hoa..."
                            autocomplete="off"
                        >
                        <button class="search-button" type="submit">
                            Tìm kiếm
                        </button>
                    </form>
                    <!-- Tài khoản và giỏ hàng -->
                    <div class="header-actions">
                        <a class="header-action" href="dang_nhap.html" aria-label="Đăng nhập tài khoản">
                            <svg
                                width="25"
                                height="25"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <circle cx="12" cy="8" r="4"></circle>
                                <path d="M4.5 21a7.5 7.5 0 0 1 15 0"></path>
                            </svg>
                            <span>Tài khoản</span>
                        </a>
                        <button
                            class="header-action"
                            id="cart-button"
                            type="button"
                        >
                            <span aria-hidden="true">🛒</span>
                            <span>Giỏ hàng</span>
                            <span class="cart-count" id="cart-count">
                                0
                            </span>
                        </button>
                    </div>
                </div>
                <!-- Menu điều hướng -->
                <nav class="main-nav" aria-label="Điều hướng chính">
                    <div class="container nav-inner">
                        <button
                            class="menu-toggle"
                            id="menu-toggle"
                            type="button"
                            aria-expanded="false"
                            aria-controls="nav-menu"
                        >
                            <span aria-hidden="true">☰</span>
                            <span>Danh mục</span>
                        </button>
                        <ul class="nav-menu" id="nav-menu">
                            ${menu}
                        </ul>
                    </div>
                </nav>
            </header>
        `;
    }

    // 4. TẠO FOOTER

    function footerHTML() {
        return `
            <footer class="site-footer topaz-footer">
            <div class="container footer-heading">
                <img
                    src="images/Topaz Logo.png"
                    alt=""
                    class="footer-emblem"
                >
                <h2>TOPAZ PERFUME</h2>
                <p>Nơi hương thơm kể câu chuyện của bạn</p>
            </div>

            <div class="container footer-main">
                <section class="footer-column">
                    <h3>TRỤ SỞ CHÍNH</h3>
                    <p>Topaz Perfume</p>
                    <p>
                        Địa chỉ: 256 Đ. Nguyễn Văn Cừ,
                        Cái Khế, Cần Thơ, Việt Nam
                    </p>
                    <p>
                        Hotline:
                        <a href="tel:0793979390">0793979390</a>
                    </p>
                </section>

                <section class="footer-column">
                    <h3>CHÍNH SÁCH CỦA CHÚNG TÔI</h3>
                    <details class="footer-details">
                        <summary>Cam kết - Bảo hành</summary>
                        <p>
                            TOPAZ hướng đến việc cung cấp thông tin
                            sản phẩm minh bạch, tư vấn rõ ràng
                            và hỗ trợ khách hàng khi phát sinh
                            vấn đề với sản phẩm.
                        </p>
                        <p>
                            Điều kiện bảo hành cụ thể sẽ được
                            công bố khi cửa hàng chính thức vận hành.
                        </p>
                    </details>
                </section>

                <section class="footer-column">
                    <h3>HỖ TRỢ KHÁCH HÀNG</h3>
                    <p>
                        Hotline:
                        <a href="tel:0793979390">0793979390</a>
                    </p>
                    <p>
                        Email:
                        <a href="mailto:admin@topazperfume.vn">
                            admin@topazperfume.vn
                        </a>
                    </p>

                    <details class="footer-details">
                        <summary>Hướng dẫn sử dụng nước hoa</summary>
                        <p>
                            Xịt nước hoa lên da sạch tại các vị trí
                            như cổ tay và hai bên cổ. Giữ khoảng
                            cách xịt vừa phải, tránh chà xát cổ tay
                            sau khi xịt.
                        </p>
                        <p>
                            Bảo quản nước hoa tại nơi khô ráo,
                            tránh ánh nắng trực tiếp và nhiệt độ cao.
                        </p>
                    </details>
                </section>
            </div>

            <div class="footer-bottom">
                <div class="container">
                    <p>
                        © <span id="current-year"></span>
                        TOPAZ Perfumes. All rights reserved.
                    </p>
                </div>
            </div>
        </footer>
        `;
    }

    // 5. HIỂN THỊ HEADER VÀ FOOTER

    function mountLayout() {
        const header = document.querySelector("[data-site-header]");
        const footer = document.querySelector("[data-site-footer]");
        if (header) {
            header.innerHTML = headerHTML();
        }
        if (footer) {
            footer.innerHTML = footerHTML();
        }
    }

    // 6. ĐÓNG / MỞ MENU MOBILE

    function initMenu() {
        const toggle = document.getElementById("menu-toggle");
        const menu = document.getElementById("nav-menu");
        if (!toggle || !menu) {
            return;
        }
        function closeMenu() {
            menu.classList.remove("is-open");
            toggle.setAttribute("aria-expanded", "false");
        }
        toggle.addEventListener("click", function () {
            const isOpen = menu.classList.toggle("is-open");
            toggle.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        });
        document.addEventListener("click", function (event) {
            if (!menu.contains(event.target) &&
                !toggle.contains(event.target)) {
                closeMenu();
            }
        });
        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeMenu();
            }
        });
        menu.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", closeMenu);
        });
        window.addEventListener("resize", function () {
            if (window.innerWidth > 600) {
                closeMenu();
            }
        });
    }

    // 7. THÔNG BÁO DÙNG CHUNG

    function showToast(message, type = "info") {
        const validTypes = ["success", "error", "warning", "info"];
        if (!validTypes.includes(type)) {
            type = "info";
        }
        let container = document.querySelector(".toast-container");
        if (!container) {
            container = document.createElement("div");
            container.className = "toast-container";
            container.setAttribute("role", "status");
            container.setAttribute("aria-live", "polite");
            document.body.appendChild(container);
        }
        const toast = document.createElement("div");
        toast.className = `toast toast--${type}`;
        const text = document.createElement("span");
        text.className = "toast-text";
        text.textContent = message;
        const close = document.createElement("button");
        close.type = "button";
        close.className = "toast-close";
        close.textContent = "×";
        close.setAttribute("aria-label", "Đóng thông báo");
        function removeToast() {
            if (toast.isConnected) {
                toast.remove();
            }
        }
        close.addEventListener("click", removeToast);
        toast.appendChild(text);
        toast.appendChild(close);
        container.appendChild(toast);
        setTimeout(removeToast, 3200);
    }

    // 8. GIỎ HÀNG DEMO

    function readCart() {
        try {
            const data = JSON.parse(
                localStorage.getItem(CART_KEY)
            );
            if (data && typeof data === "object" && !Array.isArray(data)) {
                return data;
            }
            return {};
        } catch (error) {
            return {};
        }
    }
    function cartTotal() {
        const cart = readCart();
        return Object.values(cart).reduce(function (total, quantity) {
            const amount = Number(quantity);
            return total + (
                Number.isFinite(amount) && amount > 0
                    ? amount
                    : 0
            );
        }, 0);
    }
    function updateCartCount() {
        const count = document.getElementById("cart-count");
        if (count) {
            count.textContent = cartTotal();
        }
    }
    function addToCart(productName) {
        if (!productName) {
            showToast("Không xác định được sản phẩm.", "error");
            return;
        }
        const cart = readCart();
        cart[productName] = (Number(cart[productName]) || 0) + 1;
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            showToast("Không thể lưu giỏ hàng demo.", "error");
            return;
        }
        updateCartCount();
        showToast(
            "Đã thêm " + productName + " vào giỏ hàng demo.",
            "success"
        );
    }
    function initCart() {
        const cartButton = document.getElementById("cart-button");
        if (cartButton) {
            cartButton.addEventListener("click", function () {
                showToast(
                    "Giỏ hàng hiện đang ở chế độ demo.",
                    "info"
                );
            });
        }
        document.addEventListener("click", function (event) {
            const button = event.target.closest(".add-to-cart");
            if (button) {
                addToCart(button.dataset.product);
            }
        });
        window.addEventListener("storage", function (event) {

            if (event.key === CART_KEY) {
                updateCartCount();
            }
        });
        updateCartCount();
    }

    // ========================================
    // 9. XỬ LÝ TÌM KIẾM
    // ========================================

    function initSearch() {

        const form = document.getElementById("search-form");
        const input = document.getElementById("search-input");

        if (!form || !input) {
            return;
        }

        const params = new URLSearchParams(window.location.search);

        input.value = params.get("q") || "";

        form.addEventListener("submit", function (event) {

            event.preventDefault();

            const keyword = input.value.trim();

            const searchEvent = new CustomEvent("topaz:search", {
                detail: { query: keyword },
                cancelable: true
            });

            // Trang sản phẩm có thể tự xử lý tìm kiếm.
            const shouldNavigate = document.dispatchEvent(searchEvent);

            if (shouldNavigate) {
                window.location.href = SEARCH_PAGE +
                    (keyword ? "?q=" + encodeURIComponent(keyword) : "");
            }
        });
    }

    // 10. CÁC TƯƠNG TÁC CHUNG

    function initCommonActions() {
        document.querySelectorAll(".placeholder-link").forEach(function (button) {
            button.addEventListener("click", function () {
                showToast(
                    "Nội dung này đang được xây dựng.",
                    "info"
                );
            });
        });
        const year = document.getElementById("current-year");
        if (year) {
            year.textContent = new Date().getFullYear();
        }
    }

    // 11. KHỞI TẠO

    function initBrandMenu() {
        const wrapper = document.getElementById("brand-menu");
        const trigger = document.getElementById("brand-trigger");

        if (!wrapper || !trigger) return;

        function setOpen(open) {
            wrapper.classList.toggle("is-open", open);
            trigger.setAttribute("aria-expanded", String(open));
        }

        trigger.addEventListener("click", function () {
            setOpen(!wrapper.classList.contains("is-open"));
        });

        wrapper.addEventListener("mouseenter", function () {
            if (window.matchMedia("(hover: hover)").matches) {
                setOpen(true);
            }
        });

        wrapper.addEventListener("mouseleave", function () {
            setOpen(false);
        });

        document.addEventListener("click", function (event) {
            if (!wrapper.contains(event.target)) {
                setOpen(false);
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" &&
                wrapper.classList.contains("is-open")) {
                setOpen(false);
                trigger.focus();
            }
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        mountLayout();
        initMenu();
        initBrandMenu();
        initSearch();
        initCart();
        initCommonActions();

    });

    // Cho phép các file JavaScript khác sử dụng.
    window.Topaz = {
        toast: showToast,
        addToCart: addToCart,
        cartTotal: cartTotal
    };

})();