"use strict";

/* TOPAZ - Trang chủ sử dụng dữ liệu sản phẩm từ PostgreSQL. */

document.addEventListener("DOMContentLoaded", () => {
    const bestGrid = document.getElementById("product-grid");
    const newTrack = document.getElementById("carousel-track");

    const priceFormat = new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    });

    // Tạo phần tử HTML với nội dung an toàn.
    function makeText(tag, className, value) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        element.textContent = value;
        return element;
    }

    // Tạo một thẻ sản phẩm từ dữ liệu API.
    function makeCard(product, showNewBadge = false) {
        const card = document.createElement("article");
        card.className = "product-card";

        if (showNewBadge) {
            card.appendChild(
                makeText("span", "badge", "NEW")
            );
        }

        // Liên kết sang trang chi tiết sản phẩm.
        const link = document.createElement("a");
        link.className = "product-image-link";

        link.href = "chi_tiet_san_pham.html?id="
            + encodeURIComponent(product.id);

        // Ảnh dự phòng khi chưa có ảnh hoặc ảnh lỗi.
        const placeholder = makeText(
            "span",
            "product-image home-image-placeholder",
            "Chưa có ảnh"
        );

        const path = String(product.image || "");

        if (path.startsWith("/") && !path.startsWith("//")) {
            const image = document.createElement("img");

            image.className = "product-image";
            image.src = path;
            image.alt = "Nước hoa " + product.name;
            image.loading = "lazy";

            image.addEventListener("error", () => {
                image.replaceWith(placeholder);
            });

            link.appendChild(image);
        } else {
            link.appendChild(placeholder);
        }

        card.appendChild(link);

        // Khu vực thông tin sản phẩm.
        const info = document.createElement("div");
        info.className = "product-info";

        const genderLabels = {
            "Nam": "NƯỚC HOA NAM",
            "Nữ": "NƯỚC HOA NỮ",
            "Unisex": "NƯỚC HOA UNISEX"
        };

        info.appendChild(makeText(
            "p",
            "product-category",
            genderLabels[product.gender] || "NƯỚC HOA"
        ));

        // Tên sản phẩm.
        const heading = document.createElement("h3");

        const titleLink = document.createElement("a");
        titleLink.href = link.href;
        titleLink.textContent = product.name;

        heading.appendChild(titleLink);
        info.appendChild(heading);

        // Giá bán.
        info.appendChild(makeText(
            "p",
            "product-price",
            priceFormat.format(product.price)
        ));

        // Nút giỏ hàng dùng lại cơ chế hiện tại của common.js.
        const addButton = makeText(
            "button",
            "button button-outline add-to-cart",
            "Thêm vào giỏ"
        );
        addButton.type = "button"; 
        // Luu ID san pham de gui cho Backend.
        addButton.dataset.productId = String(product.id);
        info.appendChild(addButton);
        card.appendChild(info);
        return card;
    }

    // Hiển thị một danh sách sản phẩm.
    function renderList(container, items, isNew, emptyText) {
        container.replaceChildren();

        if (items.length === 0) {
            container.appendChild(
                makeText("p", "home-empty", emptyText)
            );
            return;
        }

        items.forEach(item => {
            container.appendChild(makeCard(item, isNew));
        });
    }

    // Lấy dữ liệu từ API trang chủ.
    async function loadHomeProducts() {
        const response = await fetch("/api/home-products", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                "API trả về HTTP " + response.status
            );
        }

        const result = await response.json();

        if (!result.success || !result.data) {
            throw new Error(
                result.message || "Dữ liệu sản phẩm không hợp lệ"
            );
        }

        const {
            featured,
            new_arrivals: newArrivals,
            featured_mode: mode
        } = result.data;

        if (
            !Array.isArray(featured) ||
            !Array.isArray(newArrivals)
        ) {
            throw new Error("Danh sách sản phẩm không hợp lệ");
        }

        // Có doanh số thật mới dùng nhãn BEST SELLER.
        const label = document.querySelector(
            "#products .section-heading .eyebrow"
        );

        if (label) {
            label.textContent = mode === "best_seller"
                ? "BEST SELLER"
                : "FEATURED PRODUCTS";
        }

        // Hiển thị hai khu vực trang chủ.
        renderList(
            bestGrid,
            featured,
            false,
            "Chưa có sản phẩm để giới thiệu."
        );

        renderList(
            newTrack,
            newArrivals,
            true,
            "Chưa có sản phẩm mới."
        );
    }

    // Chạy chức năng tải sản phẩm.
    if (bestGrid && newTrack) {
        loadHomeProducts().catch(error => {
            console.error("TOPAZ home products:", error);

            renderList(
                bestGrid,
                [],
                false,
                "Không thể tải sản phẩm. Vui lòng thử lại."
            );

            renderList(
                newTrack,
                [],
                true,
                "Không thể tải hàng mới về."
            );
        });
    }

    // Giữ nguyên chức năng chuyển sản phẩm carousel.
    const track = document.getElementById("carousel-track");

    document.querySelectorAll(".carousel-btn").forEach(button => {
        button.addEventListener("click", () => {
            if (!track) return;

            const direction = Number(button.dataset.dir) || 1;

            track.scrollBy({
                left: direction * track.clientWidth * 0.8,
                behavior: "smooth"
            });
        });
    });

    // Giữ nguyên chức năng Xem thêm / Thu gọn giới thiệu.
    const introButton = document.getElementById("intro-toggle");
    const introContent = document.getElementById("intro-more");

    if (introButton && introContent) {
        introButton.addEventListener("click", () => {
            const expand = introContent.hidden;

            introContent.hidden = !expand;

            introButton.setAttribute(
                "aria-expanded",
                String(expand)
            );

            const label = introButton.querySelector(
                ".intro-toggle-text"
            );

            if (label) {
                label.textContent = expand
                    ? "Thu gọn"
                    : "Xem thêm";
            }
        });
    }
});
