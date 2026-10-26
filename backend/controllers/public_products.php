<?php
declare(strict_types=1);
//Cung cấp dữ liệu sản phẩm cho frontend khách hàng
function handlePublicProducts(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    try {
        $sql = <<<'SQL'
            SELECT
                s.id,
                s.ten_san_pham,
                s.gioi_tinh,
                s.gia_ban,
                s.nong_do,
                s.xuat_xu,
                t.ten_thuong_hieu,

                (
                    SELECT h.duong_dan_anh
                    FROM public.hinh_anh_san_pham h
                    WHERE h.san_pham_id = s.id
                    ORDER BY
                        h.anh_chinh DESC,
                        h.thu_tu_hien_thi,
                        h.id
                    LIMIT 1
                ) AS image,

                COALESCE((
                    SELECT json_agg(m.ten_mua)
                    FROM public.san_pham_mua sm
                    JOIN public.mua m
                        ON m.id = sm.mua_id
                    WHERE sm.san_pham_id = s.id
                ), '[]'::json)::text AS seasons_json,

                COALESCE((
                    SELECT json_agg(n.ten_note_huong)
                    FROM public.san_pham_note_huong n
                    WHERE n.san_pham_id = s.id
                ), '[]'::json)::text AS notes_json

            FROM public.san_pham s

            JOIN public.thuong_hieu t
                ON t.id = s.thuong_hieu_id

            WHERE s.dang_kinh_doanh = TRUE

            ORDER BY s.id DESC
        SQL;

        $rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

        $products = [];

        foreach ($rows as $row) {
            $gender = match ($row['gioi_tinh']) {
                'Nam' => 'nam',
                'Nữ' => 'nu',
                'Unisex' => 'unisex',
                default => 'unisex'
            };

            $products[] = [
                'id' => (int)$row['id'],
                'name' => $row['ten_san_pham'],
                'brand' => $row['ten_thuong_hieu'],
                'gender' => $gender,
                'price' => (float)$row['gia_ban'],

                'seasons' => json_decode(
                    $row['seasons_json'],
                    true
                ) ?: [],

                'notes' => json_decode(
                    $row['notes_json'],
                    true
                ) ?: [],

                'concentration' => $row['nong_do'] ?? '',
                'origin' => $row['xuat_xu'] ?? '',
                'image' => $row['image'] ?? '',
                'color' => '#b79a67'
            ];
        }

        echo json_encode([
            'success' => true,
            'data' => $products
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

    } catch (Throwable $e) {
        error_log((string)$e);

        http_response_code(500);

        echo json_encode([
            'success' => false,
            'message' => 'Không thể tải danh sách sản phẩm'
        ], JSON_UNESCAPED_UNICODE);
    }
}

function handlePublicProductDetail(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    $id = filter_var(
        $_GET['id'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if ($id === false || $id === null) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'message' => 'ID sản phẩm không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    try {
        // 1. Lấy thông tin cơ bản và thương hiệu.
        $stmt = $pdo->prepare("
            SELECT
                sp.id,
                sp.ten_san_pham,
                sp.gia_ban,
                sp.so_luong,
                sp.dung_tich_ml,
                sp.nong_do,
                sp.gioi_tinh,
                sp.xuat_xu,
                sp.phong_cach,
                sp.thoi_diem_su_dung,
                sp.mo_ta,
                th.ten_thuong_hieu
            FROM public.san_pham sp
            JOIN public.thuong_hieu th
                ON th.id = sp.thuong_hieu_id
            WHERE sp.id = :id
              AND sp.dang_kinh_doanh = TRUE
            LIMIT 1
        ");

        $stmt->execute(['id' => $id]);
        $product = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$product) {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => 'Sản phẩm không tồn tại hoặc đã ẩn'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 2. Nhóm hương.
        $stmt = $pdo->prepare("
            SELECT nh.ten_nhom_huong
            FROM public.san_pham_nhom_huong spnh
            JOIN public.nhom_huong nh
                ON nh.id = spnh.nhom_huong_id
            WHERE spnh.san_pham_id = ?
            ORDER BY nh.ten_nhom_huong
        ");

        $stmt->execute([$id]);
        $groups = $stmt->fetchAll(PDO::FETCH_COLUMN);

        // 3. Mùa phù hợp.
        $stmt = $pdo->prepare("
            SELECT m.ten_mua
            FROM public.san_pham_mua spm
            JOIN public.mua m
                ON m.id = spm.mua_id
            WHERE spm.san_pham_id = ?
            ORDER BY m.id
        ");

        $stmt->execute([$id]);
        $seasons = $stmt->fetchAll(PDO::FETCH_COLUMN);

        // 4. Note hương.
        $stmt = $pdo->prepare("
            SELECT ten_note_huong
            FROM public.san_pham_note_huong
            WHERE san_pham_id = ?
            ORDER BY ten_note_huong
        ");

        $stmt->execute([$id]);
        $notes = $stmt->fetchAll(PDO::FETCH_COLUMN);

        // 5. Tất cả ảnh của sản phẩm.
        $stmt = $pdo->prepare("
            SELECT duong_dan_anh
            FROM public.hinh_anh_san_pham
            WHERE san_pham_id = ?
            ORDER BY
                anh_chinh DESC,
                thu_tu_hien_thi ASC,
                id ASC
        ");

        $stmt->execute([$id]);
        $images = $stmt->fetchAll(PDO::FETCH_COLUMN);

        // 6. Trả dữ liệu cho trang khách hàng.
        $data = [
            'id' => (int)$product['id'],
            'name' => $product['ten_san_pham'],
            'brand' => $product['ten_thuong_hieu'],
            'price' => (float)$product['gia_ban'],
            'stock' => (int)$product['so_luong'],
            'size' => (int)$product['dung_tich_ml'],
            'concentration' => $product['nong_do'],
            'gender' => $product['gioi_tinh'],
            'origin' => $product['xuat_xu'],
            'style' => $product['phong_cach'],
            'suitable' => $product['thoi_diem_su_dung'],
            'description' => $product['mo_ta'],
            'groups' => $groups,
            'seasons' => $seasons,
            'notes' => $notes,
            'images' => $images
        ];

        echo json_encode([
            'success' => true,
            'data' => $data
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

    } catch (Throwable $e) {
        error_log((string)$e);

        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Không thể lấy chi tiết sản phẩm'
        ], JSON_UNESCAPED_UNICODE);
    }
}

function topazHomeCard(array $row): array
{
    return [
        'id' => (int)$row['id'],
        'name' => (string)$row['ten_san_pham'],
        'brand' => (string)$row['ten_thuong_hieu'],
        'gender' => (string)$row['gioi_tinh'],
        'price' => (float)$row['gia_ban'],
        'size' => (int)$row['dung_tich_ml'],
        'stock' => (int)$row['so_luong'],
        'description' => (string)($row['mo_ta'] ?? ''),
        'image' => (string)($row['image'] ?? ''),
        'sold' => (int)($row['units_sold'] ?? 0)
    ];
}

function handleHomeProducts(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    try {
        // 1. Lấy 10 sản phẩm được thêm gần đây nhất.
        $latestSql = <<<'SQL'
            SELECT sp.id, sp.ten_san_pham, sp.gioi_tinh,
                   sp.gia_ban, sp.dung_tich_ml, sp.so_luong, sp.mo_ta,
                   th.ten_thuong_hieu,
                   (
                       SELECT ha.duong_dan_anh
                       FROM public.hinh_anh_san_pham ha
                       WHERE ha.san_pham_id = sp.id
                       ORDER BY ha.anh_chinh DESC,
                                ha.thu_tu_hien_thi ASC, ha.id ASC
                       LIMIT 1
                   ) AS image
            FROM public.san_pham sp
            JOIN public.thuong_hieu th
                ON th.id = sp.thuong_hieu_id
            WHERE sp.dang_kinh_doanh = TRUE
              AND sp.so_luong > 0
            ORDER BY sp.ngay_tao DESC, sp.id DESC
            LIMIT 10
        SQL;

        // 2. Lấy 6 sản phẩm có số chai bán thành công cao nhất.
        $bestSql = <<<'SQL'
            SELECT sp.id, sp.ten_san_pham, sp.gioi_tinh,
                   sp.gia_ban, sp.dung_tich_ml, sp.so_luong, sp.mo_ta,
                   th.ten_thuong_hieu, sold.units_sold,
                   (
                       SELECT ha.duong_dan_anh
                       FROM public.hinh_anh_san_pham ha
                       WHERE ha.san_pham_id = sp.id
                       ORDER BY ha.anh_chinh DESC,
                                ha.thu_tu_hien_thi ASC, ha.id ASC
                       LIMIT 1
                   ) AS image
            FROM (
                SELECT ct.san_pham_id,
                       SUM(ct.so_luong) AS units_sold
                FROM public.chi_tiet_don_hang ct
                JOIN public.don_hang dh
                    ON dh.id = ct.don_hang_id
                WHERE dh.trang_thai = 'DA_HOAN_THANH'
                GROUP BY ct.san_pham_id
            ) sold
            JOIN public.san_pham sp
                ON sp.id = sold.san_pham_id
            JOIN public.thuong_hieu th
                ON th.id = sp.thuong_hieu_id
            WHERE sp.dang_kinh_doanh = TRUE
              AND sp.so_luong > 0
            ORDER BY sold.units_sold DESC,
                     sp.ngay_tao DESC, sp.id DESC
            LIMIT 6
        SQL;

        $newRows = $pdo->query($latestSql)
            ->fetchAll(PDO::FETCH_ASSOC);
        $bestRows = $pdo->query($bestSql)
            ->fetchAll(PDO::FETCH_ASSOC);
        $newArrivals = array_map('topazHomeCard', $newRows);
        $bestSellers = array_map('topazHomeCard', $bestRows);
        $hasSales = count($bestSellers) > 0;
        echo json_encode([
            'success' => true,
            'data' => [
                'best_sellers' => $bestSellers,
                'new_arrivals' => $newArrivals,
                'featured' => $hasSales
                    ? $bestSellers
                    : array_slice($newArrivals, 0, 6),
                'featured_mode' => $hasSales
                    ? 'best_seller'
                    : 'newest'
            ]
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    } catch (Throwable $e) {
        error_log((string)$e);
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Không thể tải sản phẩm trang chủ'
        ], JSON_UNESCAPED_UNICODE);
    }
}
