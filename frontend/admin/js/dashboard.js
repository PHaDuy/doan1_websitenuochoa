"use strict";

// TOPAZ ADMIN - DASHBOARD THONG KE
// Tat ca so lieu lay tu /admin/dashboard/stats.
document.addEventListener("DOMContentLoaded", () => {
    const root = document.getElementById("dashboard");
    if (!root) return;

    const $ = id => document.getElementById(id);
    const periodSelect = $("tz-period");
    const refreshButton = $("tz-refresh");
    const notice = $("tz-notice");
    const viNumber = new Intl.NumberFormat("vi-VN");

    const charts = {
        revenue: null,
        status: null,
        products: null
    };

    let requestVersion = 0;
    let hasLoaded = false;

    const statuses = [
        { code: "DANG_XU_LY", label: "Đang xử lý", color: "#B79A67" },
        { code: "DANG_CHUAN_BI", label: "Đang chuẩn bị", color: "#E1BC78" },
        { code: "DANG_GIAO", label: "Đang giao", color: "#7395BB" },
        { code: "DA_HOAN_THANH", label: "Đã hoàn thành", color: "#4C9476" },
        { code: "DA_HUY", label: "Đã hủy", color: "#C96560" },
        { code: "HOAN_HANG", label: "Hoàn hàng", color: "#9288A8" }
    ];

    // ==========================================
    // 1. DINH DANG DU LIEU
    // ==========================================

    function toNumber(value) {
        const parsed = Number(value);

        return Number.isFinite(parsed) ? parsed : 0;
    }

    function formatNumber(value) {
        return viNumber.format(Math.round(toNumber(value)));
    }

    function formatMoney(value) {
        return formatNumber(value) + " đ";
    }

    function formatCompact(value) {
        const amount = toNumber(value);

        if (Math.abs(amount) >= 1e9) {
            return (amount / 1e9).toLocaleString(
                "vi-VN",
                { maximumFractionDigits: 1 }
            ) + " tỷ";
        }

        if (Math.abs(amount) >= 1e6) {
            return (amount / 1e6).toLocaleString(
                "vi-VN",
                { maximumFractionDigits: 1 }
            ) + " triệu";
        }

        if (Math.abs(amount) >= 1e3) {
            return (amount / 1e3).toLocaleString(
                "vi-VN",
                { maximumFractionDigits: 0 }
            ) + " nghìn";
        }

        return formatNumber(amount);
    }

    function formatDate(value) {
        const match = String(value ?? "").match(
            /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/
        );

        if (!match) return "—";

        return `${match[3]}/${match[2]}/${match[1]} ` +
            `${match[4]}:${match[5]}`;
    }

    function bucketLabel(value, period) {
        const match = String(value ?? "").match(
            /^(\d{4})-(\d{2})-(\d{2})/
        );

        if (!match) return String(value ?? "");

        return period === "year"
            ? `${match[2]}/${match[1]}`
            : `${match[3]}/${match[2]}`;
    }

    function setNotice(message, error = false) {
        notice.textContent = message;
        notice.dataset.error = String(error);
        notice.hidden = !message;
    }

    // ==========================================
    // 2. HIEU UNG DEM SO KPI
    // ==========================================

    const counters = new Map();

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    function animateKpi(id, value, money = false) {
        const element = $(id);

        if (!element) return;

        if (counters.has(id)) {
            cancelAnimationFrame(counters.get(id));
        }

        const target = Math.max(0, toNumber(value));

        const draw = amount => {
            element.textContent = money
                ? formatMoney(amount)
                : formatNumber(amount);
        };

        if (reduceMotion) {
            draw(target);
            return;
        }

        const started = performance.now();

        function frame(now) {
            const progress = Math.min(
                (now - started) / 800,
                1
            );

            const eased = 1 - Math.pow(1 - progress, 3);

            draw(target * eased);

            if (progress < 1) {
                counters.set(
                    id,
                    requestAnimationFrame(frame)
                );
            } else {
                draw(target);
                counters.delete(id);
            }
        }

        counters.set(
            id,
            requestAnimationFrame(frame)
        );
    }

    function renderKpis(kpi) {
        animateKpi("tz-products", kpi.total_products);
        animateKpi("tz-orders", kpi.total_orders);
        animateKpi("tz-customers", kpi.total_customers);
        animateKpi("tz-revenue", kpi.product_revenue, true);

        $("tz-products-note").textContent =
            formatNumber(kpi.active_products) +
            " sản phẩm đang kinh doanh";

        $("tz-out-stock").textContent =
            formatNumber(kpi.out_of_stock);

        $("tz-low-stock").textContent =
            formatNumber(kpi.low_stock);
    }

    // ==========================================
    // 3. CAC HAM VE BIEU DO
    // ==========================================

    function replaceChart(name, canvasId, type, chartData, options) {
        if (charts[name]) {
            charts[name].destroy();
            charts[name] = null;
        }

        charts[name] = new Chart($(canvasId), {
            type,
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,

                animation: {
                    duration: reduceMotion ? 0 : 1100,
                    easing: "easeOutQuart"
                },

                plugins: {
                    legend: { display: false }
                },

                ...options
            }
        });
    }

    function toggleChart(canvasId, emptyId, visible) {
        $(canvasId).closest(".tz-canvas-wrap").hidden = !visible;
        $(emptyId).hidden = visible;
    }


    // BO SUNG CAC MOC KHONG PHAT SINH DOANH THU
    function completeRevenueTrend(trend, period) {
        const now = new Date();

        const dateKey = date => {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, "0");
            const day = String(date.getDate()).padStart(2, "0");

            return `${year}-${month}-${day}`;
        };

        // Du lieu doanh thu thuc te tu PostgreSQL.
        const actualRevenue = new Map(
            trend.map(row => [
                String(row.bucket).slice(0, 10),
                toNumber(row.revenue)
            ])
        );

        const dates = [];

        if (period === "month") {
            // Thang: moi diem tuong ung mot ngay.
            for (let day = 1; day <= now.getDate(); day++) {
                dates.push(
                    new Date(now.getFullYear(), now.getMonth(), day)
                );
            }

        } else if (period === "quarter") {
            // Quy: moi diem tuong ung mot tuan, bat dau thu Hai.
            const startMonth = Math.floor(now.getMonth() / 3) * 3;
            const cursor = new Date(now.getFullYear(), startMonth, 1);

            cursor.setDate(
                cursor.getDate() - ((cursor.getDay() + 6) % 7)
            );

            while (cursor <= now) {
                dates.push(new Date(cursor));
                cursor.setDate(cursor.getDate() + 7);
            }

        } else if (period === "year") {
            // Nam: moi diem tuong ung mot thang.
            for (let month = 0; month <= now.getMonth(); month++) {
                dates.push(new Date(now.getFullYear(), month, 1));
            }
        }

        return dates.map(date => ({
            bucket: dateKey(date),
            revenue: actualRevenue.get(dateKey(date)) ?? 0
        }));
    }

    // 3.1. BIEU DO DUONG DOANH THU
    function renderRevenue(trend, period) {
        const rows = completeRevenueTrend(trend, period);

        const values = rows.map(
            row => toNumber(row.revenue)
        );

        const labels = rows.map(
            row => bucketLabel(row.bucket, period)
        );

        const total = values.reduce(
            (sum, value) => sum + value,
            0
        );

        $("tz-period-revenue").textContent = formatMoney(total);

        const hasData = values.some(value => value > 0);

        toggleChart(
            "tz-revenue-chart",
            "tz-revenue-empty",
            hasData
        );

        if (!hasData) {
            charts.revenue?.destroy();
            charts.revenue = null;
            return;
        }

        const context = $("tz-revenue-chart").getContext("2d");

        const gradient = context.createLinearGradient(
            0, 0, 0, 310
        );

        gradient.addColorStop(
            0,
            "rgba(183, 154, 103, 0.30)"
        );

        gradient.addColorStop(
            1,
            "rgba(183, 154, 103, 0)"
        );

        replaceChart(
            "revenue",
            "tz-revenue-chart",
            "line",
            {
                labels,

                datasets: [{
                    label: "Doanh thu",
                    data: values,
                    borderColor: "#B79A67",
                    backgroundColor: gradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.38,
                    pointRadius: values.length > 16 ? 0 : 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: "#B79A67"
                }]
            },
            {
                interaction: {
                    intersect: false,
                    mode: "index"
                },

                plugins: {
                    legend: { display: false },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                formatMoney(context.parsed.y)
                        }
                    }
                },

                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { maxTicksLimit: 9 }
                    },

                    y: {
                        beginAtZero: true,
                        border: { display: false },
                        grid: { color: "#EEEAE3" },

                        ticks: {
                            callback: value =>
                                formatCompact(value)
                        }
                    }
                }
            }
        );
    }

    // 3.2. BIEU DO TRON TRANG THAI DON HANG

    function renderStatuses(statusMap) {
        const values = statuses.map(
            item => toNumber(statusMap[item.code])
        );

        const hasData = values.some(value => value > 0);

        toggleChart(
            "tz-status-chart",
            "tz-status-empty",
            hasData
        );

        const legend = $("tz-status-legend");
        legend.replaceChildren();

        statuses.forEach((item, index) => {
            const row = document.createElement("div");
            row.className = "tz-legend-item";

            const dot = document.createElement("span");
            dot.className = "tz-legend-dot";
            dot.style.backgroundColor = item.color;

            const name = document.createElement("span");
            name.textContent = item.label;

            const count = document.createElement("strong");
            count.textContent = formatNumber(values[index]);

            row.append(dot, name, count);
            legend.append(row);
        });

        if (!hasData) {
            charts.status?.destroy();
            charts.status = null;
            return;
        }

        replaceChart(
            "status",
            "tz-status-chart",
            "doughnut",
            {
                labels: statuses.map(item => item.label),

                datasets: [{
                    data: values,
                    backgroundColor: statuses.map(
                        item => item.color
                    ),
                    borderColor: "#FFFFFF",
                    borderWidth: 3,
                    hoverOffset: 8
                }]
            },
            {
                cutout: "72%",

                plugins: {
                    legend: { display: false },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                `${context.label}: ` +
                                `${formatNumber(context.parsed)} đơn`
                        }
                    }
                }
            }
        );
    }

    // 3.3. BIEU DO COT TOP 5 SAN PHAM

    function renderProducts(products) {
        const rows = products.slice(0, 5);

        const hasData = rows.some(
            item => toNumber(item.sold_quantity) > 0
        );

        toggleChart(
            "tz-products-chart",
            "tz-products-empty",
            hasData
        );

        if (!hasData) {
            charts.products?.destroy();
            charts.products = null;
            return;
        }

        replaceChart(
            "products",
            "tz-products-chart",
            "bar",
            {
                labels: rows.map(
                    item => item.ten_san_pham
                ),

                datasets: [{
                    label: "Số chai đã bán",

                    data: rows.map(
                        item => toNumber(item.sold_quantity)
                    ),

                    backgroundColor: "#B79A67",
                    borderRadius: 7,
                    maxBarThickness: 27
                }]
            },
            {
                indexAxis: "y",

                plugins: {
                    legend: { display: false },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                `${formatNumber(context.parsed.x)} chai`
                        }
                    }
                },

                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: { precision: 0 },
                        grid: { color: "#EEEAE3" }
                    },

                    y: {
                        grid: { display: false },

                        ticks: {
                            callback: (_value, index) => {
                                const name = String(
                                    rows[index]?.ten_san_pham ?? ""
                                );

                                return name.length > 21
                                    ? name.slice(0, 21) + "…"
                                    : name;
                            }
                        }
                    }
                }
            }
        );
    }

    // ==========================================
    // 4. CANH BAO TON KHO
    // ==========================================

    function renderStock(items) {
        const list = $("tz-stock-list");
        list.replaceChildren();

        if (items.length === 0) {
            const empty = document.createElement("p");
            empty.className = "tz-empty";
            empty.textContent =
                "Không có sản phẩm hết hoặc sắp hết hàng.";

            list.append(empty);
            return;
        }

        items.forEach(item => {
            const row = document.createElement("div");
            row.className = "tz-stock-item";

            const name = document.createElement("span");
            name.className = "tz-stock-name";
            name.textContent =
                `${item.ten_san_pham} (${item.dung_tich_ml}ml)`;

            const quantity = document.createElement("span");
            quantity.className = "tz-stock-quantity";

            const amount = toNumber(item.so_luong);

            quantity.textContent = amount === 0
                ? "Hết hàng"
                : `Còn ${formatNumber(amount)}`;

            quantity.classList.toggle(
                "is-empty",
                amount === 0
            );

            row.append(name, quantity);
            list.append(row);
        });
    }

    // ==========================================
    // 5. BANG DON HANG GAN NHAT
    // ==========================================

    function renderOrders(orders) {
        const tbody = $("tz-recent-body");
        tbody.replaceChildren();

        if (orders.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.className = "empty-table";
            cell.textContent = "Chưa có đơn hàng.";

            row.append(cell);
            tbody.append(row);
            return;
        }

        orders.slice(0, 10).forEach(order => {
            const row = document.createElement("tr");

            const values = [
                order.ma_don_hang,
                order.khach_hang,
                formatDate(order.ngay_dat),
                formatMoney(order.tong_tien)
            ];

            values.forEach(value => {
                const cell = document.createElement("td");

                cell.textContent = String(value ?? "—");
                row.append(cell);
            });

            const cell = document.createElement("td");
            const tag = document.createElement("span");

            tag.className = "tz-tag";

            const matched = statuses.find(
                item => item.code === order.trang_thai
            );

            tag.textContent =
                matched?.label ??
                String(order.trang_thai ?? "—");

            if (order.trang_thai === "DA_HOAN_THANH") {
                tag.classList.add("is-success");
            }

            if (
                ["DA_HUY", "HOAN_HANG"].includes(
                    order.trang_thai
                )
            ) {
                tag.classList.add("is-danger");
            }

            cell.append(tag);
            row.append(cell);
            tbody.append(row);
        });
    }

    // ==========================================
    // 6. GOI PHP API - LAY DU LIEU POSTGRESQL
    // ==========================================

    async function loadDashboard() {
        const thisRequest = ++requestVersion;
        const period = periodSelect.value;

        refreshButton.disabled = true;
        setNotice("");

        try {
            // Kiem tra thu vien Chart.js.
            if (typeof Chart === "undefined") {
                throw new Error(
                    "Không tải được Chart.js. " +
                    "Kiểm tra Internet hoặc đường dẫn CDN."
                );
            }

            // Goi API thong ke tren PHP Backend.
            const response = await fetch(
                "/admin/dashboard/stats?period=" +
                encodeURIComponent(period),
                {
                    credentials: "same-origin",
                    cache: "no-store",
                    headers: {
                        Accept: "application/json"
                    }
                }
            );

            if (!response.ok) {
                throw new Error(
                    `API Dashboard trả mã HTTP ${response.status}.`
                );
            }

            const data = await response.json();

            if (data.success !== true) {
                throw new Error(
                    data.message || "API không thể tải số liệu."
                );
            }

            // Kiem tra cau truc du lieu.
            if (
                !data.kpi ||
                !data.statuses ||
                !Array.isArray(data.revenue_trend) ||
                !Array.isArray(data.top_products) ||
                !Array.isArray(data.low_stock_products) ||
                !Array.isArray(data.recent_orders)
            ) {
                throw new Error(
                    "Cấu trúc JSON API Dashboard " +
                    "không đúng dự kiến."
                );
            }

            // Bo qua phan hoi cu neu user da doi bo loc.
            if (thisRequest !== requestVersion) return;

            // Cap nhat tat ca thanh phan giao dien.
            renderKpis(data.kpi);
            renderRevenue(data.revenue_trend, period);
            renderStatuses(data.statuses);
            renderProducts(data.top_products);
            renderStock(data.low_stock_products);
            renderOrders(data.recent_orders);

            hasLoaded = true;

        } catch (error) {
            if (thisRequest !== requestVersion) return;

            console.error("TOPAZ Dashboard:", error);

            setNotice(
                "Không tải được Dashboard: " + error.message,
                true
            );

        } finally {
            if (thisRequest === requestVersion) {
                refreshButton.disabled = false;
            }
        }
    }

    // ==========================================
    // 7. SU KIEN GIAO DIEN
    // ==========================================

    // An Lam moi -> lay du lieu moi tu PostgreSQL.
    refreshButton.addEventListener(
        "click",
        loadDashboard
    );

    // Doi thang/quy/nam -> tai lai bieu do.
    periodSelect.addEventListener(
        "change",
        loadDashboard
    );

    // Theo doi khi nguoi dung vao tab Dashboard.
    const visibilityObserver = new MutationObserver(() => {
        if (!root.hidden) {
            if (!hasLoaded) {
                loadDashboard();
            } else {
                requestAnimationFrame(() => {
                    Object.values(charts).forEach(
                        chart => chart?.resize()
                    );
                });
            }
        }
    });

    visibilityObserver.observe(root, {
        attributes: true,
        attributeFilter: ["hidden"]
    });

    // Lan dau mo trang.
    if (!root.hidden) {
        loadDashboard();
    }
});
