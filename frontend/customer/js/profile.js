"use strict";
/* TOPAZ PERFUMES - XEM VA CAP NHAT HO SO */
document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("profile-form");
    const loading = document.getElementById("profile-loading");
    const message = document.getElementById("profile-message");
    const saveButton = document.getElementById("profile-save");
    const fullName = document.getElementById("profile-fullname");
    const phone = document.getElementById("profile-phone-input");
    const email = document.getElementById("profile-email");
    const passwordForm = document.getElementById("password-form");
    const passwordSave = document.getElementById("password-save");
    const oldPassword = document.getElementById("old-password");
    const newPassword = document.getElementById("new-password");
    const confirmPassword = document.getElementById("confirm-password");
    const sectionTitle = document.getElementById("profile-section-title");
    const sectionDescription = document.getElementById("profile-section-description");
    const menuButtons = document.querySelectorAll("[data-profile-view]");
    let profileLoaded = false;

    if (!form) return;

    // 1. HIEN THI THONG BAO
    function showMessage(text, type = "error") {
        message.textContent = text;
        message.className = "profile-message is-" + type;
        message.hidden = false;
    }

    function showView(view) {
        if (!profileLoaded) return;
        const isPassword = view === "password";
        form.hidden = isPassword;
        passwordForm.hidden = !isPassword;
        sectionTitle.textContent = isPassword ? "Đổi mật khẩu" : "Thông tin cá nhân";
        sectionDescription.textContent = isPassword
            ? "Đổi mật khẩu để bảo vệ tài khoản TOPAZ của bạn."
            : "Thông tin được đồng bộ trực tiếp với tài khoản của bạn.";
        message.hidden = true;
        if (!isPassword) passwordForm.reset();

        menuButtons.forEach(function (button) {
            const active = button.dataset.profileView === view;
            button.classList.toggle("is-current", active);
            if (active) button.setAttribute("aria-current", "page");
            else button.removeAttribute("aria-current");
        });
    }
    menuButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            showView(button.dataset.profileView);
        });
    });

    // 2. GOI API PHP
    async function requestJSON(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            cache: "no-store",
            ...options
        });
        if (response.status === 401) {
            window.location.replace("dang_nhap.html");
            throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        }
        const type = response.headers.get("content-type") || "";
        if (!type.includes("application/json")) {
            throw new Error("Máy chủ không trả về dữ liệu JSON hợp lệ.");
        }
        const data = await response.json();
        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Yêu cầu chưa thực hiện thành công.");
        }
        return data;
    }

    // 3. HIEN THI THONG TIN NGUOI DUNG
    function renderProfile(profile) {
        fullName.value = profile.ho_ten || "";
        phone.value = profile.so_dien_thoai || "";
        email.value = profile.email || "";

        document.getElementById("profile-name").textContent =
            profile.ho_ten || "Tài khoản TOPAZ";
        document.getElementById("profile-phone").textContent =
            profile.so_dien_thoai || "";
        const sidebarEmail = document.getElementById("profile-sidebar-email");
        const emailText = typeof profile.email === "string" ? profile.email.trim() : "";
        sidebarEmail.textContent = emailText;
        sidebarEmail.hidden = emailText === "";
        document.getElementById("profile-avatar").textContent =
            Array.from((profile.ho_ten || "T").trim())[0]?.toUpperCase() || "T";

        // Dong bo ten tren menu Tai khoan
        const greeting = document.querySelector(".account-greeting");
        if (greeting) greeting.textContent = "Xin chào, " + profile.ho_ten;
    }

    // 4. LAY DU LIEU TU GET /profile
    async function loadProfile() {
        try {
            const result = await requestJSON("/profile");
            if (!result.data) throw new Error("Hồ sơ chưa có dữ liệu.");
            renderProfile(result.data);
            loading.hidden = true;
            profileLoaded = true;
            showView("info");
        } catch (error) {
            loading.textContent =
                error.message || "Không thể tải hồ sơ. Hãy thử tải lại trang.";
        }
    }

    // 5. CAP NHAT THONG TIN CA NHAN
    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        message.hidden = true;

        const nameValue = fullName.value.trim();
        const phoneValue = phone.value.trim();
        const emailValue = email.value.trim();
        const normalizedPhone = phoneValue.startsWith("+84")
            ? "0" + phoneValue.slice(3)
            : phoneValue;

        // Kiem tra ho ten
        if (
            !/^[\p{L}\p{M}]+(?: +[\p{L}\p{M}]+)*$/u.test(nameValue) ||
            Array.from(nameValue).length < 2 ||
            Array.from(nameValue).length > 50
        ) {
            showMessage("Họ tên phải từ 2 đến 50 ký tự, chỉ gồm chữ và khoảng trắng.");
            return;
        }

        // Kiem tra so dien thoai
        if (!/^0[35789][0-9]{8}$/.test(normalizedPhone)) {
            showMessage("Số điện thoại Việt Nam không hợp lệ.");
            return;
        }

        // Kiem tra email
        if (emailValue && !email.checkValidity()) {
            showMessage("Email không đúng định dạng.");
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = "Đang lưu...";

        try {
            // Lay CSRF Token
            const token = await requestJSON("/csrf-token");
            if (!token.csrf_token) {
                throw new Error("Không lấy được CSRF Token.");
            }

            // Gui du lieu cap nhat den PHP
            const result = await requestJSON("/profile/update", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
                    "Accept": "application/json"
                },
                body: new URLSearchParams({
                    _csrf: token.csrf_token,
                    ho_ten: nameValue,
                    so_dien_thoai: normalizedPhone,
                    email: emailValue
                }).toString()
            });

            if (!result.data) {
                throw new Error("Máy chủ chưa trả về hồ sơ mới.");
            }

            // Hien thi du lieu moi sau khi luu thanh cong
            renderProfile(result.data);
            showMessage("Cập nhật thông tin cá nhân thành công!", "success");
            window.Topaz?.toast?.("Đã lưu thông tin cá nhân", "success");

        } catch (error) {
            showMessage(error.message || "Không thể cập nhật thông tin.");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Lưu thay đổi";
        }
    });


    // 6. DOI MAT KHAU
    passwordForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        message.hidden = true;
        const oldValue = oldPassword.value;
        const newValue = newPassword.value;
        const confirmValue = confirmPassword.value;

        if (!oldValue || !newValue || !confirmValue) {
            showMessage("Vui lòng nhập đầy đủ ba trường mật khẩu.");
            return;
        }

        const byteLength = new TextEncoder().encode(newValue).length;
        if (byteLength < 8 || byteLength > 72) {
            showMessage("Mật khẩu mới phải có từ 8 đến 72 ký tự.");
            return;
        }
        if (newValue === oldValue) {
            showMessage("Mật khẩu mới phải khác mật khẩu cũ.");
            return;
        }
        if (newValue !== confirmValue) {
            showMessage("Xác nhận mật khẩu mới không khớp.");
            return;
        }

        passwordSave.disabled = true;
        passwordSave.textContent = "Đang đổi...";

        try {
            const token = await requestJSON("/csrf-token");
            if (!token.csrf_token) {
                throw new Error("Không lấy được CSRF Token.");
            }

            const result = await requestJSON("/profile/change-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
                    "Accept": "application/json"
                },
                body: new URLSearchParams({
                    _csrf: token.csrf_token,
                    mat_khau_cu: oldValue,
                    mat_khau_moi: newValue,
                    xac_nhan_mat_khau_moi: confirmValue
                }).toString()
            });

            passwordForm.reset();
            showMessage(result.message || "Đổi mật khẩu thành công!", "success");
        } catch (error) {
            showMessage(error.message || "Không thể đổi mật khẩu.");
        } finally {
            passwordSave.disabled = false;
            passwordSave.textContent = "Đổi mật khẩu";
        }
    });

    // HIEN / AN MAT KHAU
    document.querySelectorAll(".profile-password-toggle").forEach(function (button) {
        button.addEventListener("click", function () {
            const input = document.getElementById(button.dataset.target);
            if (!input) return;

            const isVisible = input.type === "text";
            input.type = isVisible ? "password" : "text";
            button.textContent = isVisible ? "Hiện" : "Ẩn";
            button.setAttribute("aria-pressed", String(!isVisible));
        });
    });

    // DAT LAI TRANG THAI AN KHI RESET FORM
    passwordForm.addEventListener("reset", function () {
        document.querySelectorAll(".profile-password-toggle").forEach(function (button) {
            const input = document.getElementById(button.dataset.target);
            if (input) input.type = "password";
            button.textContent = "Hiện";
            button.setAttribute("aria-pressed", "false");
        });
    });

    // 6. KHOI TAO TRANG HO SO
    loadProfile();
});
