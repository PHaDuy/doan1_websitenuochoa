<?php
declare(strict_types=1);

// API thong ke rieng cho quan tri vien TOPAZ.
function handleAdminDashboard(PDO $pdo): void
{
    requireRole($pdo, 'ADMIN');

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store');

    // 1. KIEM TRA BO LOC THOI GIAN
    $period = $_GET['period'] ?? 'year';

    if (
        !is_string($period) ||
        !in_array($period, ['month', 'quarter', 'year'], true)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Khoang thoi gian khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 2. tính mốc thời gian theo giờ Việt Nam
    // Quy uoc: timestamp trong CSDL luu theo gio VN.
    $now = new DateTimeImmutable(
        'now',
        new DateTimeZone('Asia/Ho_Chi_Minh')
    );

    $year = (int) $now->format('Y');
    $month = (int) $now->format('n');

    $firstMonth = $now
        ->setDate($year, $month, 1)
        ->setTime(0, 0);

    $firstQuarterMonth = intdiv($month - 1, 3) * 3 + 1;

    $firstQuarter = $now
        ->setDate($year, $firstQuarterMonth, 1)
        ->setTime(0, 0);

    $firstYear = $now
        ->setDate($year, 1, 1)
        ->setTime(0, 0);

    // Gia tri bucket lay tu whitelist, khong lay truc tiep tu URL.
    $bucket = [
        'month' => 'day',
        'quarter' => 'week',
        'year' => 'month'
    ][$period];

    $start = match ($period) {
        'month' => $firstMonth,
        'quarter' => $firstQuarter,
        'year' => $firstYear
    };

    // 3. CAC CHI SO TONG QUAN
    // Doanh thu chi tinh TIEN SAN PHAM cua don hoan thanh.
    // Khong cong phi giao hang COD.
    $kpi = $pdo->query(<<<'SQL'
        SELECT
            (SELECT COUNT(*)
             FROM public.san_pham) AS total_products,

            (SELECT COUNT(*)
             FROM public.san_pham
             WHERE dang_kinh_doanh = TRUE) AS active_products,

            (SELECT COUNT(*)
             FROM public.don_hang) AS total_orders,

            (SELECT COUNT(*)
             FROM public.nguoi_dung
             WHERE vai_tro = 'CUSTOMER') AS total_customers,

            (SELECT COALESCE(SUM(ct.thanh_tien), 0)
             FROM public.chi_tiet_don_hang ct
             JOIN public.don_hang dh
                ON dh.id = ct.don_hang_id
             WHERE dh.trang_thai = 'DA_HOAN_THANH'
            ) AS product_revenue,

            (SELECT COUNT(*)
             FROM public.san_pham
             WHERE dang_kinh_doanh = TRUE
               AND so_luong = 0) AS out_of_stock,

            (SELECT COUNT(*)
             FROM public.san_pham
             WHERE dang_kinh_doanh = TRUE
               AND so_luong BETWEEN 1 AND 5) AS low_stock
    SQL)->fetch(PDO::FETCH_ASSOC);

    // 4. THONG KE DON HANG THEO TRANG THAI
    $statuses = [
        'DANG_XU_LY' => 0,
        'DANG_CHUAN_BI' => 0,
        'DANG_GIAO' => 0,
        'DA_HOAN_THANH' => 0,
        'DA_HUY' => 0,
        'HOAN_HANG' => 0
    ];

    $statusRows = $pdo->query(
        'SELECT trang_thai, COUNT(*) AS so_don
         FROM public.don_hang
         GROUP BY trang_thai'
    )->fetchAll(PDO::FETCH_ASSOC);

    foreach ($statusRows as $row) {
        if (array_key_exists($row['trang_thai'], $statuses)) {
            $statuses[$row['trang_thai']] = (int) $row['so_don'];
        }
    }

    // 5. DOANH THU THEO THOI GIAN
    // Lay thoi diem HOAN THANH tu lich su trang thai.
    // MIN tranh tinh trung neu co ban ghi lap.
    $sqlTrend = "
        WITH completed AS (
            SELECT
                don_hang_id,
                MIN(thoi_gian) AS completed_at
            FROM public.lich_su_trang_thai_don_hang
            WHERE trang_thai_moi = 'DA_HOAN_THANH'
            GROUP BY don_hang_id
        )
        SELECT
            TO_CHAR(
                DATE_TRUNC('$bucket', c.completed_at),
                'YYYY-MM-DD'
            ) AS bucket,

            SUM(ct.thanh_tien) AS revenue

        FROM completed c

        JOIN public.don_hang dh
            ON dh.id = c.don_hang_id

        JOIN public.chi_tiet_don_hang ct
            ON ct.don_hang_id = dh.id

        WHERE dh.trang_thai = 'DA_HOAN_THANH'
          AND c.completed_at >= :start_date
          AND c.completed_at < :end_date

        GROUP BY DATE_TRUNC('$bucket', c.completed_at)
        ORDER BY DATE_TRUNC('$bucket', c.completed_at)
    ";

    $trendStmt = $pdo->prepare($sqlTrend);

    $trendStmt->execute([
        'start_date' => $start->format('Y-m-d H:i:s'),
        'end_date' => $now
            ->modify('+1 second')
            ->format('Y-m-d H:i:s')
    ]);

    $revenueTrend = $trendStmt->fetchAll(PDO::FETCH_ASSOC);

    // 6. TOP 5 SAN PHAM BAN CHAY
    // Chi tinh san pham thuoc don da hoan thanh.
    $topProducts = $pdo->query(<<<'SQL'
        SELECT
            sp.id,
            sp.ten_san_pham,
            SUM(ct.so_luong) AS sold_quantity,
            SUM(ct.thanh_tien) AS product_revenue

        FROM public.chi_tiet_don_hang ct

        JOIN public.don_hang dh
            ON dh.id = ct.don_hang_id

        JOIN public.san_pham sp
            ON sp.id = ct.san_pham_id

        WHERE dh.trang_thai = 'DA_HOAN_THANH'

        GROUP BY sp.id, sp.ten_san_pham

        ORDER BY
            sold_quantity DESC,
            product_revenue DESC,
            sp.id DESC

        LIMIT 5
    SQL)->fetchAll(PDO::FETCH_ASSOC);

    // 7. SAN PHAM SAP HET VA HET HANG
    $lowStockProducts = $pdo->query(<<<'SQL'
        SELECT
            id,
            ten_san_pham,
            dung_tich_ml,
            so_luong

        FROM public.san_pham

        WHERE dang_kinh_doanh = TRUE
          AND so_luong <= 5

        ORDER BY so_luong ASC, id DESC

        LIMIT 8
    SQL)->fetchAll(PDO::FETCH_ASSOC);

    // 8. LAY 10 DON HANG GAN NHAT
    $recentOrders = $pdo->query(<<<'SQL'
        SELECT
            dh.id,
            dh.ma_don_hang,
            nd.ho_ten AS khach_hang,
            dh.ngay_dat,
            dh.tong_tien,
            dh.trang_thai

        FROM public.don_hang dh

        JOIN public.nguoi_dung nd
            ON nd.id = dh.nguoi_dung_id

        ORDER BY dh.ngay_dat DESC, dh.id DESC

        LIMIT 10
    SQL)->fetchAll(PDO::FETCH_ASSOC);

    // 9. TRA DU LIEU JSON CHO FRONTEND
    echo json_encode([
        'success' => true,
        'period' => $period,
        'period_start' => $start->format('Y-m-d'),
        'generated_at' => $now->format(DATE_ATOM),

        'kpi' => [
            'total_products' => (int) $kpi['total_products'],
            'active_products' => (int) $kpi['active_products'],
            'total_orders' => (int) $kpi['total_orders'],
            'total_customers' => (int) $kpi['total_customers'],
            'product_revenue' => $kpi['product_revenue'],
            'out_of_stock' => (int) $kpi['out_of_stock'],
            'low_stock' => (int) $kpi['low_stock']
        ],

        'statuses' => $statuses,
        'revenue_trend' => $revenueTrend,
        'top_products' => $topProducts,
        'low_stock_products' => $lowStockProducts,
        'recent_orders' => $recentOrders

    ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}
