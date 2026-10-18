"use strict";
/* TOPAZ PERFUMES - DANG NHAP / DANG KY */
document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("auth-form");
    if (!form) return;
    const mode = form.dataset.mode;
    if (mode !== "login" && mode !== "register") return;
    const messageBox = document.getElementById("auth-message");
    const submitButton = form.querySelector(".auth-submit");
    const API_BASE = ""; // Cung origin voi PHP server.
    const encoder = new TextEncoder();

    // 1. HAM KIEM TRA DU LIEU
    function byteLength(text) { return encoder.encode(text).length; }
    function normalizePhone(text) {
        const value = text.trim();
        return value.startsWith("+84") ? "0" + value.slice(3) : value;
    }
    function validPhone(text) { return /^0[35789][0-9]{8}$/.test(text); }
    function validEmail(text) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text); }

    // 2. HIEN THI THONG BAO
    function showMessage(text, type = "error") {
        if (!messageBox) return;
        messageBox.textContent = text;
        messageBox.className = "auth-message" + (text ? " is-" + type : "");
    }
    function setFieldError(name, text) {
        const input = form.elements.namedItem(name);
        const error = form.querySelector(`[data-error="${name}"]`);
        if (error) error.textContent = text;
        if (input instanceof HTMLElement) {
            input.closest(".form-group")?.classList.toggle("is-invalid", Boolean(text));
            if (text) input.setAttribute("aria-invalid", "true");
            else input.removeAttribute("aria-invalid");
        }
    }
    function clearErrors() {
        form.querySelectorAll("[data-error]").forEach(function (element) {
            element.textContent = "";
        });
        form.querySelectorAll(".form-group.is-invalid").forEach(function (group) {
            group.classList.remove("is-invalid");
        });
        form.querySelectorAll("[aria-invalid]").forEach(function (input) {
            input.removeAttribute("aria-invalid");
        });
    }

    // 3. KIEM TRA FORM TRUOC KHI GUI
    function validateForm() {
        clearErrors();
        showMessage("");
        const values = Object.fromEntries(new FormData(form).entries());
        let valid = true;
        function invalid(field, message) {
            setFieldError(field, message);
            valid = false;
        }

        if (mode === "login") {
            values.tai_khoan = String(values.tai_khoan ?? "").trim().toLowerCase();
            values.mat_khau = String(values.mat_khau ?? "");
            const account = values.tai_khoan;
            if (!account) invalid("tai_khoan", "Vui lòng nhập email hoặc số điện thoại.");
            else if (byteLength(account) > 100) invalid("tai_khoan", "Thông tin tài khoản quá dài.");
            else if (account.includes("@")) {
                if (!validEmail(account)) invalid("tai_khoan", "Định dạng email không hợp lệ.");
            } else if (!validPhone(normalizePhone(account))) {
                invalid("tai_khoan", "Số điện thoại không hợp lệ.");
            }
            if (!values.mat_khau) invalid("mat_khau", "Vui lòng nhập mật khẩu.");
            else if (byteLength(values.mat_khau) > 72) invalid("mat_khau", "Mật khẩu không được vượt quá 72 byte.");
        } else {
            values.ho_ten = String(values.ho_ten ?? "").trim();
            values.so_dien_thoai = normalizePhone(String(values.so_dien_thoai ?? ""));
            values.email = String(values.email ?? "").trim().toLowerCase();
            values.mat_khau = String(values.mat_khau ?? "");
            const confirm = String(values.xac_nhan_mat_khau ?? "");

            if (!values.ho_ten || Array.from(values.ho_ten).length > 50) {
                invalid("ho_ten", "Họ tên phải có từ 1 đến 50 ký tự.");
            }
            if (!validPhone(values.so_dien_thoai)) {
                invalid("so_dien_thoai", "Nhập số Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.");
            }
            if (values.email && (byteLength(values.email) > 100 || !validEmail(values.email))) {
                invalid("email", "Email không hợp lệ.");
            }
            const passwordBytes = byteLength(values.mat_khau);
            if (passwordBytes < 8 || passwordBytes > 72) {
                invalid("mat_khau", "Mật khẩu phải có từ 8 đến 72 byte.");
            }
            if (!confirm) invalid("xac_nhan_mat_khau", "Vui lòng xác nhận mật khẩu.");
            else if (confirm !== values.mat_khau) {
                invalid("xac_nhan_mat_khau", "Hai mật khẩu không khớp.");
            }
            delete values.xac_nhan_mat_khau;
        }
        return valid ? values : null;
    }

    // 4. LAY CSRF TOKEN TU PHP
    async function getCsrfToken() {
        const response = await fetch(API_BASE + "/csrf-token", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error("Không lấy được CSRF Token từ PHP.");
        const data = await response.json();
        if (typeof data.csrf_token !== "string" || !data.csrf_token) {
            throw new Error("Phản hồi CSRF Token không hợp lệ.");
        }
        return data.csrf_token;
    }

    // 5. GUI YEU CAU DANG NHAP / DANG KY
    async function sendForm(values) {
        const token = await getCsrfToken();
        const body = new URLSearchParams(values);
        body.set("_csrf", token);
        const endpoint = mode === "login" ? "/login" : "/register";
        const response = await fetch(API_BASE + endpoint, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
            },
            body: body.toString()
        });
        const type = response.headers.get("content-type") || "";
        if (!type.includes("application/json")) {
            throw new Error("Máy chủ không trả JSON. Kiểm tra PHP/CSRF.");
        }
        const data = await response.json();
        if (!response.ok || data.success !== true) {
            throw new Error(typeof data.message === "string" ? data.message : "Yêu cầu thất bại.");
        }
        return data;
    }

    // 6. NUT HIEN / AN MAT KHAU
    document.querySelectorAll(".toggle-password").forEach(function (button) {
        button.addEventListener("click", function () {
            const input = document.getElementById(button.getAttribute("aria-controls"));
            if (!input) return;
            const revealing = input.type === "password";
            input.type = revealing ? "text" : "password";
            button.textContent = revealing ? "Ẩn" : "Hiện";
            button.setAttribute("aria-label", revealing ? "Ẩn mật khẩu" : "Hiện mật khẩu");
            button.setAttribute("aria-pressed", String(revealing));
        });
    });

    // 7. XOA LOI KHI NGUOI DUNG SUA DU LIEU
    form.addEventListener("input", function (event) {
        if (event.target.name) setFieldError(event.target.name, "");
        showMessage("");
    });

    // 8. THONG BAO SAU KHI DANG KY THANH CONG
    if (mode === "login" && new URLSearchParams(location.search).get("registered") === "1") {
        showMessage("Đăng ký thành công! Hãy đăng nhập bằng tài khoản vừa tạo.", "success");
    }

    // 9. XU LY NUT GUI FORM
    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const values = validateForm();
        if (!values) return;
        submitButton.disabled = true;
        const oldText = submitButton.textContent;
        submitButton.textContent = "Đang xử lý...";
        showMessage("Đang kết nối máy chủ...", "info");
        try {
            const result = await sendForm(values);
            showMessage(result.message || "Thành công!", "success");
            if (mode === "register") {
                window.location.assign("dang_nhap.html?registered=1");
            if (mode === "login" &&
                new URLSearchParams(location.search).get("logged_out") === "1") {
                showMessage("Bạn đã đăng xuất thành công.", "success");
            }
            } else if (result.vai_tro === "ADMIN") {
                window.location.assign("/admin");
            } else {
                window.location.assign("/frontend/customer/index.html");
            }
        } catch (error) {
            showMessage(error instanceof Error ? error.message : "Không thể kết nối máy chủ.", "error");
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = oldText;
        }
    });
});
