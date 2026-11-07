<?php
//Xem, sửa hồ sơ và đổi mật khẩu
declare(strict_types=1);

// Lay thong tin ca nhan cua nguoi dung dang dang nhap
function handleGetProfile(PDO $pdo): void
{
    //Xac thuc nguoi dung bang Session
    $user = requireAuthenticatedUser($pdo);

    // Lay ID tu Session da duoc xac thuc
    // Chỉ truy vấn chính tài khoản đang đăng nhập
    $userId = (int) $user['id'];
    try {

        //Lấy thong tin nguoi dung
        $sql = "
            SELECT
                id,
                ho_ten,
                email,
                so_dien_thoai
            FROM public.nguoi_dung
            WHERE id = :id
              AND trang_thai = TRUE
            LIMIT 1
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'id' => $userId
        ]);
        $profile = $stmt->fetch(PDO::FETCH_ASSOC);

        //Xu ly khi khong tim thay tai khoan
        if ($profile === false) {
            http_response_code(401);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Phien dang nhap khong hop le'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        //Tra ve thong tin ca nhan
        http_response_code(200);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => true,
            'message' => 'Lay thong tin ca nhan thanh cong',
            'data' => $profile
        ], JSON_UNESCAPED_UNICODE);

    } catch (Throwable $e) {
        error_log($e->getMessage());
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'message' => 'Loi may chu'
        ], JSON_UNESCAPED_UNICODE);
    }
}

