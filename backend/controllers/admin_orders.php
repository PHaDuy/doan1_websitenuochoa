<?php
// TOPAZ - ADMIN QUAN LY DON HANG
declare(strict_types=1);

// 1. HAM TRA VE JSON
function adminOrderResponse(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store');
    echo json_encode(
        $body,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );
}

// 2. XU LY CAC CHUC NANG ADMIN DON HANG
function handleAdminOrders(PDO $pdo, string $action): void
{
    // Chi tai khoan ADMIN moi duoc xu ly.
    $admin = requireRole($pdo, 'ADMIN');
    try {
        // A. DANH SACH, TIM KIEM VA PHAN TRANG
        if ($action === 'list') {

            $q = $_GET['q'] ?? '';
            $status = $_GET['status'] ?? '';

            $statuses = [
                'DANG_XU_LY',
                'DANG_CHUAN_BI',
                'DANG_GIAO',
                'DA_HOAN_THANH',
                'DA_HUY',
                'HOAN_HANG'
            ];

            if (
                !is_string($q) ||
                mb_strlen(trim($q), 'UTF-8') > 100 ||
                !is_string($status) ||
                (
                    $status !== '' &&
                    !in_array($status, $statuses, true)
                )
            ) {
                adminOrderResponse(422, [
                    'success' => false,
                    'message' => 'Bộ lọc không hợp lệ.'
                ]);
                return;
            }

            $q = trim($q);

            // Toi da 25 don hang/trang.
            $rawPage = $_GET['page'] ?? '1';

            $page = filter_var(
                $rawPage,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            $page = $page === false
                ? 1
                : min($page, 100000);

            $limit = 25;

            $where = '1 = 1';
            $params = [];

            // Tim theo ma don, khach hang, nguoi nhan, SDT.
            if ($q !== '') {

                $where .= "
                    AND (
                        d.ma_don_hang ILIKE :code
                        OR u.ho_ten ILIKE :customer
                        OR d.ten_nguoi_nhan ILIKE :recipient
                        OR d.so_dien_thoai_nhan LIKE :phone
                    )
                ";

                $like = '%' . $q . '%';

                $params += [
                    'code' => $like,
                    'customer' => $like,
                    'recipient' => $like,
                    'phone' => $like
                ];
            }

            // Loc theo trang thai don hang.
            if ($status !== '') {
                $where .= ' AND d.trang_thai = :status';
                $params['status'] = $status;
            }

            $from = "
                FROM public.don_hang d
                JOIN public.nguoi_dung u
                    ON u.id = d.nguoi_dung_id
                WHERE $where
            ";

            // Dem so don phu hop bo loc.
            $count = $pdo->prepare("SELECT COUNT(*) $from");
            $count->execute($params);

            $total = (int) $count->fetchColumn();
            $pages = max(1, (int) ceil($total / $limit));
            $page = min($page, $pages);

            // Lay du lieu cua mot trang.
            $stmt = $pdo->prepare("
                SELECT
                    d.id,
                    d.ma_don_hang,
                    d.ngay_dat,
                    d.trang_thai,
                    d.ten_nguoi_nhan,
                    d.tong_tien,
                    u.ho_ten AS ten_khach_hang,

                    COALESCE((
                        SELECT SUM(ct.so_luong)
                        FROM public.chi_tiet_don_hang ct
                        WHERE ct.don_hang_id = d.id
                    ), 0) AS so_luong

                $from

                ORDER BY d.ngay_dat DESC, d.id DESC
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
                ($page - 1) * $limit,
                PDO::PARAM_INT
            );

            $stmt->execute();

            adminOrderResponse(200, [
                'success' => true,
                'data' => [
                    'orders' => $stmt->fetchAll(PDO::FETCH_ASSOC),
                    'page' => $page,
                    'pages' => $pages,
                    'total' => $total,
                    'per_page' => $limit
                ]
            ]);
            return;
        }

        // B. XEM CHI TIET DON HANG
        if ($action === 'detail') {

            $id = filter_var(
                $_GET['id'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            if ($id === false || $id === null) {
                adminOrderResponse(422, [
                    'success' => false,
                    'message' => 'ID đơn không hợp lệ.'
                ]);
                return;
            }

            // Lay thong tin don va nguoi mua.
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT
                    d.*,
                    u.ho_ten AS ten_khach_hang,
                    u.email AS email_khach_hang
                FROM public.don_hang d
                JOIN public.nguoi_dung u
                    ON u.id = d.nguoi_dung_id
                WHERE d.id = :id
            SQL);

            $stmt->execute(['id' => $id]);
            $order = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$order) {
                adminOrderResponse(404, [
                    'success' => false,
                    'message' => 'Không tìm thấy đơn hàng.'
                ]);
                return;
            }

            // Lay cac san pham trong don.
            $items = $pdo->prepare(<<<'SQL'
                SELECT
                    ten_san_pham,
                    dung_tich_ml,
                    don_gia,
                    so_luong,
                    thanh_tien
                FROM public.chi_tiet_don_hang
                WHERE don_hang_id = :id
                ORDER BY id ASC
            SQL);

            $items->execute(['id' => $id]);

            // Lay lich su thay doi trang thai.
            $history = $pdo->prepare(<<<'SQL'
                SELECT
                    trang_thai_cu,
                    trang_thai_moi,
                    thoi_gian,
                    ghi_chu
                FROM public.lich_su_trang_thai_don_hang
                WHERE don_hang_id = :id
                ORDER BY thoi_gian ASC, id ASC
            SQL);

            $history->execute(['id' => $id]);

            adminOrderResponse(200, [
                'success' => true,
                'data' => [
                    'order' => $order,
                    'items' => $items->fetchAll(PDO::FETCH_ASSOC),
                    'history' => $history->fetchAll(PDO::FETCH_ASSOC)
                ]
            ]);
            return;
        }

        // C. ADMIN CAP NHAT TRANG THAI DON HANG
        if ($action === 'status') {

            requireValidCsrfToken();

            $id = filter_var(
                $_POST['id'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            $target = $_POST['target_status'] ?? null;

            // Bang quy tac chuyen trang thai.
            $transitions = [
                'DANG_XU_LY' => [
                    'DANG_CHUAN_BI',
                    'DA_HUY'
                ],
                'DANG_CHUAN_BI' => [
                    'DANG_GIAO',
                    'DA_HUY'
                ],
                'DANG_GIAO' => [
                    'DA_HOAN_THANH'
                ],
                'DA_HOAN_THANH' => [
                    'HOAN_HANG'
                ]
            ];

            if (
                $id === false ||
                $id === null ||
                !is_string($target)
            ) {
                adminOrderResponse(422, [
                    'success' => false,
                    'message' => 'Yêu cầu không hợp lệ.'
                ]);
                return;
            }

            // Bat dau giao dich PostgreSQL.
            $pdo->beginTransaction();

            // Khoa dong don hang de tranh thao tac dong thoi.
            $lock = $pdo->prepare("
                SELECT trang_thai
                FROM public.don_hang
                WHERE id = :id
                FOR UPDATE
            ");

            $lock->execute(['id' => $id]);
            $current = $lock->fetchColumn();

            if ($current === false) {
                $pdo->rollBack();

                adminOrderResponse(404, [
                    'success' => false,
                    'message' => 'Không tìm thấy đơn.'
                ]);
                return;
            }

            // Khong cho chuyen trang thai sai quy trinh.
            if (
                !in_array(
                    $target,
                    $transitions[$current] ?? [],
                    true
                )
            ) {
                $pdo->rollBack();

                adminOrderResponse(409, [
                    'success' => false,
                    'message' =>
                        'Chuyển trạng thái không hợp lệ hoặc đơn đã thay đổi.'
                ]);
                return;
            }

            // Cap nhat don hang.
            $update = $pdo->prepare(<<<'SQL'
                UPDATE public.don_hang
                SET
                    trang_thai = :status,
                    ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id = :id
            SQL);

            $update->execute([
                'status' => $target,
                'id' => $id
            ]);

            // HOAN LAI TON KHO NEU HUY HOAC HOAN HANG.
            if (
                in_array(
                    $target,
                    ['DA_HUY', 'HOAN_HANG'],
                    true
                )
            ) {
                $stock = $pdo->prepare(<<<'SQL'
                    UPDATE public.san_pham AS sp
                    SET
                        so_luong = sp.so_luong + x.qty,
                        ngay_cap_nhat = CURRENT_TIMESTAMP
                    FROM (
                        SELECT
                            san_pham_id,
                            SUM(so_luong)::integer AS qty
                        FROM public.chi_tiet_don_hang
                        WHERE don_hang_id = :id
                        GROUP BY san_pham_id
                    ) AS x
                    WHERE sp.id = x.san_pham_id
                SQL);

                $stock->execute(['id' => $id]);
            }

            // Ghi nhat ky lich su trang thai.
            $history = $pdo->prepare(<<<'SQL'
                INSERT INTO public.lich_su_trang_thai_don_hang (
                    don_hang_id,
                    nguoi_thay_doi_id,
                    trang_thai_cu,
                    trang_thai_moi,
                    ghi_chu
                )
                VALUES (
                    :id,
                    :admin_id,
                    :old_status,
                    :new_status,
                    :note
                )
            SQL);

            $history->execute([
                'id' => $id,
                'admin_id' => (int) $admin['id'],
                'old_status' => $current,
                'new_status' => $target,
                'note' => $target === 'HOAN_HANG'
                    ? 'Admin xác nhận đã nhận lại hàng và hoàn kho'
                    : (
                        $target === 'DA_HUY'
                            ? 'Admin hủy đơn và hoàn kho'
                            : 'Admin cập nhật tiến trình'
                    )
            ]);

            // Chi luu thay doi khi tat ca thao tac thanh cong.
            $pdo->commit();

            adminOrderResponse(200, [
                'success' => true,
                'message' => 'Cập nhật trạng thái thành công.'
            ]);
            return;
        }

        adminOrderResponse(404, [
            'success' => false,
            'message' => 'Chức năng không tồn tại.'
        ]);

    } catch (Throwable $e) {

        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log((string) $e);

        adminOrderResponse(500, [
            'success' => false,
            'message' => 'Không thể xử lý yêu cầu Admin.'
        ]);
    }
}
