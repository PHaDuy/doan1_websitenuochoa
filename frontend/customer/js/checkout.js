"use strict";
// TOPAZ PERFUMES - THANH TOAN COD

document.addEventListener("DOMContentLoaded", () => {

    // 1. LAY CAC THANH PHAN HTML
    const form = document.getElementById("checkout-form");
    const area = document.getElementById("checkout-main");
    const success = document.getElementById("checkout-success");
    const message = document.getElementById("checkout-message");
    const submit = document.getElementById("checkout-submit");
    const summary = document.getElementById("checkout-products");

    // Dinh dang tien Viet Nam.
    const formatVnd = value =>
        Number(value).toLocaleString("vi-VN") + " ₫";

    // Ma xac nhan yeu cau dat hang.
    let nonce = "";

    // Du lieu gio hang tu PostgreSQL.
    let cart = null;
    // XAC DINH CHE DO MUA NGAY HAY THANH TOAN GIO HANG
    const checkoutParams = new URLSearchParams(window.location.search);

    const buyNowId = checkoutParams.get("buy_now");
    const buyNowQuantity = checkoutParams.get("quantity") || "1";

    const isBuyNow = buyNowId !== null;

    // API rieng cho che do mua ngay.
    // Van su dung chung endpoint PHP checkout.
    const checkoutUrl = isBuyNow
        ? "/api/checkout?" + new URLSearchParams({
            buy_now: buyNowId,
            quantity: buyNowQuantity
        }).toString()
        : "/api/checkout";

    // Phi giao hang lay tu Backend.
    let shippingFee = 0;

    // 1. DU LIEU DIA GIOI HANH CHINH
    const nameInput = document.getElementById("receiver-name");
    const phoneInput = document.getElementById("receiver-phone");
    const emailInput = document.getElementById("receiver-email");
    const streetInput = document.getElementById("receiver-street");

    const provinceInput = document.getElementById("receiver-province");
    const wardInput = document.getElementById("receiver-ward");

    const provinceOptions = document.getElementById("province-options");
    const wardOptions = document.getElementById("ward-options");

    let addressData = {
        provinces: [],
        wards: []
    };

    // Chuan hoa de tim kiem khong phan biet chu hoa, chu thuong.
    function normalizeChoice(value) {
        return String(value)
            .normalize("NFC")
            .trim()
            .replace(/\s+/g, " ")
            .toLocaleLowerCase("vi-VN");
    }

    // Them danh sach goi y vao datalist.
    function fillOptions(element, items) {
        const fragment = document.createDocumentFragment();

        for (const item of items) {
            const option = document.createElement("option");
            option.value = item.name;
            fragment.appendChild(option);
        }

        element.replaceChildren(fragment);
    }

    // Tim tinh/thanh dang duoc chon.
    function selectedProvince() {
        const value = normalizeChoice(provinceInput.value);

        return addressData.provinces.find(
            item => normalizeChoice(item.name) === value
        ) || null;
    }

    // Tim xa/phuong va kiem tra co thuoc tinh hay khong.
    function selectedWard() {
        const province = selectedProvince();

        if (!province) {
            return null;
        }

        const value = normalizeChoice(wardInput.value);

        return addressData.wards.find(item =>
            item.pid === province.id &&
            normalizeChoice(item.name) === value
        ) || null;
    }

    // Cap nhat danh sach xa/phuong khi thay doi tinh.
    function updateWards() {
        const province = selectedProvince();

        // Doi tinh thi phai chon lai xa/phuong.
        wardInput.value = "";

        if (!province) {
            wardInput.disabled = true;
            wardOptions.replaceChildren();
            return;
        }

        const wards = addressData.wards.filter(
            item => item.pid === province.id
        );

        fillOptions(wardOptions, wards);
        wardInput.disabled = false;
    }

    // Tai du lieu JSON noi bo cua TOPAZ.
    async function loadAddressData() {
        const response = await fetch("data/vn-addresses.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Không tải được danh sách tỉnh/thành.");
        }

        const data = await response.json();

        if (
            !Array.isArray(data.provinces) ||
            !Array.isArray(data.wards) ||
            data.provinces.length !== 34 ||
            data.wards.length !== 3321
        ) {
            throw new Error("Dữ liệu địa giới hành chính không hợp lệ.");
        }

        addressData = data;

        fillOptions(provinceOptions, addressData.provinces);
        wardInput.disabled = true;

        provinceInput.addEventListener("input", updateWards);
    }

    // 2. CHAN KY TU KHONG HOP LE

    // Loc ky tu khi nguoi dung go hoac dan van ban.
    // Khong can thiep khi bo go tieng Viet dang ghep dau.
    function restrictInput(element, forbiddenCharacters) {
        element.addEventListener("input", event => {
            if (event.isComposing) {
                return;
            }

            element.value = element.value.replace(
                forbiddenCharacters,
                ""
            );

            element.setCustomValidity("");
        });
    }

    // Ho ten: chi duoc nhap chu va khoang trang.
    restrictInput(nameInput, /[^\p{L}\p{M}\s]/gu);

    // Dien thoai: chi duoc nhap so.
    restrictInput(phoneInput, /[^0-9]/g);

    // Dia chi chi tiet: chi duoc nhap chu, so, khoang trang.
    restrictInput(streetInput, /[^\p{L}\p{M}\p{N}\s]/gu);

    // 3. VALIDATE THONG TIN NHAN HANG

    function validateDelivery() {
        // Gom cac khoang trang du thua.
        const name = nameInput.value.trim().replace(/\s+/g, " ");
        const phone = phoneInput.value.trim();
        const email = emailInput.value.trim();
        const street = streetInput.value.trim().replace(/\s+/g, " ");

        const province = selectedProvince();
        const ward = selectedWard();

        // Ho ten phai la chu, tu 2 den 50 ky tu.
        const namePattern =
            /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u;

        if (
            name.length < 2 ||
            name.length > 50 ||
            !namePattern.test(name)
        ) {
            notify("Họ tên chỉ được chứa chữ và dấu cách (2–50 ký tự).");
            nameInput.focus();
            return null;
        }

        // Dien thoai bat dau bang 0, tu 10 den 12 chu so.
        if (!/^0[0-9]{9,11}$/.test(phone)) {
            notify("Số điện thoại phải bắt đầu bằng 0 và có 10–12 chữ số.");
            phoneInput.focus();
            return null;
        }

        if (!province) {
            notify("Vui lòng chọn tỉnh/thành phố có trong danh sách.");
            provinceInput.focus();
            return null;
        }

        if (!ward) {
            notify("Vui lòng chọn phường/xã thuộc tỉnh đã chọn.");
            wardInput.focus();
            return null;
        }

        // Dia chi phai co it nhat mot chu cai.
        const streetPattern =
            /^[\p{L}\p{M}\p{N}]+(?: [\p{L}\p{M}\p{N}]+)*$/u;

        if (
            street.length < 5 ||
            street.length > 200 ||
            !streetPattern.test(street) ||
            !/\p{L}/u.test(street)
        ) {
            notify(
                "Địa chỉ chi tiết phải có 5–200 ký tự, chỉ gồm chữ, số và dấu cách."
            );
            streetInput.focus();
            return null;
        }

        return {
            name,
            phone,
            email,
            street,
            province_code: province.id,
            ward_code: ward.id
        };
    }


    // 2. TAO HTML AN TOAN
    function make(tag, text = "", className = "") {
        const el = document.createElement(tag);

        el.textContent = text;

        if (className) {
            el.className = className;
        }

        return el;
    }

    // 3. THONG BAO LOI
    function notify(text) {
        message.textContent = text;
        message.hidden = !text;
    }

    // 4. HAM GOI API CHUNG
    async function api(url, options = {}) {

        const res = await fetch(url, {
            credentials: "same-origin",
            cache: "no-store",
            ...options
        });

        // Phien dang nhap khong con hop le.
        if (res.status === 401) {
            location.assign("dang_nhap.html");

            throw new Error("Vui lòng đăng nhập lại.");
        }

        const data = await res.json().catch(() => null);

        if (!res.ok || data?.success !== true) {
            throw new Error(
                data?.message || "Không thể kết nối máy chủ."
            );
        }

        return data.data;
    }

    // 5. LAY THONG TIN THANH TOAN TU POSTGRESQL
    async function loadCheckout() {

        submit.disabled = true;
        notify("");

        try {
            const data = await api(checkoutUrl);

            nonce = data.checkout_nonce;
            cart = data.cart;
            // Nap tinh/thanh va xa/phuong truoc khi cho dat hang.
            await loadAddressData();
            // Lay phi giao hang tu API thanh toan.
            // Gio hang rong thi khong tinh phi.
            shippingFee = Array.isArray(cart.items) && cart.items.length > 0
                ? Number(data.shipping_fee)
                : 0;
            // Hien thi phi giao hang.
            document.getElementById("checkout-shipping").textContent =
                formatVnd(shippingFee);

            const profile = data.profile || {};

            // Tu dong dien thong tin nguoi dung.
            document.getElementById("receiver-name").value =
                profile.ho_ten || "";

            document.getElementById("receiver-phone").value =
                profile.so_dien_thoai || "";

            // Email lay tu tai khoan, neu da co.
            document.getElementById("receiver-email").value =
                profile.email || "";

            // Xoa danh sach cu.
            summary.replaceChildren();

            // Hien thi tung san pham.
            for (const item of cart.items || []) {

                const line = make(
                    "div",
                    "",
                    "checkout-product"
                );

                const details = make(
                    "div",
                    "",
                    "checkout-product-text"
                );

                // Ten nuoc hoa.
                details.append(
                    make("strong", item.name),

                    // Thuong hieu, dung tich, so luong.
                    make(
                        "small",
                        `${item.brand} · ${item.size}ml · SL: ${item.quantity}`
                    )
                );

                // Thanh tien cua san pham.
                line.append(
                    details,
                    make("strong", formatVnd(item.line_total))
                );

                summary.appendChild(line);
            }

            // Tong so luong san pham.
            document.getElementById("checkout-quantity")
                .textContent = String(cart.count || 0);

            // Tong tien lay tu Backend.
            document.getElementById("checkout-subtotal")
                .textContent = formatVnd(cart.subtotal || 0);

            // Tinh tong tien thanh toan COD.
            const grandTotal = Number(cart.subtotal || 0) + shippingFee;

            // Hien thi tong tien da bao gom phi giao hang.
            document.getElementById("checkout-total").textContent =
                formatVnd(grandTotal);

            // Kiem tra gio rong va ton kho.
            const unavailable = (cart.items || [])
                .some(item => !item.available);

            if (!(cart.items || []).length) {

                notify(
                    "Giỏ hàng đang trống. Hãy thêm sản phẩm trước khi đặt hàng."
                );

            } else if (unavailable) {

                notify(
                    "Có sản phẩm vượt tồn kho hoặc ngừng bán. Hãy quay về giỏ hàng để chỉnh sửa."
                );

            } else {
                submit.disabled = false;
            }

        } catch (error) {
            notify(error.message);
        }
    }

    // 6. NHAN NUT XAC NHAN DAT HANG
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (
            submit.disabled ||
            !cart ||
            !nonce ||
            !form.reportValidity()
        ) {
            return;
        }
        // Kiem tra du lieu nguoi nhan.
        const delivery = validateDelivery();
        if (!delivery) {
            return;
        }

        // Chan bam lien tuc.
        submit.disabled = true;
        notify("");

        try {

            // 7. LAY CSRF TOKEN
            const tokenResponse = await fetch("/csrf-token", {
                credentials: "same-origin",
                cache: "no-store"
            });

            if (!tokenResponse.ok) {
                throw new Error("Không lấy được CSRF token.");
            }

            const csrf = await tokenResponse.json();

            if (typeof csrf.csrf_token !== "string") {
                throw new Error("CSRF token không hợp lệ.");
            }

            // 8. GUI THONG TIN DAT HANG
            const result = await api("/api/checkout", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrf.csrf_token
                },

                body: JSON.stringify({
                name: delivery.name,
                phone: delivery.phone,
                email: delivery.email,
                // Luu theo ma hanh chinh.
                province_code: delivery.province_code,
                ward_code: delivery.ward_code,
                // Dia chi chi tiet, PHP se tu ghep dia chi day du.
                street: delivery.street,
                note: document.getElementById("receiver-note").value.trim(),
                    payment_method: "COD",
 
                    // Tong tien khach dang nhin thay.
                    // Backend se truy van va tinh lai de doi chieu.
                    expected_total: Number(cart.subtotal || 0) + shippingFee,

                    checkout_nonce: nonce
                })
            });

            // 9. DAT HANG THANH CONG

            // An form thanh toan.
            area.hidden = true;

            // Hien thong bao thanh cong.
            success.hidden = false;

            document.getElementById("success-code")
                .textContent = result.order_code;

            document.getElementById("success-total")
                .textContent = formatVnd(result.total);

            // Lam moi so luong tren Header.
            if (window.Topaz?.updateCartCount) {
                window.Topaz.updateCartCount();
            }

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        } catch (error) {

            // Loi dat hang: khong hien thanh cong.
            notify(error.message);

            // Cho phep thu lai khi da xu ly loi.
            submit.disabled = false;
        }
    });

    // 10. KHOI TAO TRANG THANH TOAN
    loadCheckout();
});