//sửa thông tin
function handleUpdateProfile(PDO $pdo): void
{
    // 1. Xac thuc nguoi dung va CSRF
    $user = requireAuthenticatedUser($pdo);
    requireValidCsrfToken();
    header('Content-Type: application/json; charset=utf-8');
    $userId = (int) $user['id'];

    // 2. Nhan du lieu tu form
    $hoTen = $_POST['ho_ten'] ?? null;
    $email = $_POST['email'] ?? '';
    $soDienThoai = $_POST['so_dien_thoai'] ?? null;

    // 3. Kiem tra kieu du lieu
    if (
        !is_string($hoTen) ||
        !is_string($email) ||
        !is_string($soDienThoai)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Du lieu khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 4. Chuan hoa du lieu
    $hoTen = trim($hoTen);
    $email = strtolower(trim($email));
    $soDienThoai = trim($soDienThoai);
    if (str_starts_with($soDienThoai, '+84')) {
        $soDienThoai = '0' . substr($soDienThoai, 3);
    }

    // Email khong bat buoc
    if ($email === '') {
        $email = null;
    }

    // 5. Kiem tra ho ten
    if (
        mb_strlen($hoTen, 'UTF-8') < 2 ||
        mb_strlen($hoTen, 'UTF-8') > 50 ||
        !preg_match(
            '/\A[\p{L}\p{M}]+(?: +[\p{L}\p{M}]+)*\z/u',
            $hoTen
        )
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Ho ten khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 6. Kiem tra email
    if (
        $email !== null &&
        (
            strlen($email) > 100 ||
            !filter_var($email, FILTER_VALIDATE_EMAIL)
        )
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Email khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 7. Kiem tra so dien thoai
    if (
        !preg_match(
            '/\A0[35789][0-9]{8}\z/',
            $soDienThoai
        )
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'So dien thoai khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 8. Cap nhat PostgreSQL
    try {
        $sql = "
            UPDATE public.nguoi_dung
            SET
                ho_ten = :ho_ten,
                email = :email,
                so_dien_thoai = :so_dien_thoai,
                ngay_cap_nhat = CURRENT_TIMESTAMP
            WHERE id = :id
              AND trang_thai = TRUE
            RETURNING id, ho_ten, email, so_dien_thoai
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'ho_ten' => $hoTen,
            'email' => $email,
            'so_dien_thoai' => $soDienThoai,
            'id' => $userId
        ]);
        $profile = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($profile === false) {
            http_response_code(401);
            echo json_encode([
                'success' => false,
                'message' => 'Tai khoan khong con hop le'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 9. Tra ket qua thanh cong
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => 'Cap nhat thong tin thanh cong',
            'data' => $profile
        ], JSON_UNESCAPED_UNICODE);
    } catch (PDOException $e) {

        // Vi pham UNIQUE: trung email hoac SDT
        if ($e->getCode() === '23505') {
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'message' => 'Email hoac SDT da ton tai'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }
        error_log($e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Loi may chu'
        ], JSON_UNESCAPED_UNICODE);
    }
}

//đổi mật khẩu. Kiểm tra mật khẩu cũ
function handleChangePassword(PDO $pdo): void
{
    // 1. Xac thuc Session va CSRF Token
    $user = requireAuthenticatedUser($pdo);
    requireValidCsrfToken();
    header('Content-Type: application/json; charset=utf-8');
    $userId = (int) $user['id'];

    // 2. Nhan du lieu
    $matKhauCu = $_POST['mat_khau_cu'] ?? null;
    $matKhauMoi = $_POST['mat_khau_moi'] ?? null;
    $xacNhanMatKhauMoi = $_POST['xac_nhan_mat_khau_moi'] ?? null;

    // 3. Kiem tra kieu du lieu
    if (
        !is_string($matKhauCu) ||
        !is_string($matKhauMoi) ||
        !is_string($xacNhanMatKhauMoi)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Du lieu khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 4. Kiem tra mat khau cu
    if (
        $matKhauCu === '' ||
        strlen($matKhauCu) > 72
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Mat khau cu khong hop le'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 5. Kiem tra do dai mat khau moi
    if (
        strlen($matKhauMoi) < 8 ||
        strlen($matKhauMoi) > 72
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Mật khẩu mới phải có từ 8 đến 72 ký tự'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 6. Kiem tra xac nhan mat khau
    if ($matKhauMoi !== $xacNhanMatKhauMoi) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Xác nhận mật khẩu không khớp'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }
    try {

        // 7. Lay password hash hien tai
        $sql = "
            SELECT mat_khau_hash
            FROM public.nguoi_dung
            WHERE id = :id
              AND trang_thai = TRUE
            LIMIT 1
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'id' => $userId
        ]);
        $matKhauHashCu = $stmt->fetchColumn();
        if ($matKhauHashCu === false) {
            http_response_code(401);
            echo json_encode([
                'success' => false,
                'message' => 'Phiên đăng nhập không hợp lệ'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 8. Xac minh mat khau cu
        if (!password_verify($matKhauCu, $matKhauHashCu)) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Mật khẩu hiện tại không đúng'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 9. Khong cho su dung lai mat khau cu
        if (password_verify($matKhauMoi, $matKhauHashCu)) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'message' => 'Mật khẩu mới phải khác mật khẩu cũ'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 10. Bam mat khau moi
        $matKhauHashMoi = password_hash(
            $matKhauMoi,
            PASSWORD_DEFAULT
        );

        // 11. Cap nhat mat khau vao PostgreSQL
        $sql = "
            UPDATE public.nguoi_dung
            SET mat_khau_hash = :mat_khau_hash_moi,
                ngay_cap_nhat = CURRENT_TIMESTAMP
            WHERE id = :id
              AND trang_thai = TRUE
              AND mat_khau_hash = :mat_khau_hash_cu
            RETURNING id
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'mat_khau_hash_moi' => $matKhauHashMoi,
            'mat_khau_hash_cu' => $matKhauHashCu,
            'id' => $userId
        ]);
        if ($stmt->fetchColumn() === false) {
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'message' => 'Thông tin tài khoản đã thay đổi, vui lòng thử lại'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 12. Tra ket qua thanh cong
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => 'Đổi mật khẩu thành công'
        ], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        error_log($e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Lỗi máy chủ'
        ], JSON_UNESCAPED_UNICODE);
    }
}


