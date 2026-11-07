<?php

declare(strict_types=1);
// 1. TRA KET QUA API DUOI DANG JSON
function cartSend(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(
        $body,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );
}

// 2. LAY GIO HANG CUA NGUOI DUNG kèm giá và tồn kho thật từ DB
//checkout cũng gọi lại hàm này
function cartSnapshot(PDO $pdo, int $userId): array
{
    // Gia va ton kho lay tu PostgreSQL.
    $stmt = $pdo->prepare(<<<'SQL'
        SELECT
            ct.san_pham_id,
            ct.so_luong AS quantity,
            sp.ten_san_pham AS name,
            sp.dung_tich_ml AS size,
            sp.gia_ban AS price,
            sp.so_luong AS stock,
            CASE
                WHEN sp.dang_kinh_doanh THEN 1
                ELSE 0
            END AS active,
            th.ten_thuong_hieu AS brand,
            (
                SELECT h.duong_dan_anh
                FROM public.hinh_anh_san_pham h
                WHERE h.san_pham_id = sp.id
                ORDER BY
                    h.anh_chinh DESC,
                    h.thu_tu_hien_thi,
                    h.id
                LIMIT 1
            ) AS image
        FROM public.gio_hang gh
        JOIN public.chi_tiet_gio_hang ct
            ON ct.gio_hang_id = gh.id
        JOIN public.san_pham sp
            ON sp.id = ct.san_pham_id
        JOIN public.thuong_hieu th
            ON th.id = sp.thuong_hieu_id
        WHERE gh.nguoi_dung_id = :user_id
        ORDER BY ct.id DESC
    SQL);
    $stmt->execute([
        'user_id' => $userId
    ]);
    $items = [];
    $total = 0;
    $count = 0;

    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $qty = (int) $row['quantity'];
        $price = (int) $row['price'];
        $stock = (int) $row['stock'];
        $active = (int) $row['active'] === 1;
        $lineTotal = $price * $qty;
        $items[] = [
            'id' => (int) $row['san_pham_id'],
            'name' => $row['name'],
            'brand' => $row['brand'],
            'size' => (int) $row['size'],
            'price' => $price,
            'stock' => $stock,
            'quantity' => $qty,
            'image' => $row['image'] ?? '',
            'available' => $active && $stock >= $qty,
            'line_total' => $lineTotal
        ];
        $count += $qty;
        $total += $lineTotal;
    }
    return [
        'items' => $items,
        'count' => $count,
        'subtotal' => $total
    ];
}

