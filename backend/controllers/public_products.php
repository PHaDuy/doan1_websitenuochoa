<?php
declare(strict_types=1);

//Cung cấp dữ liệu toàn bộ sản phẩm cho frontend khách hàng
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
                ), '[]'::json)::text AS seasons_json
                
            FROM public.san_pham s
            JOIN public.thuong_hieu t
                ON t.id = s.thuong_hieu_id
            WHERE s.dang_kinh_doanh = TRUE
              AND t.trang_thai = TRUE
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

//chi tiết 1 sản phẩm, gồm nhóm hương, mùa, ảnh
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
              AND th.trang_thai = TRUE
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

//topazHomeCard và handleHomeProducts: trang chủ có 10 sản phẩm mới và 6 sản phẩm bán chạy nhất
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
              AND th.trang_thai = TRUE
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
              AND th.trang_thai = TRUE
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

//trang san_pham.html
/**
 * API danh sach san pham co phan trang.
 * Moi trang toi da 16 san pham.
 * Loc va sap xep tai PostgreSQL.
 */
function handleCatalogProducts(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    try {
        // 1. THIET LAP PHAN TRANG
        $perPage = 16;
        $page = filter_var(
            $_GET['page'] ?? '1',
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        ) ?: 1;

        $page = min($page, 100000);

        // Chi hien thi san pham dang kinh doanh
        // va thuoc thuong hieu dang hoat dong.
        $where = [
            's.dang_kinh_doanh = TRUE',
            't.trang_thai = TRUE'
        ];
        $values = [];

        // 2. DOC CAC GIA TRI BO LOC
        $getValues = static function (string $name): array {
            $raw = $_GET[$name] ?? [];

            if (!is_array($raw)) {
                $raw = [$raw];
            }

            return array_slice(
                array_values(
                    array_unique(
                        array_filter(
                            array_map(
                                static fn($v) =>
                                    is_string($v) ? trim($v) : '',
                                $raw
                            ),
                            static fn($v) => $v !== ''
                        )
                    )
                ),
                0,
                30
            );
        };

        // Them dieu kien SQL IN voi tham so an toan.
        $addIn = static function (
            string $column,
            array $items
        ) use (&$where, &$values): void {
            if (!$items) {
                return;
            }

            $marks = implode(
                ',',
                array_fill(0, count($items), '?')
            );

            $where[] = "$column IN ($marks)";

            array_push($values, ...$items);
        };

        // 3. LOC GIOI TINH
        $genders = $getValues('gender');

        if (
            !$genders &&
            isset($_GET['cat']) &&
            is_string($_GET['cat'])
        ) {
            $genders = [$_GET['cat']];
        }

        $genderMap = [
            'nam' => 'Nam',
            'nu' => 'Nữ',
            'unisex' => 'Unisex'
        ];

        $genders = array_values(
            array_unique(
                array_filter(
                    array_map(
                        static fn($v) =>
                            $genderMap[$v] ?? null,
                        $genders
                    )
                )
            )
        );
        $addIn('s.gioi_tinh', $genders);

        // 4. THUONG HIEU, NONG DO, XUAT XU
        $addIn(
            't.ten_thuong_hieu',
            $getValues('brand')
        );

        $addIn(
            's.nong_do',
            $getValues('concentration')
        );

        $addIn(
            's.xuat_xu',
            $getValues('origin')
        );

        // 5. MUA PHU HOP
        $seasons = $getValues('seasons');

        if ($seasons) {
            $marks = implode(
                ',',
                array_fill(0, count($seasons), '?')
            );

            $where[] = "
                EXISTS (
                    SELECT 1
                    FROM public.san_pham_mua sm
                    JOIN public.mua m
                        ON m.id = sm.mua_id
                    WHERE sm.san_pham_id = s.id
                      AND m.ten_mua IN ($marks)
                )
            ";

            array_push($values, ...$seasons);
        }

        
        // 6. LOC SAN PHAM THEO NHOM HUONG
        $groups = $getValues('groups');

        if ($groups) {
            // Tao placeholder cho cau truy van an toan.
            $marks = implode(
                ',',
                array_fill(0, count($groups), '?')
            );

            // Loc theo quan he san_pham_nhom_huong.
            $where[] = "
                EXISTS (
                    SELECT 1
                    FROM public.san_pham_nhom_huong spnh
                    JOIN public.nhom_huong nh
                        ON nh.id = spnh.nhom_huong_id
                    WHERE spnh.san_pham_id = s.id
                    AND LOWER(BTRIM(nh.ten_nhom_huong))
                        IN ($marks)
                )
            ";

            // Chuan hoa gia tri va truyen vao prepared statement.
            foreach ($groups as $group) {
                $values[] = mb_strtolower(
                    trim($group),
                    'UTF-8'
                );
            }
        }


        // 7. LOC GIA BAN
        $ranges = [
            'under-2' => '(s.gia_ban < 2000000)',
            '2-4' =>
                '(s.gia_ban >= 2000000 AND s.gia_ban < 4000000)',
            '4-6' =>
                '(s.gia_ban >= 4000000 AND s.gia_ban < 6000000)',
            'over-6' => '(s.gia_ban >= 6000000)'
        ];

        $prices = array_intersect_key(
            $ranges,
            array_flip($getValues('price'))
        );

        if ($prices) {
            $where[] = '(' . implode(' OR ', $prices) . ')';
        }

        // 8. TIM KIEM THEO TU KHOA
        $q = trim((string)($_GET['q'] ?? ''));

        if ($q !== '') {
            $q = mb_substr($q, 0, 100, 'UTF-8');

            $where[] = "
                (
                    s.ten_san_pham ILIKE ?
                    OR t.ten_thuong_hieu ILIKE ?
                    OR EXISTS (
                        SELECT 1
                        FROM public.san_pham_nhom_huong spnh
                        JOIN public.nhom_huong nh
                            ON nh.id = spnh.nhom_huong_id
                        WHERE spnh.san_pham_id = s.id
                        AND nh.ten_nhom_huong ILIKE ?
                    )
                )
            ";

            array_push(
                $values,
                "%$q%",
                "%$q%",
                "%$q%"
            );
        }

        // 9. CAU TRUC TRUY VAN CHUNG
        $from = '
            FROM public.san_pham s
            JOIN public.thuong_hieu t
                ON t.id = s.thuong_hieu_id
            WHERE ' . implode(' AND ', $where);

        // 10. DEM TONG SO SAN PHAM PHU HOP
        $stmt = $pdo->prepare(
            'SELECT COUNT(*)' . $from
        );

        $stmt->execute($values);

        $total = (int)$stmt->fetchColumn();

        $pages = max(
            1,
            (int)ceil($total / $perPage)
        );

        $page = min($page, $pages);

        // 11. SAP XEP theo giá
        $order = match ($_GET['sort'] ?? 'default') {
            'price-asc' =>
                's.gia_ban ASC, s.id DESC',
            'price-desc' =>
                's.gia_ban DESC, s.id DESC',
            default =>
                's.id DESC'
        };

        // 12. LAY SAN PHAM CUA TRANG HIEN TAI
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
                ) AS image
        SQL;

        $sql .= $from .
            " ORDER BY $order LIMIT ? OFFSET ?";

        $stmt = $pdo->prepare($sql);

        foreach ($values as $i => $value) {
            $stmt->bindValue(
                $i + 1,
                $value,
                PDO::PARAM_STR
            );
        }

        $stmt->bindValue(
            count($values) + 1,
            $perPage,
            PDO::PARAM_INT
        );

        $stmt->bindValue(
            count($values) + 2,
            ($page - 1) * $perPage,
            PDO::PARAM_INT
        );

        $stmt->execute();

        // 13. CHUYEN DU LIEU SANG JSON
        $products = [];

        foreach (
            $stmt->fetchAll(PDO::FETCH_ASSOC) as $row
        ) {
            $products[] = [
                'id' => (int)$row['id'],
                'name' => $row['ten_san_pham'],
                'brand' => $row['ten_thuong_hieu'],

                'gender' => match ($row['gioi_tinh']) {
                    'Nam' => 'nam',
                    'Nữ' => 'nu',
                    default => 'unisex'
                },

                'price' => (float)$row['gia_ban'],
                'image' => $row['image'] ?? '',
                'color' => '#b79a67'
            ];
        }

        echo json_encode([
            'success' => true,
            'data' => [
                'products' => $products,
                'total' => $total,
                'page' => $page,
                'pages' => $pages,
                'per_page' => $perPage
            ]
        ], JSON_UNESCAPED_UNICODE |
           JSON_INVALID_UTF8_SUBSTITUTE);

    } catch (Throwable $e) {
        error_log((string)$e);

        http_response_code(500);

        echo json_encode([
            'success' => false,
            'message' => 'Không thể tải danh sách sản phẩm'
        ], JSON_UNESCAPED_UNICODE);
    }
}

