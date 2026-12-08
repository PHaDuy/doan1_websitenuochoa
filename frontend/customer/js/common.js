"use strict";

/**
 * Chức năng: Xử lý các thành phần dùng chung.
 */

(function () {
    // 1. CẤU HÌNH CHUNG

    const SEARCH_PAGE = "san_pham.html";
    // Danh sach duoc tai dong tu PostgreSQL.
    const BRAND_NAMES = [];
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
                    const brandUrl = "san_pham.html?brand=" +
                        encodeURIComponent(name);
                    return `
                        <li>
                            <a class="brand-option" href="${brandUrl}">
                                ${name}
                            </a>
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
                            src="images/Topaz Logo Txt.png"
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
                        <button
                            class="search-button"
                            type="submit"
                            aria-label="Tìm kiếm"
                        >
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <circle cx="11" cy="11" r="7"></circle>
                                <path d="m20 20-4-4"></path>
                            </svg>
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

    // 7. THONG BAO TOAST DUNG CHUNG CHO TOPAZ
    function showToast(message, type = "info", options = {}) {
        const titles = {
            success: "Thành công!",
            error: "Có lỗi xảy ra",
            warning: "Lưu ý",
            info: "Thông báo"
        };

        const icons = {
            success: "✓",
            error: "!",
            warning: "!",
            info: "i"
        };

        if (!titles[type]) type = "info";

        // Tao container neu chua ton tai.
        let container = document.querySelector(".toast-container");

        if (!container) {
            container = document.createElement("div");
            container.className = "toast-container";
            container.setAttribute("aria-live", "polite");
            document.body.appendChild(container);
        }

        // Khong de qua nhieu thong bao chen len nhau.
        if (container.children.length >= 3) {
            container.firstElementChild.remove();
        }

        const toast = document.createElement("div");
        toast.className = `toast toast--${type}`;
        toast.setAttribute("role", "status");

        const icon = document.createElement("span");
        icon.className = "toast-icon";
        icon.textContent = icons[type];
        icon.setAttribute("aria-hidden", "true");

        const content = document.createElement("div");
        content.className = "toast-content";

        const title = document.createElement("strong");
        title.className = "toast-title";
        title.textContent = options.title || titles[type];

        const description = document.createElement("p");
        description.className = "toast-text";
        description.textContent = message;

        content.append(title, description);

        // Nut xem gio hang neu thong bao co hanh dong.
        if (options.actionHref && options.actionLabel) {
            const action = document.createElement("a");
            action.className = "toast-action";
            action.href = options.actionHref;
            action.textContent = options.actionLabel + " →";

            content.appendChild(action);
        }

        const close = document.createElement("button");
        close.type = "button";
        close.className = "toast-close";
        close.textContent = "×";
        close.setAttribute("aria-label", "Đóng thông báo");

        let timer;

        function dismiss() {
            clearTimeout(timer);
            toast.remove();
        }

        close.addEventListener("click", dismiss);

        toast.append(icon, content, close);
        container.appendChild(toast);

        timer = setTimeout(dismiss, 4500);
    }
// HOP THOAI XAC NHAN DUNG CHUNG
function confirmAction(options = {}) {
    return new Promise(resolve => {
        const dialog = document.createElement("dialog");
        dialog.className = "topaz-confirm";

        const header = document.createElement("div");
        header.className = "topaz-confirm-header";

        const icon = document.createElement("span");
        icon.className = "topaz-confirm-icon";
        icon.textContent = "!";
        icon.setAttribute("aria-hidden", "true");

        const title = document.createElement("h2");
        title.textContent = options.title || "Xác nhận thao tác";

        header.append(icon, title);

        const description = document.createElement("p");
        description.className = "topaz-confirm-description";
        description.textContent =
            options.message || "Bạn có chắc chắn muốn tiếp tục?";

        const actions = document.createElement("div");
        actions.className = "topaz-confirm-actions";

        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "topaz-confirm-cancel";
        cancel.textContent = options.cancelText || "Giữ lại";

        const confirm = document.createElement("button");
        confirm.type = "button";
        confirm.className = "topaz-confirm-submit";
        confirm.textContent = options.confirmText || "Xác nhận";

        actions.append(cancel, confirm);
        dialog.append(header, description, actions);
        document.body.appendChild(dialog);

        let finished = false;

        function finish(accepted) {
            if (finished) return;
            finished = true;

            dialog.close();
            dialog.remove();
            resolve(accepted);
        }

        cancel.addEventListener("click", () => finish(false));
        confirm.addEventListener("click", () => finish(true));

        // Nhan Escape cung co nghia la khong dong y.
        dialog.addEventListener("cancel", event => {
            event.preventDefault();
            finish(false);
        });

        dialog.showModal();
        cancel.focus();
    });
}
// 8. GIO HANG THAT - POSTGRESQL
// Luu so luong tam thoi de hien thi tren Header.
// Du lieu chinh thuc van duoc lay tu Backend.
let cartItemCount = 0;

// 8.1. KIEM TRA DANG NHAP
async function requireLoginForPurchase() {
    try {
        const response = await fetch("/auth-status", {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!response.ok) {
            throw new Error("Không kiểm tra được phiên đăng nhập.");
        }
        const status = await response.json();
        if (status.authenticated && status.user) {
            return true;
        }
        alert("Vui lòng đăng nhập để tiếp tục mua hàng.");
        window.location.assign("dang_nhap.html");
        return false;
    } catch (error) {
        showToast(error.message, "error");
        return false;
    }
}

// 8.2. LAY SO LUONG SAN PHAM TRONG GIO
function cartTotal() {
    return cartItemCount;
}

// 8.3. CAP NHAT SO LUONG GIO HANG TREN HEADER
async function updateCartCount() {
    const badge = document.getElementById("cart-count");
    if (!badge) return;
    badge.textContent = "0";
    cartItemCount = 0;

    try {
        const response = await fetch("/api/cart", {
            credentials: "same-origin",
            cache: "no-store"
        });

        // Khach chua dang nhap se co gio bang 0.
        if (response.status === 401) return;
        if (!response.ok) {
            throw new Error("Không tải được giỏ hàng.");
        }
        const result = await response.json();
        if (result.success && result.data) {
            cartItemCount = Number(result.data.count) || 0;
            badge.textContent = String(cartItemCount);
        }
    } catch (error) {
        console.warn("TOPAZ CART:", error);
    }
}

// 8.4. THEM SAN PHAM VAO POSTGRESQL
async function addToCart(productId, quantity = 1) {
    const id = Number(productId);
    const qty = Number(quantity);

    // Khong su dung ten san pham lam khoa.
    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !Number.isInteger(qty) ||
        qty < 1 ||
        qty > 99
    ) {
        showToast("Sản phẩm hoặc số lượng không hợp lệ.", "error");
        return false;
    }

    // Kiem tra dang nhap.
    const authenticated = await requireLoginForPurchase();
    if (!authenticated) return false;
    try {
        // Lay CSRF token.
        const csrfResponse = await fetch("/csrf-token", {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!csrfResponse.ok) {
            throw new Error("Không lấy được CSRF token.");
        }
        const csrf = await csrfResponse.json();

        // Gui san pham len PHP.
        const response = await fetch("/api/cart", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": csrf.csrf_token
            },
            body: JSON.stringify({
                action: "add",
                product_id: id,
                quantity: qty
            })
        });

        if (response.status === 401) {
            window.location.assign("dang_nhap.html");
            return false;
        }
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
            throw new Error(
                result?.message || "Không thể thêm vào giỏ hàng."
            );
        }

        // Cap nhat so luong that tu Backend.
        cartItemCount = Number(result.data.count) || 0;
        const badge = document.getElementById("cart-count");
        if (badge) {
            badge.textContent = String(cartItemCount);
        }
        showToast(
            `Đã thêm ${qty} sản phẩm vào giỏ hàng.`,
            "success",
            {
                title: "Đã thêm vào giỏ hàng!",
            }
        );
        return true;
    } catch (error) {
        console.error("TOPAZ ADD CART:", error);
        showToast(error.message, "error");
        return false;
    }
}

// 8.5. KET NOI CAC NUT GIO HANG TREN WEBSITE
function initCart() {

    // NUT GIO HANG TREN HEADER
    const cartButton = document.getElementById("cart-button");
    if (cartButton) {
        cartButton.addEventListener("click", async () => {
            const authenticated = await requireLoginForPurchase();
            if (!authenticated) return;

            // Mo trang gio hang rieng.
            window.location.assign("gio_hang.html");
        });
    }

    // CAC NUT THEM GIO TREN DANH SACH SAN PHAM.
    document.addEventListener("click", async event => {
        const button = event.target.closest(".add-to-cart");
        if (!button || button.disabled) return;

        // ID do Frontend nhan tu API san pham.
        const productId = button.dataset.productId;
        button.disabled = true;
        try {
            await addToCart(productId, 1);
        } finally {
            button.disabled = false;
        }
    });

    // Cap nhat gio khi quay lai tab hoac trang.
    window.addEventListener("pageshow", updateCartCount);
    updateCartCount();
}

    // 9. XỬ LÝ TÌM KIẾM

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

    //Gọi ý tìm kiếm

    function initSearchSuggestions() {
        const form = document.getElementById("search-form");
        const input = document.getElementById("search-input");
        if (!form || !input) return;

        // Gợi ý được lấy từ server khi người dùng gõ,
        // không tải trước toàn bộ sản phẩm.
        let products = [];            // kết quả gợi ý hiện tại (tối đa 7)
        let debounceTimer = null;     // chờ người dùng gõ xong
        let currentController = null; // để hủy request cũ
        let requestId = 0;            // chống kết quả cũ đè kết quả mới

        const panel = document.createElement("div");
        panel.id = "topaz-search-suggestions";
        panel.className = "topaz-search-suggestions";
        panel.setAttribute("role", "listbox");
        panel.setAttribute("aria-label", "Sản phẩm gợi ý");
        panel.hidden = true;
        form.appendChild(panel);
        input.setAttribute("role", "combobox");
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-controls", panel.id);
        input.setAttribute("aria-expanded", "false");

        let results = [];
        let activeIndex = -1;

        //function normalize(value) {
           // return String(value).normalize("NFD")
              //  .replace(/[\u0300-\u036f]/g, "")
              //  .toLowerCase()
               // .replace(/đ/g, "d")
              //  .replace(/\bbleu\b/g, "blue")
              //  .trim();
       // }

        function closePanel() {
            panel.hidden = true;
            activeIndex = -1;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
        }

        function setActive(index) {
            activeIndex = index;
            const links = panel.querySelectorAll(".topaz-suggest-item");
            links.forEach((link, i) => {
                link.classList.toggle("is-active", i === index);
                link.setAttribute("aria-selected", String(i === index));
            });
            if (index >= 0 && links[index]) {
                input.setAttribute("aria-activedescendant", links[index].id);
                links[index].scrollIntoView({block:"nearest"});
            } else {
                input.removeAttribute("aria-activedescendant");
            }
        }

        function makeItem(product, index) {
            const link = document.createElement("a");
            link.className = "topaz-suggest-item";
            link.href = "san_pham.html?q=" + encodeURIComponent(product.name);
            link.id = "topaz-suggest-item-" + index;
            link.setAttribute("role", "option");
            link.setAttribute("aria-selected", "false");
            const media = document.createElement("span");
            media.className = "topaz-suggest-media";
            if (product.image) {
                const image = document.createElement("img");
                image.src = product.image;
                image.alt = "";
                image.loading = "lazy";
                media.appendChild(image);
            } else {
                const bottle = document.createElement("span");
                bottle.className = "topaz-suggest-bottle";
                bottle.style.setProperty("--bottle", product.color || "#39516b");
                media.appendChild(bottle);
            }
            const detail = document.createElement("span");
            detail.className = "topaz-suggest-detail";

            const name = document.createElement("strong");
            name.textContent = product.name;

            const brand = document.createElement("small");
            brand.textContent = product.brand;
            detail.append(name, brand);

            const price = document.createElement("span");
            price.className = "topaz-suggest-price";
            price.textContent = Number(product.price).toLocaleString("vi-VN") + " ₫";
            link.append(media, detail, price);
            link.addEventListener("mouseenter", () => setActive(index));
            return link;
        }

        // Hiển thị gợi ý từ biến `products` (đã lấy từ server).
        function renderSuggestions() {
            panel.replaceChildren();
            results = products.slice(0, 7);
            activeIndex = -1;
            input.removeAttribute("aria-activedescendant");

            if (results.length === 0) {
                const empty = document.createElement("p");
                empty.className = "topaz-suggest-empty";
                empty.textContent = "Không tìm thấy sản phẩm phù hợp.";
                panel.appendChild(empty);
            } else {
                const fragment = document.createDocumentFragment();
                results.forEach((product, index) => {
                    fragment.appendChild(makeItem(product, index));
                });
                panel.appendChild(fragment);
            }

            panel.hidden = false;
            input.setAttribute("aria-expanded", "true");
        }

        // Hỏi server gợi ý cho từ khóa hiện tại.
        async function fetchSuggestions(keyword) {
            // Hủy request cũ nếu còn đang chạy.
            if (currentController) currentController.abort();
            currentController = new AbortController();

            const thisRequest = ++requestId;

            try {
                const response = await fetch(
                    "/api/search-suggest?q=" + encodeURIComponent(keyword),
                    {
                        cache: "no-store",
                        credentials: "same-origin",
                        signal: currentController.signal
                    }
                );

                if (!response.ok) {
                    throw new Error("HTTP " + response.status);
                }

                const result = await response.json();

                if (!result.success || !Array.isArray(result.data)) {
                    throw new Error("API gợi ý không hợp lệ");
                }

                // Bỏ qua nếu người dùng đã gõ tiếp hoặc đã xóa ô tìm kiếm.
                if (
                    thisRequest !== requestId ||
                    input.value.trim() !== keyword
                ) {
                    return;
                }

                products = result.data;
                renderSuggestions();

            } catch (error) {
                // Request bị hủy chủ động thì không phải lỗi.
                if (error.name === "AbortError") return;

                console.error("TOPAZ suggestions:", error);

                if (thisRequest === requestId) closePanel();
            }
        }

        // Gọi mỗi khi người dùng gõ hoặc click vào ô tìm kiếm.
        function updateSuggestions() {
            clearTimeout(debounceTimer);

            const keyword = input.value.trim();

            // Dưới 2 ký tự: đóng gợi ý và hủy request đang chạy.
            if (keyword.length < 2) {
                ++requestId;
                if (currentController) currentController.abort();
                products = [];
                results = [];
                panel.replaceChildren();
                closePanel();
                return;
            }

            // Chờ 250ms sau lần gõ cuối rồi mới gọi server.
            debounceTimer = setTimeout(() => {
                fetchSuggestions(keyword);
            }, 250);
        }

        input.addEventListener("input", updateSuggestions);
        input.addEventListener("focus", updateSuggestions);
        input.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closePanel();
                return;
            }
            if (panel.hidden || results.length === 0) return;
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((activeIndex + 1) % results.length);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive(activeIndex <= 0 ? results.length - 1 : activeIndex - 1);
            } else if (event.key === "Enter" && activeIndex >= 0) {
                event.preventDefault();
                window.location.assign(
                    "san_pham.html?q=" + encodeURIComponent(results[activeIndex].name)
                );
            }
        });
        document.addEventListener("pointerdown", event => {
            if (!form.contains(event.target)) closePanel();
        });
        form.addEventListener("submit", () => {
            // Hủy mọi yêu cầu gợi ý còn chờ để panel không bật lại.
            clearTimeout(debounceTimer);
            ++requestId;
            if (currentController) currentController.abort();
            closePanel();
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

    // 11. TAI THUONG HIEU DANG HOAT DONG TU POSTGRESQL
    async function loadBrandMenu() {
        const dropdown = document.getElementById("brand-dropdown");

        if (!dropdown) return;

        // Xoa danh sach cu de tranh hien thuong hieu da an.
        dropdown.replaceChildren();

        try {
            const response = await fetch("/api/catalog-options", {
                cache: "no-store",
                credentials: "same-origin"
            });

            if (!response.ok) {
                throw new Error("Không tải được danh sách thương hiệu.");
            }

            const json = await response.json();

            if (
                json.success !== true ||
                !Array.isArray(json.data?.brands)
            ) {
                throw new Error("Danh sách thương hiệu không hợp lệ.");
            }

            // Tao menu tu danh sach lay duoc.
            json.data.brands.forEach(name => {
                const li = document.createElement("li");
                const link = document.createElement("a");

                link.className = "brand-option";
                link.href = "san_pham.html?brand=" +
                    encodeURIComponent(name);

                link.textContent = name;

                li.append(link);
                dropdown.append(li);
            });

        } catch (error) {
            console.error("TOPAZ brand menu:", error);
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

    // Tao header va footer ngay khi HTML da san sang
    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            mountLayout,
            { once: true }
        );
    } else {
        mountLayout();
    }

    // Khoi tao cac chuc nang tuong tac
    document.addEventListener("DOMContentLoaded", function () {
        initMenu();
        initBrandMenu();
        loadBrandMenu();
        initSearch();
        initSearchSuggestions();
        initCart();
        initCommonActions();
    });
   
    // Các chức năng dùng chung cho toàn bộ Customer.
    window.Topaz = {
        toast: showToast,
        confirmAction: confirmAction,
        addToCart: addToCart,
        cartTotal: cartTotal,
        updateCartCount: updateCartCount,
        requireLoginForPurchase: requireLoginForPurchase
    };

})();