// 3. XU LY API GIO HANG
function handleCart(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    // Chi lay ID nguoi dung tu PHP Session.
    $user = requireAuthenticatedUser($pdo);
    $userId = (int) $user['id'];

    // GET: Xem gio hang.
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        cartSend(200, [
            'success' => true,
            'data' => cartSnapshot($pdo, $userId)
        ]);
        return;
    }

    // POST: Bat buoc kiem tra CSRF.
    requireValidCsrfToken();
    $body = json_decode(
        file_get_contents('php://input') ?: '',
        true
    );
    $action = is_array($body)
        ? ($body['action'] ?? null)
        : null;
    $id = is_array($body)
        ? ($body['product_id'] ?? null)
        : null;
    $qty = is_array($body)
        ? ($body['quantity'] ?? null)
        : null;

    // Kiem tra du lieu dau vao.
    if (
        !in_array($action, ['add', 'set', 'remove'], true)
        || !is_int($id)
        || $id <= 0
        || (
            $action !== 'remove'
            && (
                !is_int($qty)
                || $qty < 1
                || $qty > 99
            )
        )
    ) {
        cartSend(400, [
            'success' => false,
            'message' => 'Dữ liệu giỏ hàng không hợp lệ.'
        ]);
        return;
    }
    try {
        // Transaction giup thao tac gio hang nhat quan.
        $pdo->beginTransaction();

        // Moi tai khoan chi co mot gio hang.
        //add
        if ($action === 'add') {
            $stmt = $pdo->prepare(<<<'SQL'
                INSERT INTO public.gio_hang (nguoi_dung_id)
                VALUES (:user_id)
                ON CONFLICT (nguoi_dung_id)
                DO UPDATE SET
                    ngay_cap_nhat = CURRENT_TIMESTAMP
                RETURNING id
            SQL);
            $stmt->execute([
                'user_id' => $userId
            ]);

        } else {
            // Khoa gio hang khi sua hoac xoa.
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT id
                FROM public.gio_hang
                WHERE nguoi_dung_id = :user_id
                FOR UPDATE
            SQL);
            $stmt->execute([
                'user_id' => $userId
            ]);
        }

        $cartId = $stmt->fetchColumn();
        if ($cartId !== false) {
            $cartId = (int) $cartId;

            // XOA SAN PHAM KHOI GIO.
            //remove
            if ($action === 'remove') {
                $stmt = $pdo->prepare(<<<'SQL'
                    DELETE FROM public.chi_tiet_gio_hang
                    WHERE gio_hang_id = :cart_id
                      AND san_pham_id = :product_id
                SQL);
                $stmt->execute([
                    'cart_id' => $cartId,
                    'product_id' => $id
                ]);

            } else {
                // Kiem tra san pham va khoa dong ton kho.
                $stmt = $pdo->prepare(<<<'SQL'
                    SELECT
                        so_luong,
                        dang_kinh_doanh
                    FROM public.san_pham
                    WHERE id = :product_id
                    FOR UPDATE
                SQL);

                $stmt->execute([
                    'product_id' => $id
                ]);

                $product = $stmt->fetch(PDO::FETCH_ASSOC);
                if (
                    !$product
                    || $product['dang_kinh_doanh'] === false
                    || $product['dang_kinh_doanh'] === 'f'
                ) {
                    throw new DomainException(
                        'Sản phẩm không còn kinh doanh.'
                    );
                }

                // Lay so luong da co trong gio.
                $stmt = $pdo->prepare(<<<'SQL'
                    SELECT so_luong
                    FROM public.chi_tiet_gio_hang
                    WHERE gio_hang_id = :cart_id
                      AND san_pham_id = :product_id
                    FOR UPDATE
                SQL);

                $stmt->execute([
                    'cart_id' => $cartId,
                    'product_id' => $id
                ]);
                $previous = $stmt->fetchColumn();

                //set
                if ($action === 'set' && $previous === false) {
                    throw new DomainException(
                        'Sản phẩm không có trong giỏ hàng.'
                    );
                }

                // add: Cong them so luong.
                // set: Thay the bang so luong moi.
                $nextQty = $action === 'add'
                    ? (int) ($previous === false ? 0 : $previous) + $qty
                    : $qty;

                if (
                    $nextQty > 99
                    || $nextQty > (int) $product['so_luong']
                ) {
                    throw new DomainException(
                        'Số lượng vượt quá tồn kho hoặc giới hạn 99 sản phẩm.'
                    );
                }

                // Luu chi tiet gio hang.
                $stmt = $pdo->prepare(<<<'SQL'
                    INSERT INTO public.chi_tiet_gio_hang
                        (gio_hang_id, san_pham_id, so_luong)

                    VALUES
                        (:cart_id, :product_id, :quantity)

                    ON CONFLICT (gio_hang_id, san_pham_id)

                    DO UPDATE SET
                        so_luong = EXCLUDED.so_luong
                SQL);
                $stmt->execute([
                    'cart_id' => $cartId,
                    'product_id' => $id,
                    'quantity' => $nextQty
                ]);
            }
        }

        // Hoan tat giao dich.
        $pdo->commit();

        cartSend(200, [
            'success' => true,
            'data' => cartSnapshot($pdo, $userId)
        ]);

    } catch (DomainException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        cartSend(409, [
            'success' => false,
            'message' => $e->getMessage()
        ]);

    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log((string) $e);

        cartSend(500, [
            'success' => false,
            'message' => 'Không thể xử lý giỏ hàng.'
        ]);
    }
}
