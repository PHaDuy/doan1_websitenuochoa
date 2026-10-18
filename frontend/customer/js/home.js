"use strict";

/* TOPAZ PERFUMES - JAVASCRIPT TRANG CHU */
document.addEventListener("DOMContentLoaded", function () {
    // 1. CHUYEN SAN PHAM TRONG CAROUSEL
    const track = document.getElementById("carousel-track");
    const carouselButtons = document.querySelectorAll(".carousel-btn");

    if (track) {
        carouselButtons.forEach(function (button) {
            button.addEventListener("click", function () {
                const direction = Number(button.dataset.dir) || 1;
                track.scrollBy({
                    left: direction * track.clientWidth * 0.8,
                    behavior: "smooth"
                });
            });
        });
    }

    // 2. XEM THEM / THU GON PHAN GIOI THIEU
    const introButton = document.getElementById("intro-toggle");
    const introContent = document.getElementById("intro-more");

    if (introButton && introContent) {
        introButton.addEventListener("click", function () {
            const shouldExpand = introContent.hidden;
            introContent.hidden = !shouldExpand;
            introButton.setAttribute("aria-expanded", String(shouldExpand));

            const label = introButton.querySelector(".intro-toggle-text");
            if (label) {
                label.textContent = shouldExpand ? "Thu gọn" : "Xem thêm";
            }
        });
    }
});
