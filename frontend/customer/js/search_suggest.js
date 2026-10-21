"use strict";

/* TOPAZ PERFUMES - GOI Y TIM KIEM
 * Go chu vao o tim kiem tren header thi xo xuong danh sach nuoc hoa phu hop.
 * Dung du lieu window.TOPAZ_PRODUCTS (js/products_data.js). */
(function () {
    const MAX_ITEMS = 6;      // so goi y toi da
    const DELAY_MS = 120;     // doi go xong moi tim

    // Doi 1 ky tu thanh chu thuong khong dau
    function foldChar(ch) {
        if (ch === "đ" || ch === "Đ") { return "d"; }
        return ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()[0] || ch;
    }
    function fold(text) {
        return Array.from(String(text)).map(foldChar).join("");
    }

    // Chong XSS khi chen chuoi vao HTML
    function esc(text) {
        return String(text).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    // To dam phan khop: "Ce" trong "Cedar" -> <mark>Ce</mark>dar
    function highlight(text, foldedKeyword) {
        const index = fold(text).indexOf(foldedKeyword);
        if (index < 0) { return esc(text); }
        const end = index + foldedKeyword.length;
        return esc(text.slice(0, index)) + "<mark>" + esc(text.slice(index, end)) + "</mark>" + esc(text.slice(end));
    }

    function formatPrice(value) {
        return Number(value).toLocaleString("vi-VN") + " ₫";
    }
        function findMatches(keyword) {
        const products = Array.isArray(window.TOPAZ_PRODUCTS) ? window.TOPAZ_PRODUCTS : [];
        const scored = [];
        products.forEach(function (p) {
            const name = fold(p.ten_san_pham);
            const brand = fold(p.thuong_hieu);
            let score = -1;
            if (name.startsWith(keyword)) { score = 0; }          // ten bat dau bang tu khoa: len dau
            else if (name.includes(keyword)) { score = 1; }       // ten chua tu khoa
            else if (brand.includes(keyword)) { score = 2; }      // thuong hieu chua tu khoa
            if (score >= 0) { scored.push({ product: p, score: score }); }
        });
        scored.sort(function (a, b) { return a.score - b.score; });
        return scored.map(function (s) { return s.product; });
    }
        document.addEventListener("DOMContentLoaded", function () {
        const form = document.getElementById("search-form");
        const input = document.getElementById("search-input");
        if (!form || !input) { return; }

        const box = document.createElement("div");
        box.className = "suggest-box";
        box.id = "suggest-box";
        box.hidden = true;
        form.appendChild(box);

        input.setAttribute("role", "combobox");
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-controls", "suggest-box");
        input.setAttribute("aria-expanded", "false");
                let items = [];        // cac dong co the chon
        let active = -1;       // dong dang duoc to sang bang phim
        let timer = null;

        function close() {
            box.hidden = true;
            active = -1;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
        }

        function setActive(index) {
            items.forEach(function (node, i) { node.classList.toggle("is-active", i === index); });
            active = index;
            if (index >= 0) {
                input.setAttribute("aria-activedescendant", items[index].id);
                items[index].scrollIntoView({ block: "nearest" });
            } else {
                input.removeAttribute("aria-activedescendant");
            }
        }

        // Chon 1 goi y: dien ten vao o roi gui form (common.js lo phan tim kiem)
        function choose(text) {
            input.value = text;
            close();
            form.requestSubmit();
        }
                function render() {
            const raw = input.value.trim();
            if (!raw) { close(); return; }

            const keyword = fold(raw);
            const matches = findMatches(keyword);
            const shown = matches.slice(0, MAX_ITEMS);

            let html = "";
            if (shown.length === 0) {
                html = '<p class="suggest-empty">Không có gợi ý cho "' + esc(raw) + '"</p>';
            } else {
                html = '<ul class="suggest-list" role="listbox">' + shown.map(function (p, i) {
                    const thumb = p.anh
                        ? '<img src="' + esc(p.anh) + '" alt="">'
                        : '<span class="suggest-bottle" style="--c:' + esc(p.mau || "#b79a67") + '"></span>';
                    return '<li class="suggest-item" role="option" id="suggest-' + i + '" data-text="' + esc(p.ten_san_pham) + '">' +
                        '<span class="suggest-thumb">' + thumb + '</span>' +
                        '<span class="suggest-text">' +
                            '<span class="suggest-name">' + highlight(p.ten_san_pham, keyword) + '</span>' +
                            '<span class="suggest-sub">' + highlight(p.thuong_hieu, keyword) + ' · ' + esc(p.nong_do) + ' · ' + p.dung_tich_ml + 'ml</span>' +
                        '</span>' +
                        '<span class="suggest-price">' + formatPrice(p.gia_ban) + '</span>' +
                    '</li>';
                }).join("") + '</ul>' +
                '<button class="suggest-all" id="suggest-all" type="button" data-text="' + esc(raw) + '">' +
                    'Xem tất cả kết quả cho "' + esc(raw) + '" (' + matches.length + ')</button>';
            }
            box.innerHTML = html;
            items = Array.from(box.querySelectorAll(".suggest-item, .suggest-all"));
            active = -1;
            box.hidden = false;
            input.setAttribute("aria-expanded", "true");
        }
                // Go chu -> doi mot chut roi hien goi y
        input.addEventListener("input", function () {
            clearTimeout(timer);
            timer = setTimeout(render, DELAY_MS);
        });

        // Quay lai o khi dang co chu thi hien lai goi y
        input.addEventListener("focus", function () {
            if (input.value.trim()) { render(); }
        });

        // Phim mui ten, Enter, Esc
        input.addEventListener("keydown", function (event) {
            if (box.hidden || items.length === 0) { return; }
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((active + 1) % items.length);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive(active <= 0 ? items.length - 1 : active - 1);
            } else if (event.key === "Enter" && active >= 0) {
                event.preventDefault();                 // chan gui form mac dinh, dung muc dang chon
                choose(items[active].dataset.text);
            } else if (event.key === "Escape") {
                close();
            }
        });

        // Bam chuot vao 1 goi y
        box.addEventListener("click", function (event) {
            const node = event.target.closest("[data-text]");
            if (node) { choose(node.dataset.text); }
        });

        // Bam ra ngoai thi dong
        document.addEventListener("click", function (event) {
            if (!form.contains(event.target)) { close(); }
        });

        // Nhan nut Tim kiem thi dong goi y
        form.addEventListener("submit", close);
    });
})();