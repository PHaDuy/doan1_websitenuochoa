<?php
declare(strict_types=1);

// TOPAZ PERFUMES - QUAN LY DON HANG CUA KHACH HANG

// 1. TRA VE DU LIEU JSON
function ordersJson(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store');

    echo json_encode(
        $body,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );
}

// 2. XU LY LICH SU, CHI TIET VA HUY DON HANG
function handleOrders(PDO $pdo, string $action): void
{
    // Luon lay tai khoan tu PHP Session.
    // Khong nhan ID nguoi mua tu Frontend.
    $user = requireAuthenticatedUser($pdo);
    $userId = (int) $user['id'];

    try {
        // A. LAY DANH SACH DON HANG
        if ($action === 'list') {
            $page = filter_input(INPUT_GET, 'page', FILTER_VALIDATE_INT);
            $page = is_int($page) && $page > 0 ? $page : 1;
            $page = min($page, 100000);

            // Phan trang phia PostgreSQL: 10 don/trang.
            $limit = 10;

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
                !is_string($status) ||
                ($status !== '' && !in_array($status, $statuses, true))
            ) {
                ordersJson(422, [
                    'success' => false,
                    'message' => 'Bộ lọc trạng thái không hợp lệ.'
                ]);
                return;
            }

            $where = 'd.nguoi_dung_id = :uid';
            $params = ['uid' => $userId];

            if ($status !== '') {
                $where .= ' AND d.trang_thai = :status';
                $params['status'] = $status;
            }

            // Dem tong so don de tinh so trang.
            $count = $pdo->prepare(
                "SELECT COUNT(*) FROM public.don_hang d WHERE $where"
            );
            $count->execute($params);

            $total = (int) $count->fetchColumn();
            $pages = max(1, (int) ceil($total / $limit));
            $page = min($page, $pages);
            $offset = ($page - 1) * $limit;

            $sql = "
                SELECT
                    d.id,
                    d.ma_don_hang,
                    d.ngay_dat,
                    d.trang_thai,
                    d.tong_tien,
                    d.phi_van_chuyen,
                    COALESCE(
                        (
                            SELECT SUM(ct.so_luong)
                            FROM public.chi_tiet_don_hang ct
                            WHERE ct.don_hang_id = d.id
                        ), 0
                    ) AS so_luong,
                    COALESCE(
                        (
                            SELECT json_agg(
                                json_build_object(
                                    'ten_san_pham', ct.ten_san_pham,
                                    'dung_tich_ml', ct.dung_tich_ml,
                                    'so_luong', ct.so_luong
                                )
                                ORDER BY ct.id ASC
                            )
                            FROM public.chi_tiet_don_hang ct
                            WHERE ct.don_hang_id = d.id
                        ),
                        '[]'::json
                    ) AS san_pham_tom_tat
                FROM public.don_hang d
                WHERE $where
                ORDER BY d.ngay_dat DESC, d.id DESC
                LIMIT :limit OFFSET :offset
            ";

            $stmt = $pdo->prepare($sql);
            $stmt->bindValue(':uid', $userId, PDO::PARAM_INT);

            if ($status !== '') {
                $stmt->bindValue(':status', $status);
            }

            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);
            foreach ($orders as &$order) {
                $order['san_pham_tom_tat'] = json_decode(
                    $order['san_pham_tom_tat'] ?? '[]',
                    true
                ) ?: [];
            }
            unset($order);
            ordersJson(200, [
                'success' => true,
                'data' => [
                    'orders' => $orders,
                    'page' => $page,
                    'pages' => $pages,
                    'total' => $total
                ]
            ]);
            return;
        }

        // B. LAY MA DON CAN XU LY
        $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);

        if ($action === 'cancel') {
            // Bat buoc co CSRF token khi huy don.
            requireValidCsrfToken();

            $body = json_decode(
                file_get_contents('php://input') ?: '',
                true
            );

            $id = is_array($body) ? ($body['id'] ?? null) : null;
        }

        if (!is_int($id) || $id <= 0) {
            ordersJson(422, [
                'success' => false,
                'message' => 'Mã đơn hàng không hợp lệ.'
            ]);
            return;
        }

        // C. XEM CHI TIET DON HANG
        if ($action === 'detail') {
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT
                    id,
                    ma_don_hang,
                    ngay_dat,
                    ten_nguoi_nhan,
                    so_dien_thoai_nhan,
                    email_nguoi_nhan,
                    dia_chi_giao,
                    ghi_chu,
                    phuong_thuc_thanh_toan,
                    phi_van_chuyen,
                    tong_tien,
                    trang_thai
                FROM public.don_hang
                WHERE id = :id AND nguoi_dung_id = :uid
            SQL);

            $stmt->execute([
                'id' => $id,
                'uid' => $userId
            ]);

            $order = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$order) {
                ordersJson(404, [
                    'success' => false,
                    'message' => 'Không tìm thấy đơn hàng.'
                ]);
                return;
            }

            // Danh sach san pham cua don.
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

            // Lich su thay doi trang thai.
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

            ordersJson(200, [
                'success' => true,
                'data' => [
                    'order' => $order,
                    'items' => $items->fetchAll(PDO::FETCH_ASSOC),
                    'history' => $history->fetchAll(PDO::FETCH_ASSOC)
                ]
            ]);
            return;
        }

        // D. CHỉ HUY ĐC DON KHI CON DANG XU LY
        if ($action === 'cancel') {
            $pdo->beginTransaction();

            // Khoa don de ngan huy hai lan cung luc.
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT id, trang_thai
                FROM public.don_hang
                WHERE id = :id AND nguoi_dung_id = :uid
                FOR UPDATE
            SQL);

            $stmt->execute([
                'id' => $id,
                'uid' => $userId
            ]);

            $order = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$order) {
                $pdo->rollBack();
                ordersJson(404, [
                    'success' => false,
                    'message' => 'Không tìm thấy đơn hàng.'
                ]);
                return;
            }

            if ($order['trang_thai'] !== 'DANG_XU_LY') {
                $pdo->rollBack();
                ordersJson(409, [
                    'success' => false,
                    'message' => 'Chỉ được hủy đơn đang xử lý.'
                ]);
                return;
            }

            // Chuyen trang thai thanh DA_HUY.
            $update = $pdo->prepare(<<<'SQL'
                UPDATE public.don_hang
                SET
                    trang_thai = 'DA_HUY',
                    ngay_cap_nhat = CURRENT_TIMESTAMP
                WHERE id = :id AND nguoi_dung_id = :uid
            SQL);

            $update->execute([
                'id' => $id,
                'uid' => $userId
            ]);

            // Hoan lai so luong ton kho da tru luc dat.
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

            // Ghi lai lich su huy don.
            $log = $pdo->prepare(<<<'SQL'
                INSERT INTO public.lich_su_trang_thai_don_hang (
                    don_hang_id,
                    nguoi_thay_doi_id,
                    trang_thai_cu,
                    trang_thai_moi,
                    ghi_chu
                )
                VALUES (
                    :id,
                    :uid,
                    'DANG_XU_LY',
                    'DA_HUY',
                    'Khách hàng chủ động hủy đơn'
                )
            SQL);

            $log->execute([
                'id' => $id,
                'uid' => $userId
            ]);

            // Hoan tat toan bo giao dich.
            $pdo->commit();

            ordersJson(200, [
                'success' => true,
                'message' => 'Đã hủy đơn và hoàn lại tồn kho.'
            ]);
            return;
        }

        ordersJson(404, [
            'success' => false,
            'message' => 'Chức năng không tồn tại.'
        ]);

    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log((string) $e);

        ordersJson(500, [
            'success' => false,
            'message' => 'Không thể xử lý đơn hàng.'
        ]);
    }
}
