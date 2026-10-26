"use strict";
/* TOPAZ PERFUMES - TRANG THAI TAI KHOAN */
document.addEventListener("DOMContentLoaded", async function () {
    const actions = document.querySelector(".header-actions");
    const loginLink = actions?.querySelector('a.header-action[href="dang_nhap.html"]');
    if (!actions || !loginLink) return;

    // 1. KIEM TRA SESSION TREN PHP
    let user;
    try {
        const response = await fetch("/auth-status", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error("Khong kiem tra duoc Session");
        const data = await response.json();
        if (!data.authenticated || !data.user) return;
        user = data.user;
    } catch (error) {
        console.warn("TOPAZ: Chua kiem tra duoc trang thai dang nhap.");
        return;
    }

    // 2. CHUYEN LINK TAI KHOAN THANH NUT MO MENU
    const button = document.createElement("button");
    button.type = "button";
    button.id = loginLink.id || "account-button";
    button.className = loginLink.className;
    button.setAttribute("aria-label", "Mở menu tài khoản");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "account-dropdown");
    button.append(...Array.from(loginLink.childNodes));
    loginLink.replaceWith(button);

    // 3. TAO MENU TAI KHOAN
    const menu = document.createElement("div");
    menu.id = "account-dropdown";
    menu.className = "account-dropdown";
    menu.hidden = true;

    const greeting = document.createElement("strong");
    greeting.className = "account-greeting";
    greeting.textContent = "Xin chào, " + user.ho_ten;

    const role = document.createElement("p");
    role.className = "account-role";
    role.textContent = user.vai_tro === "ADMIN" ? "Quản trị viên" : "Khách hàng";

    // Nút chuyển đến trang hồ sơ
    const profileLink = document.createElement("a");
    profileLink.href = "ho_so.html";
    profileLink.className = "account-profile-link";
    profileLink.textContent = "Hồ sơ của tôi";

    // Nut chuyen den trang lich su va theo doi don hang.
    const ordersLink = document.createElement("a");
    ordersLink.href = "don_hang.html";
    ordersLink.className = "account-profile-link account-menu-center";
    ordersLink.textContent = "Đơn hàng";

    // Nút đăng xuất giữ nguyên chức năng cũ
    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "account-logout";
    logoutButton.textContent = "Đăng xuất";
    
    // Hien thi thong tin chung cho moi tai khoan.
    menu.append(greeting, role, profileLink);

    // Chi khach hang moi duoc hien nut Don hang.
    if (user.vai_tro === "CUSTOMER") {
        menu.append(ordersLink);
    }

    // Nut Dang xuat hien thi cho ca CUSTOMER va ADMIN.
    menu.append(logoutButton);

    actions.appendChild(menu);
    const profileItem = Array.from(menu.querySelectorAll("a, button"))
        .find(item => item.textContent.trim() === "Hồ sơ của tôi");
    if (profileItem) {
        profileItem.classList.add("account-menu-center");
    }
    if (user.vai_tro === "ADMIN") {
        const adminLink = document.createElement("a");
        adminLink.href = "/admin";
        adminLink.textContent = "Trang quản trị viên";
        adminLink.className = profileItem?.className || "";
        adminLink.classList.add("account-admin-link", "account-menu-center");
        if (profileItem) {
            profileItem.insertAdjacentElement("afterend", adminLink);
        } else {
            menu.insertBefore(adminLink, logoutButton);
        }
    }


    // 4. DONG / MO MENU
    function setOpen(open) {
        menu.hidden = !open;
        button.setAttribute("aria-expanded", String(open));
    }
    button.addEventListener("click", function () {
        setOpen(menu.hidden);
    });
    document.addEventListener("click", function (event) {
        if (!menu.contains(event.target) && !button.contains(event.target)) {
            setOpen(false);
        }
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !menu.hidden) {
            setOpen(false);
            button.focus();
        }
    });

    // 5. DANG XUAT QUA PHP
    logoutButton.addEventListener("click", async function () {
        logoutButton.disabled = true;
        logoutButton.textContent = "Đang đăng xuất...";
        try {
            const tokenResponse = await fetch("/csrf-token", {
                credentials: "same-origin",
                cache: "no-store"
            });
            if (!tokenResponse.ok) throw new Error("Không lấy được CSRF Token.");
            const tokenData = await tokenResponse.json();
            if (!tokenData.csrf_token) throw new Error("CSRF Token không hợp lệ.");

            const response = await fetch("/logout", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
                    "Accept": "application/json"
                },
                body: new URLSearchParams({
                    _csrf: tokenData.csrf_token
                }).toString()
            });
            if (!response.ok) throw new Error("Máy chủ không thể đăng xuất.");
            const result = await response.json();
            if (result.success !== true) throw new Error("Đăng xuất thất bại.");

            window.location.assign("dang_nhap.html?logged_out=1");
        } catch (error) {
            if (window.Topaz?.toast) {
                window.Topaz.toast(error.message || "Đăng xuất thất bại.", "error");
            } else {
                alert(error.message || "Đăng xuất thất bại.");
            }
            logoutButton.disabled = false;
            logoutButton.textContent = "Đăng xuất";
        }
    });
});
