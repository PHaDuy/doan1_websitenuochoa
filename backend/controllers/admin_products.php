<?php
declare(strict_types=1);
//Thêm/sửa sản phẩm, tồn kho, ảnh và trạng thái kinh doanh
function pmJson(int $status, string $message, mixed $data = null): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');

    $response = [
        'success' => $status < 400,
        'message' => $message
    ];

    if ($data !== null) {
        $response['data'] = $data;
    }

    echo json_encode(
        $response,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

function pmText(string $name, int $max, bool $required = false): string
{
    $raw = $_POST[$name] ?? '';

    if (!is_string($raw)) {
        throw new DomainException("Dữ liệu $name không hợp lệ");
    }

    $value = trim($raw);

    if (
        ($required && $value === '') ||
        mb_strlen($value, 'UTF-8') > $max
    ) {
        throw new DomainException("Trường $name không hợp lệ hoặc quá dài");
    }

    return $value;
}

function pmId(mixed $value): int
{
    if (
        !is_string($value) ||
        !ctype_digit($value) ||
        (int)$value < 1
    ) {
        throw new DomainException('Mã ID không hợp lệ');
    }

    return (int)$value;
}

function pmSplit(string $raw, int $maxCount = 15, int $maxLength = 80): array
{
    $result = [];

    foreach (preg_split('/[,;\n]+/u', $raw) as $item) {
        $item = trim($item);
        if ($item === '') continue;

        if (mb_strlen($item, 'UTF-8') > $maxLength) {
            throw new DomainException('Tên nhóm/note hương quá dài');
        }

        $result[$item] = $item;
    }

    if (count($result) > $maxCount) {
        throw new DomainException('Nhập quá nhiều nhóm/note hương');
    }

    return array_values($result);
}

function pmSave(PDO $pdo, array &$written): void
{
    $idInput = $_POST['id'] ?? '';
    $id = $idInput === '' ? null : pmId($idInput);

    $name = pmText('ten_san_pham', 100, true);
    $brand = pmText('thuong_hieu', 50, true);

    // Giữ danh mục dùng cho xuất xứ.
    $catalog = topazProductCatalog();

    $gender = pmText('gioi_tinh', 10, true);

    if (!in_array($gender, ['Nam', 'Nữ', 'Unisex'], true)) {
        throw new DomainException('Giới tính không hợp lệ');
    }

    $origin = pmText('xuat_xu', 50);
    if (
        $origin !== '' &&
        !in_array($origin, $catalog['origins'], true)
    ) {
        throw new DomainException(
            'Xuất xứ không nằm trong danh mục TOPAZ'
        );
    }

    $concentration = pmText('nong_do', 20);

    if (
        $concentration !== '' &&
        !in_array(
            $concentration,
            ['EDC', 'EDT', 'EDP', 'Parfum', 'Extrait'],
            true
        )
    ) {
        throw new DomainException('Nồng độ không hợp lệ');
    }

    $style = pmText('phong_cach', 2000);
    $period = pmText('thoi_diem_su_dung', 20);

    if (!in_array(
        $period,
        ['', 'Ban ngày', 'Ban đêm', 'Cả ngày'],
        true
    )) {
        throw new DomainException('Thời điểm không hợp lệ');
    }

    $description = pmText('mo_ta', 20000);

    $groups = pmSplit(
        pmText('nhom_huong', 1500),
        15,
        50
    );

    

    $seasons = $_POST['mua'] ?? [];

    if (!is_array($seasons) || count($seasons) > 4) {
        throw new DomainException('Dữ liệu mùa không hợp lệ');
    }

    foreach ($seasons as $season) {
        if (
            !is_string($season) ||
            !in_array($season, ['Xuân','Hạ','Thu','Đông'], true)
        ) {
            throw new DomainException('Mùa không hợp lệ');
        }
    }

    $seasons = array_unique($seasons);

    $size = filter_var(
        $_POST['dung_tich_ml'] ?? '',
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1, 'max_range' => 10000]]
    );

    $stock = filter_var(
        $_POST['so_luong'] ?? '',
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 0, 'max_range' => 1000000]]
    );

    $price = $_POST['gia_ban'] ?? '';

    if (
        $size === false ||
        $stock === false ||
        !is_string($price) ||
        !preg_match('/^\d{1,10}(?:\.\d{1,2})?$/', $price)
    ) {
        throw new DomainException(
            'Giá bán, dung tích hoặc tồn kho không hợp lệ'
        );
    }

    $active = ($_POST['dang_kinh_doanh'] ?? '1') === '1'
        ? 'true' : 'false';

    // Kiem tra cac file anh duoc gui len.
    $files = $_FILES['images'] ?? null;
    $uploadIndices = [];

    if ($files) {
        if (!is_array($files['name'])) {
            throw new DomainException('Dữ liệu ảnh không hợp lệ');
        }

        foreach ($files['name'] as $i => $fileName) {
            $error = $files['error'][$i];

            if ($error === UPLOAD_ERR_NO_FILE) continue;

            if ($error !== UPLOAD_ERR_OK) {
                throw new DomainException(
                    'Upload ảnh lỗi. Kiểm tra kích thước file'
                );
            }

            if ($files['size'][$i] > 5 * 1024 * 1024) {
                throw new DomainException('Mỗi ảnh tối đa 5 MB');
            }

            $uploadIndices[] = $i;
        }

        if (count($uploadIndices) > 8) {
            throw new DomainException('Tối đa 8 ảnh/sản phẩm');
        }
    }

    // Tao giao dich PostgreSQL.
    $pdo->beginTransaction();

    
    // TIM THUONG HIEU CO SAN TRONG POSTGRESQL.
    // KHONG TU DONG TAO THUONG HIEU KHI LUU SAN PHAM.
    $stmt = $pdo->prepare("
        SELECT id
        FROM public.thuong_hieu
        WHERE ten_thuong_hieu = ?
        AND trang_thai = TRUE
    ");

    $stmt->execute([$brand]);

    $brandId = $stmt->fetchColumn();

    // CHI CHAP NHAN THUONG HIEU DANG HOAT DONG.
    if ($brandId === false) {
        throw new DomainException(
            'Thương hiệu không tồn tại hoặc đã bị ẩn.'
        );
    }

    $brandId = (int)$brandId;


    $fields = [
        'thuong_hieu_id' => $brandId,
        'ten_san_pham' => $name,
        'nong_do' => $concentration ?: null,
        'gioi_tinh' => $gender,
        'xuat_xu' => $origin ?: null,
        'dung_tich_ml' => $size,
        'gia_ban' => $price,
        'so_luong' => $stock,
        'mo_ta' => $description ?: null,
        'phong_cach' => $style ?: null,
        'thoi_diem_su_dung' => $period ?: null,
        'dang_kinh_doanh' => $active
    ];

    if ($id === null) {
        // Them san pham moi.
        $stmt = $pdo->prepare("
            INSERT INTO public.san_pham (
                thuong_hieu_id, ten_san_pham, nong_do,
                gioi_tinh, xuat_xu, dung_tich_ml,
                gia_ban, so_luong, mo_ta, phong_cach,
                thoi_diem_su_dung, dang_kinh_doanh
            )
            VALUES (
                :thuong_hieu_id, :ten_san_pham, :nong_do,
                :gioi_tinh, :xuat_xu, :dung_tich_ml,
                :gia_ban, :so_luong, :mo_ta, :phong_cach,
                :thoi_diem_su_dung,
                CAST(:dang_kinh_doanh AS BOOLEAN)
            )
            RETURNING id
        ");

        $stmt->execute($fields);
        $id = (int)$stmt->fetchColumn();
    } else {
        // Cap nhat san pham da co.
        $fields['id'] = $id;

        $stmt = $pdo->prepare("
            UPDATE public.san_pham SET
                thuong_hieu_id = :thuong_hieu_id,
                ten_san_pham = :ten_san_pham,
                nong_do = :nong_do,
                gioi_tinh = :gioi_tinh,
                xuat_xu = :xuat_xu,
                dung_tich_ml = :dung_tich_ml,
                gia_ban = :gia_ban,
                so_luong = :so_luong,
                mo_ta = :mo_ta,
                phong_cach = :phong_cach,
                thoi_diem_su_dung = :thoi_diem_su_dung,
                dang_kinh_doanh = CAST(
                    :dang_kinh_doanh AS BOOLEAN
                ),
                ngay_cap_nhat = NOW()
            WHERE id = :id
            RETURNING id
        ");

        $stmt->execute($fields);

        if (!$stmt->fetchColumn()) {
            throw new DomainException('Không tìm thấy sản phẩm cần sửa');
        }
    }

    
    // CAP NHAT QUAN HE NHOM HUONG VA MUA.
    // KHONG XOA DU LIEU NOTE HUONG CU.
    foreach ([
        'san_pham_nhom_huong',
        'san_pham_mua'
    ] as $table) {
        $pdo->prepare("
            DELETE FROM public.$table WHERE san_pham_id = ?
        ")->execute([$id]);
    }


    
    // CHI LIEN KET VOI NHOM HUONG DA TON TAI.
    $groupFind = $pdo->prepare("
        SELECT id
        FROM public.nhom_huong
        WHERE ten_nhom_huong = ?
    ");

    $groupLink = $pdo->prepare("
        INSERT INTO public.san_pham_nhom_huong
            (san_pham_id, nhom_huong_id)
        VALUES (?, ?)
    ");

    foreach ($groups as $group) {
        $groupFind->execute([$group]);

        $groupId = $groupFind->fetchColumn();

        if ($groupId === false) {
            throw new DomainException(
                'Nhóm hương không tồn tại: ' . $group
            );
        }

        $groupLink->execute([
            $id,
            (int)$groupId
        ]);
    }


    // Luu mua phu hop.
    $seasonInsert = $pdo->prepare("
        INSERT INTO public.san_pham_mua (san_pham_id, mua_id)
        SELECT ?, id
        FROM public.mua
        WHERE ten_mua = ?
    ");

    foreach ($seasons as $season) {
        $seasonInsert->execute([$id, $season]);
    }

    // Kiem tra so luong anh hien tai.
    $stmt = $pdo->prepare("
        SELECT
            COUNT(*),
            COALESCE(MAX(thu_tu_hien_thi), -1)
        FROM public.hinh_anh_san_pham
        WHERE san_pham_id = ?
    ");
    $stmt->execute([$id]);

    [$count, $maxSort] = $stmt->fetch(PDO::FETCH_NUM);

    if ((int)$count + count($uploadIndices) > 8) {
        throw new DomainException('Sản phẩm chỉ được có tối đa 8 ảnh');
    }

    $dir = __DIR__ . '/../public/uploads/products';
    $finfo = new finfo(FILEINFO_MIME_TYPE);

    $mimeExt = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp'
    ];

    $insertImage = $pdo->prepare("
        INSERT INTO public.hinh_anh_san_pham (
            san_pham_id, duong_dan_anh,
            anh_chinh, thu_tu_hien_thi
        )
        VALUES (?, ?, CAST(? AS BOOLEAN), ?)
    ");

    foreach ($uploadIndices as $i) {
        $tmp = $files['tmp_name'][$i];

        if (!is_uploaded_file($tmp) || !getimagesize($tmp)) {
            throw new DomainException('Ảnh không hợp lệ');
        }

        $mime = $finfo->file($tmp);

        if (!isset($mimeExt[$mime])) {
            throw new DomainException('Chỉ hỗ trợ JPG, PNG, WEBP');
        }

        if (
            !is_dir($dir) &&
            !mkdir($dir, 0755, true) &&
            !is_dir($dir)
        ) {
            throw new RuntimeException('Không thể tạo thư mục ảnh');
        }

        $fileName = bin2hex(random_bytes(16))
            . '.' . $mimeExt[$mime];

        $fullPath = $dir . '/' . $fileName;

        if (!move_uploaded_file($tmp, $fullPath)) {
            throw new RuntimeException('Không lưu được ảnh');
        }

        // De hoan tac file neu giao dich that bai.
        $written[] = $fullPath;

        $isCover = (int)$count === 0;
        $maxSort++;

        $insertImage->execute([
            $id,
            '/uploads/products/' . $fileName,
            $isCover ? 'true' : 'false',
            (int)$maxSort
        ]);

        $count++;
    }

    $pdo->commit();

    pmJson(200, 'Lưu sản phẩm thành công', ['id' => $id]);
}

function handleAdminProducts(PDO $pdo, string $action): void
{
    // Luon xac minh role tu database.
    requireRole($pdo, 'ADMIN');

    $written = [];

    try {
        if (in_array(
            $action,
            ['save', 'status', 'cover', 'delete-image'],
            true
        )) {
            requireValidCsrfToken();
        }

        
        // DANH SACH SAN PHAM - PHAN TRANG 15 SP/TRANG
        if ($action === 'list') {

            // So san pham moi trang.
            $perPage = 15;

            // Lay so trang tu URL.
            $page = filter_var(
                $_GET['page'] ?? 1,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            ) ?: 1;

            // Tu khoa tim kiem (khong bat buoc).
            $keyword = $_GET['q'] ?? '';

            if (!is_string($keyword)) {
                pmJson(422, 'Từ khóa không hợp lệ');
            }

            // Gom khoang trang thua, toi da 100 ky tu.
            $keyword = preg_replace('/\s+/u', ' ', trim($keyword));
            $keyword = $keyword === null
                ? ''
                : mb_substr($keyword, 0, 100, 'UTF-8');

            $searchSql = '';
            $searchParams = [];

            if ($keyword !== '') {
                // Escape % va _ de khong khop moi san pham.
                $like = '%' . addcslashes($keyword, '\\%_') . '%';

                // Hai tham so khac ten vi PDO tat emulate prepares.
                $searchSql = "
                    WHERE s.ten_san_pham ILIKE :q_name
                       OR t.ten_thuong_hieu ILIKE :q_brand
                ";

                $searchParams = [
                    'q_name' => $like,
                    'q_brand' => $like
                ];
            }

            // Dem san pham khop (ke ca san pham da an).
            $countStmt = $pdo->prepare("
                SELECT COUNT(*)
                FROM public.san_pham s
                JOIN public.thuong_hieu t
                    ON t.id = s.thuong_hieu_id
                {$searchSql}
            ");

            $countStmt->execute($searchParams);

            $total = (int) $countStmt->fetchColumn();

            // Tinh tong so trang.
            $totalPages = max(
                1,
                (int) ceil($total / $perPage)
            );

            // Khong cho vuot qua trang cuoi.
            $page = min($page, $totalPages);

            // Vi tri bat dau lay du lieu.
            $offset = ($page - 1) * $perPage;

            // Truy van danh sach san pham.
            $sql = "
                SELECT
                    s.id,
                    s.ten_san_pham,
                    s.dung_tich_ml,
                    s.gia_ban,
                    s.so_luong,
                    s.dang_kinh_doanh,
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
                    ) AS anh
                FROM public.san_pham s
                JOIN public.thuong_hieu t
                    ON t.id = s.thuong_hieu_id
                {$searchSql}
                ORDER BY s.id DESC
                LIMIT :limit OFFSET :offset
            ";

            $stmt = $pdo->prepare($sql);

            $stmt->bindValue(
                ':limit',
                $perPage,
                PDO::PARAM_INT
            );

            $stmt->bindValue(
                ':offset',
                $offset,
                PDO::PARAM_INT
            );

             // Gan tham so tim kiem (neu co).
            foreach ($searchParams as $name => $value) {
                $stmt->bindValue(':' . $name, $value, PDO::PARAM_STR);
            }

            $stmt->execute();

            // Danh sach cua trang hien tai.
            $products = $stmt->fetchAll(
                PDO::FETCH_ASSOC
            );

            pmJson(200, 'Danh sách sản phẩm', [
                'products' => $products,
                'total' => $total,
                'page' => $page,
                'total_pages' => $totalPages,
                'per_page' => $perPage
            ]);
        }


        // Danh sach thuong hieu de goi y nhap.
        if ($action === 'catalogs') {
            $brands = $pdo->query("
                SELECT ten_thuong_hieu
                FROM public.thuong_hieu
                ORDER BY ten_thuong_hieu
            ")->fetchAll(PDO::FETCH_COLUMN);

            pmJson(200, 'Danh mục', ['brands' => $brands]);
        }

        // Lay chi tiet san pham de sua.
        if ($action === 'detail') {
            $id = pmId($_GET['id'] ?? null);

            $q = $pdo->prepare("
                SELECT s.*, t.ten_thuong_hieu
                FROM public.san_pham s
                JOIN public.thuong_hieu t
                    ON t.id = s.thuong_hieu_id
                WHERE s.id = ?
            ");
            $q->execute([$id]);
            $product = $q->fetch();

            if (!$product) {
                pmJson(404, 'Không tìm thấy sản phẩm');
            }

            $arrays = [
                'groups' => "
                    SELECT n.ten_nhom_huong
                    FROM public.san_pham_nhom_huong sn
                    JOIN public.nhom_huong n
                        ON n.id = sn.nhom_huong_id
                    WHERE sn.san_pham_id = ?
                    ORDER BY n.ten_nhom_huong
                ",
                'seasons' => "
                    SELECT m.ten_mua
                    FROM public.san_pham_mua sm
                    JOIN public.mua m ON m.id = sm.mua_id
                    WHERE sm.san_pham_id = ?
                "
            ];

            foreach ($arrays as $key => $sql) {
                $q = $pdo->prepare($sql);
                $q->execute([$id]);
                $product[$key] = $q->fetchAll(PDO::FETCH_COLUMN);
            }

            $q = $pdo->prepare("
                SELECT id, duong_dan_anh, anh_chinh
                FROM public.hinh_anh_san_pham
                WHERE san_pham_id = ?
                ORDER BY anh_chinh DESC, thu_tu_hien_thi, id
            ");
            $q->execute([$id]);

            $product['images'] = $q->fetchAll();

            pmJson(200, 'Chi tiết sản phẩm', $product);
        }

        if ($action === 'save') {
            pmSave($pdo, $written);
        }

        // An / hien san pham.
        if ($action === 'status') {
            $id = pmId($_POST['id'] ?? null);

            $q = $pdo->prepare("
                UPDATE public.san_pham
                SET
                    dang_kinh_doanh = NOT dang_kinh_doanh,
                    ngay_cap_nhat = NOW()
                WHERE id = ?
                RETURNING id
            ");
            $q->execute([$id]);

            if (!$q->fetchColumn()) {
                pmJson(404, 'Không tìm thấy sản phẩm');
            }

            pmJson(200, 'Đã đổi trạng thái');
        }

        // Chon anh dai dien.
        if ($action === 'cover') {
            $id = pmId($_POST['id'] ?? null);
            $imageId = pmId($_POST['image_id'] ?? null);

            $q = $pdo->prepare("
                SELECT id
                FROM public.hinh_anh_san_pham
                WHERE san_pham_id = ? AND id = ?
            ");
            $q->execute([$id, $imageId]);

            if (!$q->fetchColumn()) {
                pmJson(404, 'Không tìm thấy ảnh');
            }

            $pdo->prepare("
                UPDATE public.hinh_anh_san_pham
                SET anh_chinh = (id = ?)
                WHERE san_pham_id = ?
            ")->execute([$imageId, $id]);

            pmJson(200, 'Đã chọn ảnh chính');
        }

        // Xoa anh khoi san pham.
        if ($action === 'delete-image') {
            $id = pmId($_POST['id'] ?? null);
            $imageId = pmId($_POST['image_id'] ?? null);

            $q = $pdo->prepare("
                SELECT duong_dan_anh, anh_chinh
                FROM public.hinh_anh_san_pham
                WHERE san_pham_id = ? AND id = ?
            ");
            $q->execute([$id, $imageId]);
            $image = $q->fetch();

            if (!$image) {
                pmJson(404, 'Không tìm thấy ảnh');
            }

            $pdo->beginTransaction();

            $pdo->prepare("
                DELETE FROM public.hinh_anh_san_pham
                WHERE id = ? AND san_pham_id = ?
            ")->execute([$imageId, $id]);

            $q = $pdo->prepare("
                SELECT id
                FROM public.hinh_anh_san_pham
                WHERE san_pham_id = ?
                ORDER BY anh_chinh DESC, thu_tu_hien_thi, id
                LIMIT 1
            ");
            $q->execute([$id]);

            $remaining = $q->fetchColumn();

            if ($remaining) {
                $pdo->prepare("
                    UPDATE public.hinh_anh_san_pham
                    SET anh_chinh = (id = ?)
                    WHERE san_pham_id = ?
                ")->execute([$remaining, $id]);
            }

            $pdo->commit();

            $prefix = '/uploads/products/';

            if (str_starts_with($image['duong_dan_anh'], $prefix)) {
                $file = basename($image['duong_dan_anh']);
                $filePath = __DIR__
                    . '/../public/uploads/products/' . $file;

                if (is_file($filePath)) {
                    @unlink($filePath);
                }
            }

            pmJson(200, 'Đã xóa ảnh');
        }

        pmJson(404, 'API không tồn tại');

    } catch (DomainException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        foreach ($written as $path) {
            if (is_file($path)) @unlink($path);
        }

        pmJson(422, $e->getMessage());

    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        foreach ($written as $path) {
            if (is_file($path)) @unlink($path);
        }

        error_log((string)$e);
        pmJson(500, 'Lỗi máy chủ, kiểm tra PHP Terminal');
    }
}
