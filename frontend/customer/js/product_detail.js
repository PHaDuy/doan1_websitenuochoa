
"use strict";

(function () {
    const $ = id => document.getElementById(id);

    let product = null;

    const formatPrice = value =>
        Number(value).toLocaleString("vi-VN") + " ₫";

    function setText(id, value) {
        const element = $(id);

        if (element) {
            element.textContent = value ?? "";
        }
    }

    function formatList(items) {
        if (!Array.isArray(items) || items.length === 0) {
            return "Đang cập nhật";
        }

        return items.join(", ");
    }

    function setQuantity(value) {
        const input = $("detail-quantity");

        const max = Math.max(
            1,
            Math.min(99, product?.stock ?? 99)
        );

        const number = Number(value);

        input.value = Number.isFinite(number)
            ? Math.max(1, Math.min(max, Math.floor(number)))
            : 1;
    }

    // Tạo bảng thông số từ dữ liệu PostgreSQL.
    function renderSpecs() {
        const specs = [
            ["Thương hiệu", product.brand],
            ["Xuất xứ", product.origin],
            ["Giới tính", product.gender],
            ["Nhóm hương", formatList(product.groups)],
            ["Phong cách", product.style],
            ["Nồng độ", product.concentration],
            ["Mùa phù hợp", formatList(product.seasons)],
            ["Thích hợp", product.suitable]
        ];

        const container = $("detail-specs");
        container.replaceChildren();

        specs.forEach(([label, value]) => {
            const row = document.createElement("div");
            row.className = "detail-spec-row";

            const dt = document.createElement("dt");
            dt.textContent = label;

            const dd = document.createElement("dd");
            dd.textContent = value || "Đang cập nhật";

            row.append(dt, dd);
            container.appendChild(row);
        });
    }

    // Hiển thị ảnh thật của sản phẩm.
    function renderGallery() {
        const thumbnails = $("detail-thumbnails");
        const main = $("detail-main-image");
        const fallback = $("detail-image-fallback");
        const zoom = $("detail-zoom");

        const images = Array.isArray(product.images)
            ? product.images.filter(Boolean)
            : [];

        thumbnails.replaceChildren();

        let currentImage = "";

        
    function showImage(index) {
        const path = images[index];

        if (!path) {
            return Promise.resolve();
        }

        currentImage = path;

        main.hidden = true;
        fallback.hidden = false;
        zoom.hidden = true;

        thumbnails.querySelectorAll("button").forEach(
            (button, position) => {
                button.setAttribute(
                    "aria-pressed",
                    String(position === index)
                );
            }
        );

        return new Promise(resolve => {
            let finished = false;

            function finish(loaded) {
                if (finished) return;

                finished = true;

                main.hidden = !loaded;
                fallback.hidden = loaded;
                zoom.hidden = !loaded;

                resolve();
            }

            main.onload = () => finish(true);
            main.onerror = () => finish(false);

            main.alt = product.name + " - ảnh " + (index + 1);
            main.src = path;

            if (main.complete) {
                finish(main.naturalWidth > 0);
            }
        });
    }


        images.forEach((path, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "detail-thumbnail";
            button.setAttribute(
                "aria-label",
                "Xem ảnh sản phẩm " + (index + 1)
            );

            const image = document.createElement("img");
            image.src = path;
            image.alt = "";
            image.loading = "lazy";

            button.appendChild(image);

            button.addEventListener("click", () => {
                showImage(index);
            });

            thumbnails.appendChild(button);
        });

        
        const firstImageReady = images.length > 0
            ? showImage(0)
            : Promise.resolve();

        if (images.length === 0) {
            main.hidden = true;
            fallback.hidden = false;
            zoom.hidden = true;
        }


        zoom.onclick = () => {
            if (currentImage && !main.hidden) {
                window.open(
                    currentImage,
                    "_blank",
                    "noopener,noreferrer"
                );
            }
        };
        return firstImageReady;
    }

    function renderBreadcrumb() {
        const gender = product.gender;

        const categories = {
            "Nam": ["nam", "Nước hoa nam"],
            "Nữ": ["nu", "Nước hoa nữ"],
            "Unisex": ["unisex", "Nước hoa unisex"]
        };

        const category = categories[gender];

        const link = document.querySelector(
            '.detail-breadcrumb a[href^="san_pham.html"]'
        );

        if (link && category) {
            link.href = "san_pham.html?cat=" + category[0];
            link.textContent = category[1];
        }
    }

    function renderProduct() {
        setText("detail-name", product.name);
        setText("crumb-product", product.name);
        setText("detail-price", formatPrice(product.price));
        const stock = Math.max(0, Number(product.stock) || 0);
        setText(
            "detail-stock",
            stock > 0 ? `Còn: ${stock} sản phẩm` : "Hết hàng"
        );
        setText("detail-size", product.size + "ml");
        setText(
            "detail-description-text",
            product.description || "Thông tin đang được cập nhật."
        );

        document.title = product.name + " | TOPAZ Perfumes";

        renderSpecs();
        const firstImageReady = renderGallery();
        renderBreadcrumb();

        const unavailable = product.stock <= 0;

        $("detail-add-cart").disabled = unavailable;
        $("detail-buy-now").disabled = unavailable;

        if (unavailable) {
            $("detail-add-cart").textContent = "Hết hàng";
        }

        $("detail-quantity").max = Math.max(
            1,
            Math.min(99, product.stock)
        );
        return firstImageReady;
    }

    // Các nút số lượng và giỏ hàng.
    function bindButtons() {
        $("detail-decrease").addEventListener("click", () => {
            setQuantity(Number($("detail-quantity").value) - 1);
        });

        $("detail-increase").addEventListener("click", () => {
            setQuantity(Number($("detail-quantity").value) + 1);
        });

        $("detail-quantity").addEventListener("change", () => {
            setQuantity($("detail-quantity").value);
        });

        $("detail-add-cart").addEventListener("click", () => {
            if (!product || product.stock <= 0) return;

            setQuantity($("detail-quantity").value);

            const quantity = Number($("detail-quantity").value);

            if (
                window.Topaz &&
                typeof window.Topaz.addToCart === "function"
            ) {               
            // Gui ID va so luong cua san pham dang xem.
            window.Topaz.addToCart(product.id, quantity);
            } else {
                alert("Chưa kết nối giỏ hàng demo.");
            }
        });

        
        // MUA NGAY: yêu cầu đăng nhập trước khi đặt hàng.
        $("detail-buy-now").addEventListener("click", async () => {
            if (!product || product.stock <= 0) return;

            // Chuan hoa so luong truoc khi mua.
            setQuantity($("detail-quantity").value);

            const quantity = Number($("detail-quantity").value);

            // Kiem tra dang nhap qua PHP Session.
            if (
                !window.Topaz ||
                typeof window.Topaz.requireLoginForPurchase !== "function"
            ) {
                window.Topaz?.toast(
                    "Không thể kiểm tra tài khoản.",
                    "error"
                );
                return;
            }

            const button = $("detail-buy-now");
            button.disabled = true;

            try {
                const authenticated =
                    await window.Topaz.requireLoginForPurchase();

                if (!authenticated) return;

                // Chuyen dung ID va so luong sang trang thanh toan.
                const params = new URLSearchParams({
                    buy_now: String(product.id),
                    quantity: String(quantity)
                });

                window.location.assign(
                    "thanh_toan.html?" + params.toString()
                );
            } finally {
                button.disabled = false;
            }
        });

    }

    // Gọi API để lấy đúng sản phẩm theo ID.
    async function loadProduct() {
        const params = new URLSearchParams(location.search);
        const id = Number(params.get("id"));

        if (!Number.isSafeInteger(id) || id < 1) {
            throw new Error("Thiếu ID sản phẩm hợp lệ trên URL");
        }

        const response = await fetch(
            "/api/products/detail?id=" + encodeURIComponent(id),
            {
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.data) {
            throw new Error(
                result.message ||
                "HTTP " + response.status
            );
        }

        product = result.data;

        await renderProduct();
    }

    
    document.addEventListener("DOMContentLoaded", async () => {
        bindButtons();

        try {
            await loadProduct();

        } catch (error) {
            console.error("TOPAZ product detail:", error);

            setText("detail-name", "Không thể tải sản phẩm");
            setText("detail-price", "");
            setText("detail-description-text", error.message);

            $("detail-add-cart").disabled = true;
            $("detail-buy-now").disabled = true;

        } finally {
            // Du thanh cong hay loi, deu ket thuc loading.
            $("detail-loading").hidden = true;

            document.querySelector(".detail-main").hidden = false;
            document.querySelector(".detail-benefits").hidden = false;
            document.querySelector(".detail-description").hidden = false;
        }
    });

})();
