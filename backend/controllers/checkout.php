<?php
declare(strict_types=1);

// TOPAZ PERFUMES - XU LY THANH TOAN COD
// 1. TRA KET QUA JSON CHO FRONTEND
function checkoutJson(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
}


// 2. XU LY TRANG THANH TOAN
function handleCheckout(PDO $pdo): void
{
    // Lay tai khoan tu Session.
    $user = requireAuthenticatedUser($pdo);
    $userId = (int) $user['id'];
    // GET: LAY GIO HANG VA THONG TIN NGUOI DUNG
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {

        $stmt = $pdo->prepare(
            'SELECT ho_ten, so_dien_thoai, email, dia_chi
            FROM public.nguoi_dung
            WHERE id = :id
            LIMIT 1'
        );

        $stmt->execute(['id' => $userId]);
        $profile = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$profile) {
            checkoutJson(401, [
                'success' => false,
                'message' => 'Phiên đăng nhập không hợp lệ.'
            ]);
            return;
        }

        // Token duy nhat cua lan dat hang.
        // Chi tao token moi khi chua co.
        if (!isset($_SESSION['checkout_nonce'])) {
            $_SESSION['checkout_nonce'] =
                bin2hex(random_bytes(24));
        }

        // XAC DINH GIO HANG THANH TOAN MAC DINH
        $checkoutCart = cartSnapshot($pdo, $userId);

        // NEU KHACH CHON MUA NGAY
        if (isset($_GET['buy_now'])) {

            $productId = filter_var(
                $_GET['buy_now'],
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            $quantity = filter_var(
                $_GET['quantity'] ?? '1',
                FILTER_VALIDATE_INT,
                ['options' => [
                    'min_range' => 1,
                    'max_range' => 99
                ]]
            );

            if ($productId === false || $quantity === false) {
                checkoutJson(422, [
                    'success' => false,
                    'message' => 'Sản phẩm hoặc số lượng không hợp lệ.'
                ]);
                return;
            }

            // Lay san pham that tu PostgreSQL.
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT
                    sp.id,
                    sp.ten_san_pham AS name,
                    sp.dung_tich_ml AS size,
                    sp.gia_ban AS price,
                    sp.so_luong AS stock,
                    CASE
                        WHEN sp.dang_kinh_doanh THEN 1
                        ELSE 0
                    END AS active,
                    th.ten_thuong_hieu AS brand
                FROM public.san_pham sp
                JOIN public.thuong_hieu th
                    ON th.id = sp.thuong_hieu_id
                WHERE sp.id = :id
                LIMIT 1
            SQL);

            $stmt->execute(['id' => $productId]);
            $item = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$item) {
                checkoutJson(404, [
                    'success' => false,
                    'message' => 'Không tìm thấy sản phẩm.'
                ]);
                return;
            }

            $price = (int) $item['price'];
            $stock = (int) $item['stock'];

            $available =
                (int) $item['active'] === 1 &&
                $stock >= $quantity;

            // Snapshot chi chua san pham duoc mua ngay.
            $checkoutCart = [
                'items' => [[
                    'id' => (int) $item['id'],
                    'name' => $item['name'],
                    'brand' => $item['brand'],
                    'size' => (int) $item['size'],
                    'price' => $price,
                    'stock' => $stock,
                    'quantity' => $quantity,
                    'image' => '',
                    'available' => $available,
                    'line_total' => $price * $quantity
                ]],
                'count' => $quantity,
                'subtotal' => $price * $quantity
            ];

            // Luu lua chon tren server.
            // Khong tin product_id do client gui khi POST.
            $_SESSION['checkout_direct'] = [
                'product_id' => $productId,
                'quantity' => $quantity,
                'nonce' => $_SESSION['checkout_nonce']
            ];

        } else {

            // Thanh toan gio hang binh thuong.
            unset($_SESSION['checkout_direct']);
        }
        checkoutJson(200, [
            'success' => true,
            'data' => [
                'profile' => $profile,
                'cart' => $checkoutCart,
                'checkout_nonce' => $_SESSION['checkout_nonce'],
                'shipping_fee' => 30000
            ]
        ]);
        return;
    }

    // POST: KHACH HANG XAC NHAN DAT HANG
    // 3. KIEM TRA CSRF TOKEN
    requireValidCsrfToken();
    $payload = json_decode(
        file_get_contents('php://input') ?: '',
        true
    );
    if (!is_array($payload)) {
        checkoutJson(422, [
            'success' => false,
            'message' => 'Dữ liệu đặt hàng không hợp lệ.'
        ]);
        return;
    }

    // 4. LAY DU LIEU TU FORM
    $name = isset($payload['name'])
        && is_string($payload['name'])
        ? trim($payload['name']) : '';

    $phone = isset($payload['phone'])
        && is_string($payload['phone'])
        ? trim($payload['phone']) : '';

    // DIA CHI CHI TIET
    $street = isset($payload['street']) &&
        is_string($payload['street'])
        ? trim($payload['street']) : '';

    // MA TINH THANH
    $provinceCode = isset($payload['province_code']) &&
        is_string($payload['province_code'])
        ? trim($payload['province_code']) : '';

    // MA PHUONG XA
    $wardCode = isset($payload['ward_code']) &&
        is_string($payload['ward_code'])
        ? trim($payload['ward_code']) : '';

    // EMAIL KHONG BAT BUOC
    $email = isset($payload['email']) &&
        is_string($payload['email'])
        ? strtolower(trim($payload['email'])) : '';

    // CHUAN HOA KHOANG TRANG
    $name = preg_replace('/\s+/u', ' ', $name);
    $street = preg_replace('/\s+/u', ' ', $street);

    $note = isset($payload['note'])
        && is_string($payload['note'])
        ? trim($payload['note']) : '';

    $nonce = $payload['checkout_nonce'] ?? null;
    $expectedTotal = $payload['expected_total'] ?? null;
    $method = $payload['payment_method'] ?? null;

    // 5. kiểm tra thông tin người nhận
    $namePattern =
        '/^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/uD';

    $streetPattern =
        '/^[\p{L}\p{M}\p{N}]+(?: [\p{L}\p{M}\p{N}]+)*$/uD';

    if (
        mb_strlen($name, 'UTF-8') < 2 ||
        mb_strlen($name, 'UTF-8') > 50 ||
        !preg_match($namePattern, $name) ||
        !preg_match('/^0[0-9]{9,11}$/D', $phone) ||
        mb_strlen($street, 'UTF-8') < 5 ||
        mb_strlen($street, 'UTF-8') > 200 ||
        !preg_match($streetPattern, $street) ||
        !preg_match('/\p{L}/u', $street) ||
        !preg_match('/^[0-9]{2}$/D', $provinceCode) ||
        !preg_match('/^[0-9]{5}$/D', $wardCode) ||
        (
            $email !== '' &&
            (
                strlen($email) > 100 ||
                !filter_var($email, FILTER_VALIDATE_EMAIL)
            )
        ) ||
        mb_strlen($note, 'UTF-8') > 500 ||
        $method !== 'COD' ||
        !is_int($expectedTotal) ||
        $expectedTotal < 0
    ) {
        checkoutJson(422, [
            'success' => false,
            'message' => 'Thông tin người nhận không hợp lệ. Vui lòng kiểm tra lại.'
        ]);
        return;
    }

    // 5.1. KIEM TRA MA DIA GIOI HANH CHINH
    //đối chiếu mã tỉnh/phường với vn-addresses.json
    $dataFile = dirname(__DIR__, 2)
        . '/frontend/customer/data/vn-addresses.json';
    $rawData = @file_get_contents($dataFile);
    if ($rawData === false) {
        checkoutJson(503, [
            'success' => false,
            'message' => 'Hệ thống địa chỉ đang tạm thời không khả dụng.'
        ]);
        return;
    }

    $geoData = json_decode($rawData, true);

    if (
        !is_array($geoData) ||
        !isset($geoData['provinces'], $geoData['wards']) ||
        !is_array($geoData['provinces']) ||
        !is_array($geoData['wards'])
    ) {
        checkoutJson(503, [
            'success' => false,
            'message' => 'Dữ liệu địa giới hành chính bị lỗi.'
        ]);
        return;
    }

    $province = null;
    $ward = null;

    // Tim tinh/thanh theo ma.
    foreach ($geoData['provinces'] as $item) {
        if (($item['id'] ?? '') === $provinceCode) {
            $province = $item;
            break;
        }
    }

    // Tim xa/phuong, phai thuoc dung tinh/thanh.
    foreach ($geoData['wards'] as $item) {
        if (
            ($item['id'] ?? '') === $wardCode &&
            ($item['pid'] ?? '') === $provinceCode
        ) {
            $ward = $item;
            break;
        }
    }

    if (
        $province === null ||
        $ward === null ||
        !is_string($province['name'] ?? null) ||
        !is_string($ward['name'] ?? null)
    ) {
        checkoutJson(422, [
            'success' => false,
            'message' => 'Tỉnh/thành hoặc phường/xã không hợp lệ.'
        ]);
        return;
    }

    // Ghep dia chi day du o Backend.
    // Khong tin vao chuoi dia chi do Frontend tu gui.
    $address = implode(', ', [
        $street,
        $ward['name'],
        $province['name']
    ]);
    if (mb_strlen($address, 'UTF-8') > 500) {
        checkoutJson(422, [
            'success' => false,
            'message' => 'Địa chỉ giao hàng quá dài.'
        ]);
        return;
    }

    // 6. CHONG GUI LAI DON HANG DA XU LY
    if (
        !is_string($nonce) ||
        !isset($_SESSION['checkout_nonce']) ||
        !hash_equals($_SESSION['checkout_nonce'], $nonce)
    ) {
        checkoutJson(409, [
            'success' => false,
            'message' => 'Yêu cầu đặt hàng đã hết hạn hoặc đã được xử lý. Tải lại trang để kiểm tra.'
        ]);
        return;
    }
    try {

        // 7. BAT DAU TRANSACTION
        $pdo->beginTransaction();

        // MUA NGAY VA THANH TOAN GIO DUNG CHUNG
        // QUY TRINH KIEM TRA GIA VA TRU TON KHO.

        $cartId = null;
        $direct = $_SESSION['checkout_direct'] ?? null;

        if ($direct !== null) {

            // Xac nhan lua chon mua ngay thuoc dung lan checkout.
            if (
                !is_array($direct) ||
                ($direct['nonce'] ?? null) !== $nonce ||
                !isset($direct['product_id'], $direct['quantity']) ||
                !is_int($direct['product_id']) ||
                !is_int($direct['quantity']) ||
                $direct['product_id'] < 1 ||
                $direct['quantity'] < 1 ||
                $direct['quantity'] > 99
            ) {
                throw new DomainException(
                    'Phiên mua ngay không hợp lệ. Vui lòng tải lại trang.'
                );
            }

            // Chi dat san pham da chon.
            $cartItems = [[
                'san_pham_id' => $direct['product_id'],
                'so_luong' => $direct['quantity']
            ]];
        } else {

            // LUONG THANH TOAN GIO HANG CU.

            // Khoa gio hang cua nguoi dung.
            $stmt = $pdo->prepare(
                'SELECT id
                FROM public.gio_hang
                WHERE nguoi_dung_id = :id
                FOR UPDATE'
            );

            $stmt->execute(['id' => $userId]);
            $cartId = $stmt->fetchColumn();

            if ($cartId === false) {
                throw new DomainException(
                    'Giỏ hàng đang trống.'
                );
            }

            // Khoa chi tiet gio hang.
            $stmt = $pdo->prepare(
                'SELECT san_pham_id, so_luong
                FROM public.chi_tiet_gio_hang
                WHERE gio_hang_id = :cart_id
                ORDER BY san_pham_id ASC
                FOR UPDATE'
            );

            $stmt->execute(['cart_id' => $cartId]);
            $cartItems = $stmt->fetchAll(PDO::FETCH_ASSOC);
            if (!$cartItems) {
                throw new DomainException(
                    'Giỏ hàng đang trống.'
                );
            }
        }

        // 8. KIEM TRA GIA BAN VA TON KHO THUC TE
        $getProduct = $pdo->prepare(
            'SELECT
                id,
                ten_san_pham,
                dung_tich_ml,
                gia_ban,
                so_luong,
                dang_kinh_doanh
             FROM public.san_pham
             WHERE id = :id
             FOR UPDATE'
        );

        $lines = [];
        $total = 0;

        foreach ($cartItems as $item) {

            $productId = (int) $item['san_pham_id'];
            $qty = (int) $item['so_luong'];

            $getProduct->execute([
                'id' => $productId
            ]);

            $product = $getProduct->fetch(PDO::FETCH_ASSOC);

            // San pham phai ton tai va dang kinh doanh.
            if (
                !$product ||
                in_array(
                    $product['dang_kinh_doanh'],
                    [false, 'f', '0', 0],
                    true
                )
            ) {
                throw new DomainException(
                    'Có sản phẩm đã ngừng kinh doanh.'
                );
            }

            // Khong duoc mua qua ton kho.
            if (
                $qty < 1 ||
                $qty > 99 ||
                (int) $product['so_luong'] < $qty
            ) {
                throw new DomainException(
                    'Có sản phẩm không đủ số lượng tồn kho.'
                );
            }

            // TOPAZ dang ban theo don vi VND nguyen.
            // Khong am tham lam tron gia co phan le.
            $priceString = (string) $product['gia_ban'];
            if (!preg_match('/^\d+(?:\.0+)?$/D', $priceString)) {
                throw new RuntimeException(
                    'Giá sản phẩm phải là số nguyên VND.'
                );
            }

            $price = (int) $priceString;
            $lineTotal = $price * $qty;
            $total += $lineTotal;

            // Luu gia va thong tin tai thoi diem dat hang.
            $lines[] = [
                'product_id' => $productId,
                'name' => $product['ten_san_pham'],
                'size' => (int) $product['dung_tich_ml'],
                'price' => $price,
                'quantity' => $qty,
                'total' => $lineTotal
            ];
        }

        // Gia thay doi yeu cau khach xem lai.
        // Phi giao hang co dinh, khong phu thuoc dia chi.
        $shippingFee = 30000;

        // Tong tien cuoi cung phai tra khi nhan hang.
        $grandTotal = $total + $shippingFee;

        // So sanh voi so tien khach da xac nhan.
        if ($grandTotal !== $expectedTotal) {
            throw new DomainException(
                'Giá đã thay đổi. Vui lòng tải lại trang để xác nhận tổng tiền mới.'
            );
        }

        // 9. TAO DON HANG MOI
        // Ma don ngau nhien, khong trung voi ID tu tang.
        $code = 'TPZ'
            . date('ymd')
            . strtoupper(bin2hex(random_bytes(8)));
        
        // 9. TAO DON HANG VA LUU THONG TIN NHAN HANG
        $create = $pdo->prepare(<<<'SQL'
            INSERT INTO public.don_hang (
                nguoi_dung_id,
                ma_don_hang,
                ten_nguoi_nhan,
                so_dien_thoai_nhan,
                email_nguoi_nhan,
                ma_tinh_thanh,
                ma_phuong_xa,
                dia_chi_giao,
                ghi_chu,
                phuong_thuc_thanh_toan,
                phi_van_chuyen,
                tong_tien,
                trang_thai
            )
            VALUES (
                :user_id,
                :code,
                :name,
                :phone,
                :email,
                :province,
                :ward,
                :address,
                :note,
                'COD',
                :shipping_fee,
                :total,
                'DANG_XU_LY'
            )
            RETURNING id
        SQL);

        $create->execute([
            'user_id' => $userId,
            'code' => $code,
            'name' => $name,
            'phone' => $phone,
            'email' => $email === '' ? null : $email,
            'province' => $provinceCode,
            'ward' => $wardCode,
            'address' => $address,
            'note' => $note === '' ? null : $note,
            'shipping_fee' => $shippingFee,
            'total' => $grandTotal
        ]);

        $orderId = (int) $create->fetchColumn();

        // 10. CHUAN BI SQL CHI TIET DON VA TRU TON KHO
        $detail = $pdo->prepare(<<<'SQL'
            INSERT INTO public.chi_tiet_don_hang
                (
                    don_hang_id,
                    san_pham_id,
                    ten_san_pham,
                    dung_tich_ml,
                    don_gia,
                    so_luong,
                    thanh_tien
                )
            VALUES
                (
                    :order_id,
                    :product_id,
                    :name,
                    :size,
                    :price,
                    :qty,
                    :line_total
                )
        SQL);

        // Cap nhat ton kho co dieu kien.
        // Dung hai ten tham so khac nhau cho cung so luong
        // vi PDO dang tat emulate prepares.
        $decrease = $pdo->prepare(<<<'SQL'
            UPDATE public.san_pham
            SET so_luong = so_luong - :deduct_qty,
                ngay_cap_nhat = CURRENT_TIMESTAMP
            WHERE id = :id
              AND so_luong >= :stock_qty
              AND dang_kinh_doanh = TRUE
            RETURNING id
        SQL);

        // 11. LUU CHI TIET VA TRU TON KHO
        foreach ($lines as $line) {
            $decrease->execute([
                'deduct_qty' => $line['quantity'],
                'stock_qty' => $line['quantity'],
                'id' => $line['product_id']
            ]);

            if ($decrease->fetchColumn() === false) {
                throw new DomainException(
                    'Sản phẩm vừa hết hàng. Vui lòng kiểm tra lại.'
                );
            }

            $detail->execute([
                'order_id' => $orderId,
                'product_id' => $line['product_id'],
                'name' => $line['name'],
                'size' => $line['size'],
                'price' => $line['price'],
                'qty' => $line['quantity'],
                'line_total' => $line['total']
            ]);
        }

        // 12. LUU LICH SU TRANG THAI
        $history = $pdo->prepare(<<<'SQL'
            INSERT INTO public.lich_su_trang_thai_don_hang
                (
                    don_hang_id,
                    nguoi_thay_doi_id,
                    trang_thai_cu,
                    trang_thai_moi,
                    ghi_chu
                )
            VALUES
                (
                    :order_id,
                    :user_id,
                    NULL,
                    'DANG_XU_LY',
                    :note
                )
        SQL);

        $history->execute([
            'order_id' => $orderId,
            'user_id' => $userId,
            'note' => 'Đặt hàng mới - COD'
        ]);

        // CHI XOA GIO KHI THANH TOAN TOAN BO GIO HANG
        if ($direct === null && $cartId !== null) {
            $clear = $pdo->prepare(
                'DELETE FROM public.chi_tiet_gio_hang
                WHERE gio_hang_id = :cart_id'
            );
            $clear->execute([
                'cart_id' => $cartId
            ]);
        }

        // 14. COMMIT - XAC NHAN GIAO DICH
        $pdo->commit();

        // Hoan tat checkout va xoa lua chon tam thoi.
        unset(
            $_SESSION['checkout_nonce'],
            $_SESSION['checkout_direct']
        );

        checkoutJson(201, [
            'success' => true,
            'message' => 'Đặt hàng thành công.',
            'data' => [
                'order_id' => $orderId,
                'order_code' => $code,
                'shipping_fee' => $shippingFee,
                'total' => $grandTotal,
                'status' => 'DANG_XU_LY',
                'payment_method' => 'COD'
            ]
        ]);

    } catch (DomainException $e) {

        // Loi nghiep vu: het hang, doi gia, gio trong.
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        checkoutJson(409, [
            'success' => false,
            'message' => $e->getMessage()
        ]);

    } catch (Throwable $e) {

        // Loi he thong: rollback toan bo.
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log((string) $e);

        checkoutJson(500, [
            'success' => false,
            'message' => 'Không thể tạo đơn hàng.'
        ]);
    }
}
