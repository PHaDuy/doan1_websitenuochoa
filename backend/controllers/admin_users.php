<?php
//Danh sách, tìm kiếm, xem lịch sử, khóa/mở khóa khách hàng
declare(strict_types=1);


function handleAdminListUsers(PDO $pdo): void
{
    // 1. CHI ADMIN DUOC XEM DANH SACH KHACH HANG
    requireRole($pdo, 'ADMIN');

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store');

    // 2. NHAN TU KHOA TIM KIEM
    $q = $_GET['q'] ?? '';

    if (
        !is_string($q) ||
        mb_strlen(trim($q), 'UTF-8') > 100
    ) {
        http_response_code(422);

        echo json_encode([
            'success' => false,
            'message' => 'Từ khóa không hợp lệ.'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    $q = trim($q);

    // 3. MOI TRANG 20 KHACH HANG
    $rawPage = $_GET['page'] ?? '1';

    $page = filter_var(
        $rawPage,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    $page = $page === false
        ? 1
        : min($page, 100000);

    $limit = 20;

    // 4. CHI LAY TAI KHOAN CUSTOMER
    $where = "vai_tro = 'CUSTOMER'";
    $params = [];

    if ($q !== '') {
        $where .= "
            AND (
                ho_ten ILIKE :name
                OR email ILIKE :email
                OR so_dien_thoai LIKE :phone
            )
        ";

        $like = '%' . $q . '%';

        $params = [
            'name' => $like,
            'email' => $like,
            'phone' => $like
        ];
    }

    // 5. DEM TONG SO KHACH HANG PHU HOP
    $countStmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM public.nguoi_dung
        WHERE $where
    ");

    $countStmt->execute($params);

    $total = (int) $countStmt->fetchColumn();

    // 6. TINH TONG SO TRANG
    $pages = max(1, (int) ceil($total / $limit));

    $page = min($page, $pages);

    $offset = ($page - 1) * $limit;

    // 7. TRUY VAN DUNG 20 KHACH HANG
    $stmt = $pdo->prepare("
        SELECT
            id,
            ho_ten,
            email,
            so_dien_thoai,
            trang_thai,
            ngay_tao
        FROM public.nguoi_dung
        WHERE $where
        ORDER BY id DESC
        LIMIT :limit OFFSET :offset
    ");

    foreach ($params as $key => $value) {
        $stmt->bindValue(
            ':' . $key,
            $value,
            PDO::PARAM_STR
        );
    }

    $stmt->bindValue(
        ':limit',
        $limit,
        PDO::PARAM_INT
    );

    $stmt->bindValue(
        ':offset',
        $offset,
        PDO::PARAM_INT
    );

    $stmt->execute();

    // 8. TRA KET QUA CHO JAVASCRIPT
    echo json_encode([
        'success' => true,
        'data' => [
            'users' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'page' => $page,
            'pages' => $pages,
            'total' => $total,
            'per_page' => $limit
        ]
    ], JSON_UNESCAPED_UNICODE);
}

function handleAdminGetUserDetail(PDO $pdo): void
{
    // 1. Kiem tra quyen ADMIN
    requireRole($pdo, 'ADMIN');
    header('Content-Type: application/json; charset=utf-8');
    // 2. Lay ID khach hang tu URL
    $rawId = $_GET['id'] ?? null;
    $userId = is_string($rawId)
        ? filter_var(
            $rawId,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        )
        : false;
    // 3. Kiem tra ID hop le
    if ($userId === false) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'ID khach hang khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }
    try {
        // 4. Lay thong tin khach hang
        $sql = "
            SELECT
                id,
                ho_ten,
                email,
                so_dien_thoai,
                dia_chi,
                trang_thai,
                ngay_tao,
                ngay_cap_nhat
            FROM public.nguoi_dung
            WHERE id = :id
              AND vai_tro = 'CUSTOMER'
            LIMIT 1
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['id' => $userId]);
        $customer = $stmt->fetch(PDO::FETCH_ASSOC);

        // 5. Khong tim thay khach hang
        if ($customer === false) {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => 'Khong tim thay khach hang'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 6. Lay lich su mua hang
        $sql = "
            SELECT
                id,
                ma_don_hang,
                ngay_dat,
                tong_tien,
                trang_thai,
                phuong_thuc_thanh_toan
            FROM public.don_hang
            WHERE nguoi_dung_id = :user_id
            ORDER BY ngay_dat DESC, id DESC
            LIMIT 50
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute(['user_id' => $userId]);
        $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // 7. Tra ket qua
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => 'Lay chi tiet khach hang thanh cong',
            'data' => [
                'customer' => $customer,
                'orders_returned' => count($orders),
                'orders' => $orders
            ]
        ], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        error_log($e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Loi may chu'
        ], JSON_UNESCAPED_UNICODE);
    }
}

function handleAdminUpdateUserStatus(PDO $pdo): void
{
    // 1. Kiem tra quyen ADMIN va CSRF
    requireRole($pdo, 'ADMIN');
    requireValidCsrfToken();
    header('Content-Type: application/json; charset=utf-8');

    // 2. Nhan thong tin tu form
    $rawId = $_POST['user_id'] ?? null;
    $action = $_POST['action'] ?? null;

    // 3. Kiem tra ID khach hang
    $userId = is_string($rawId)
        ? filter_var(
            $rawId,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        )
        : false;
    if (
        $userId === false ||
        !is_string($action) ||
        !in_array($action, ['lock', 'unlock'], true)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Du lieu khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 4. Xac dinh trang thai moi
    $newStatus = ($action === 'unlock');
    try {
        // 5. Cap nhat chi tai khoan CUSTOMER
        $sql = "
            UPDATE public.nguoi_dung
            SET
                trang_thai = :trang_thai,
                ngay_cap_nhat = CURRENT_TIMESTAMP
            WHERE id = :id
              AND vai_tro = 'CUSTOMER'
            RETURNING id, ho_ten
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->bindValue(
            ':trang_thai',
            $newStatus,
            PDO::PARAM_BOOL
        );
        $stmt->bindValue(
            ':id',
            $userId,
            PDO::PARAM_INT
        );
        $stmt->execute();
        $customer = $stmt->fetch(PDO::FETCH_ASSOC);

        // 6. Kiem tra tai khoan ton tai
        if ($customer === false) {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => 'Khong tim thay khach hang'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 7. Tra ket qua thanh cong
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => $newStatus
                ? 'Mo khoa tai khoan thanh cong'
                : 'Khoa tai khoan thanh cong',
            'data' => [
                'id' => (int) $customer['id'],
                'ho_ten' => $customer['ho_ten'],
                'trang_thai' => $newStatus
            ]
        ], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        error_log($e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Loi may chu'
        ], JSON_UNESCAPED_UNICODE);
    }
}
