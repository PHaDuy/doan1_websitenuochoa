"use strict";
/* Demo frontend: thay PRODUCT bang du lieu API o job backend. */
(function () {
  const PRODUCT = {
    id: 1,
    name: "Versace Bright Crystal EDT",
    price: 2650000,
    brand: "Versace",
    origin: "Ý",
    gender: "Nữ",
    family: "Hoa cỏ trái cây",
    style: "Thanh lịch, nữ tính, nhẹ nhàng",
    concentration: "Eau de Toilette (EDT)",
    size: 90,
    seasons: ["Xuân", "Hạ"],
    suitable: ["Ban ngày"],
    description: "Versace Bright Crystal EDT mang đến cảm giác tươi mát, nhẹ nhàng và thanh lịch. Hương thơm lấy cảm hứng từ sự rạng rỡ và nữ tính, phù hợp với phong cách sử dụng hằng ngày. Đây là nội dung minh họa giao diện TOPAZ, chưa phải mô tả được quản trị viên nhập từ PostgreSQL.",
    images: [
      "images/products/versace-bright-crystal-1.jpg",
      "images/products/versace-bright-crystal-2.jpg",
      "images/products/versace-bright-crystal-3.jpg",
      "images/products/versace-bright-crystal-4.jpg"
    ]
  };

  const $ = id => document.getElementById(id);
  const text = (id, value) => { const e = $(id); if (e) e.textContent = value; };
  const formatPrice = value => Number(value).toLocaleString("vi-VN") + " ₫";
  const specs = [
    ["Thương hiệu", PRODUCT.brand],
    ["Xuất xứ", PRODUCT.origin],
    ["Giới tính", PRODUCT.gender],
    ["Nhóm hương", PRODUCT.family],
    ["Phong cách", PRODUCT.style],
    ["Nồng độ", PRODUCT.concentration],
    ["Mùa phù hợp", PRODUCT.seasons.join(", ")],
    ["Thích hợp", PRODUCT.suitable.join(", ")]
  ];

  function setQuantity(value) {
    const input = $("detail-quantity");
    const numeric = Number(value);
    input.value = Number.isFinite(numeric)
      ? Math.min(99, Math.max(1, Math.floor(numeric))) : 1;
  }

  function createGallery() {
    const thumbnails = $("detail-thumbnails");
    const main = $("detail-main-image");
    const fallback = $("detail-image-fallback");
    const zoom = $("detail-zoom");
    const available = new Array(PRODUCT.images.length).fill(false);
    let selected = 0;

    function show(index) {
      selected = index;
      thumbnails.querySelectorAll("button").forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === index));
      });
      if (available[index]) {
        main.src = PRODUCT.images[index];
        main.alt = PRODUCT.name + " - ảnh " + (index + 1);
        main.hidden = false;
        fallback.hidden = true;
        zoom.hidden = false;
      } else {
        main.hidden = true;
        main.removeAttribute("src");
        fallback.hidden = false;
        zoom.hidden = true;
      }
    }

    PRODUCT.images.forEach((path, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "detail-thumbnail";
      button.setAttribute("aria-label", "Chọn ảnh " + (index + 1));
      button.setAttribute("aria-pressed", "false");
      const placeholder = document.createElement("span");
      placeholder.className = "detail-mini-bottle";
      button.appendChild(placeholder);
      const image = new Image();
      image.alt = "";
      image.loading = "lazy";
      image.onload = () => {
        available[index] = true;
        button.replaceChildren(image);
        if (selected === index) show(index);
      };
      image.onerror = () => {
        available[index] = false;
        if (selected === index) show(index);
      };
      image.src = path;
      button.addEventListener("click", () => show(index));
      thumbnails.appendChild(button);
    });

    zoom.addEventListener("click", () => {
      if (available[selected]) {
        window.open(PRODUCT.images[selected], "_blank", "noopener,noreferrer");
      }
    });
    show(0);
  }

  function init() {
    text("detail-name", PRODUCT.name);
    text("crumb-product", PRODUCT.name);
    text("detail-brand", PRODUCT.brand);
    text("detail-price", formatPrice(PRODUCT.price));
    text("detail-size", PRODUCT.size + "ml");
    text("detail-description-text", PRODUCT.description);
    document.title = PRODUCT.name + " | TOPAZ Perfumes";

    const specList = $("detail-specs");
    specs.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "detail-spec-row";
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value || "Đang cập nhật";
      row.append(dt, dd);
      specList.appendChild(row);
    });

    createGallery();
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
      setQuantity($("detail-quantity").value);
      if (window.Topaz && typeof window.Topaz.addToCart === "function") {
        window.Topaz.addToCart(
          PRODUCT.name + " - " + PRODUCT.size + "ml",
          Number($("detail-quantity").value)
        );
      } else {
        alert("Giỏ hàng demo chưa được khởi tạo.");
      }
    });
    $("detail-buy-now").addEventListener("click", () => {
      if (window.Topaz && typeof window.Topaz.toast === "function") {
        window.Topaz.toast(
          "Chức năng Mua ngay sẽ kết nối với trang đặt hàng ở job tiếp theo.",
          "info"
        );
      } else {
        alert("Chức năng Mua ngay đang được phát triển.");
      }
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