//danh sách bộ lọc hiển thị bên trái
/**
 * Tra danh muc bo loc tren TOAN BO CSDL,
 * khong chi lay tu 16 san pham cua trang dau.
 */
function handleCatalogOptions(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    try {
        
        // 1. Lay danh muc goc.
        $options = topazProductCatalog();

        // 2. Lay thuong hieu dang hien thi tu PostgreSQL.
        $stmt = $pdo->query("
            SELECT ten_thuong_hieu
            FROM public.thuong_hieu
            WHERE trang_thai = TRUE
            ORDER BY LOWER(ten_thuong_hieu), id
        ");
        $options['brands'] = $stmt->fetchAll(
            PDO::FETCH_COLUMN
        );
   
        // LAY TAT CA NHOM HUONG TU SQL.
        // HIEN THI CA NHOM HUONG CHUA CO SAN PHAM.
        $options['groups'] = $pdo->query("
            SELECT ten_nhom_huong
            FROM public.nhom_huong
            ORDER BY ten_nhom_huong ASC
        ")->fetchAll(PDO::FETCH_COLUMN);

        // Nong do lay tu san pham dang ban.
        $options['concentrations'] = $pdo->query("
            SELECT DISTINCT nong_do
            FROM public.san_pham
            WHERE dang_kinh_doanh = TRUE
              AND nong_do IS NOT NULL
              AND BTRIM(nong_do) <> ''
            ORDER BY nong_do
        ")->fetchAll(PDO::FETCH_COLUMN);
        echo json_encode([
            'success' => true,
            'data' => $options
        ], JSON_UNESCAPED_UNICODE |
           JSON_INVALID_UTF8_SUBSTITUTE);

    } catch (Throwable $e) {
        error_log((string)$e);

        http_response_code(500);

        echo json_encode([
            'success' => false,
            'message' => 'Không thể tải bộ lọc'
        ], JSON_UNESCAPED_UNICODE);
    }
}


// Gợi ý tìm kiếm khi người dùng đang gõ: tối đa 7 sản phẩm.
function handleSearchSuggest(PDO $pdo): void
{
    // Endpoint này không cần Session, nhả khóa Session ngay
    // để các request khác của cùng người dùng không bị chờ.
    session_write_close();

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    $q = $_GET['q'] ?? '';

    if (!is_string($q)) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Từ khóa không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // Gom khoảng trắng thừa, giới hạn 100 ký tự.
    $q = preg_replace('/\s+/u', ' ', trim($q));

    if ($q !== null) {
        $q = mb_substr($q, 0, 100, 'UTF-8');
    }

    // Dưới 2 ký tự (hoặc chuỗi lỗi UTF-8): trả danh sách rỗng.
    if ($q === null || mb_strlen($q, 'UTF-8') < 2) {
        echo json_encode([
            'success' => true,
            'data' => []
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // Escape % và _ để người dùng gõ ký tự này không khớp mọi sản phẩm.
    $like = '%' . addcslashes($q, '\\%_') . '%';

    try {
        // Hai tham số khác tên vì PDO đang tắt emulate prepares.
        $stmt = $pdo->prepare(<<<'SQL'
            SELECT
                s.id,
                s.ten_san_pham,
                s.gia_ban,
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
                ) AS image
            FROM public.san_pham s
            JOIN public.thuong_hieu t
                ON t.id = s.thuong_hieu_id
            WHERE s.dang_kinh_doanh = TRUE
              AND t.trang_thai = TRUE
              AND (
                    s.ten_san_pham ILIKE :q_name
                    OR t.ten_thuong_hieu ILIKE :q_brand
              )
            ORDER BY s.id DESC
            LIMIT 7
        SQL);

        $stmt->execute([
            'q_name' => $like,
            'q_brand' => $like
        ]);

        $items = [];

        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $items[] = [
                'id' => (int)$row['id'],
                'name' => $row['ten_san_pham'],
                'brand' => $row['ten_thuong_hieu'],
                'price' => (float)$row['gia_ban'],
                'image' => $row['image'] ?? ''
            ];
        }

        echo json_encode([
            'success' => true,
            'data' => $items
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

    } catch (Throwable $e) {
        error_log((string)$e);
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Không thể tải gợi ý tìm kiếm'
        ], JSON_UNESCAPED_UNICODE);
    }
}