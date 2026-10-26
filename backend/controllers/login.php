<?php
//Tìm tài khoản, xác minh mật khẩu, tạo phiên đăng nhập
declare(strict_types=1);

function handleLogin(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');

    // 1. Kiem tra CSRF Token
    requireValidCsrfToken();

    // 2. Nhan du lieu dang nhap
    $taiKhoan = $_POST['tai_khoan'] ?? null;
    $matKhau = $_POST['mat_khau'] ?? null;

    // 3. Kiem tra kieu du lieu
    if (
        !is_string($taiKhoan) ||
        !is_string($matKhau)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Dữ liệu không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 4. Chuan hoa thong tin dang nhap
    $taiKhoan = strtolower(trim($taiKhoan));

    // Chuyen so dien thoai +84 thanh 0
    if (str_starts_with($taiKhoan, '+84')) {
        $taiKhoan = '0' . substr($taiKhoan, 3);
    }

    // 5. Kiem tra du lieu rong va gioi han do dai
    if (
        $taiKhoan === '' ||
        $matKhau === '' ||
        strlen($taiKhoan) > 100 ||
        strlen($matKhau) > 72
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Thông tin đăng nhập không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 6. Xac dinh dang nhap bang email hay SDT
    if (filter_var($taiKhoan, FILTER_VALIDATE_EMAIL)) {
        $cotTimKiem = 'email';
    } elseif (
        preg_match('/\A0[35789][0-9]{8}\z/', $taiKhoan)
    ) {
        $cotTimKiem = 'so_dien_thoai';
    } else {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Email hoặc số điện thoại không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    // 7. Tim va xac thuc tai khoan
    try {
        $sql = "
            SELECT
                id,
                mat_khau_hash,
                vai_tro
            FROM public.nguoi_dung
            WHERE {$cotTimKiem} = :tai_khoan
              AND trang_thai = TRUE
            LIMIT 1
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            'tai_khoan' => $taiKhoan
        ]);
        $nguoiDung = $stmt->fetch(PDO::FETCH_ASSOC);

        // 8. Kiem tra mat khau
        if (
            $nguoiDung === false ||
            !password_verify(
                $matKhau,
                $nguoiDung['mat_khau_hash']
            )
        ) {
            http_response_code(401);
            echo json_encode([
                'success' => false,
                'message' => 'Tài khoản hoặc mật khẩu không đúng'
            ], JSON_UNESCAPED_UNICODE);
            return;
        }

        // 9. Tao lai Session ID sau khi dang nhap
        if (!session_regenerate_id(true)) {
            throw new RuntimeException(
                'Khong the tao lai Session ID'
            );
        }

        // 10. Luu ID nguoi dung vao Session
        $_SESSION['user_id'] = (int) $nguoiDung['id'];

        // 11. Tra ket qua dang nhap
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => 'Đăng nhập thành công',
            'user_id' => (int) $nguoiDung['id'],
            'vai_tro' => $nguoiDung['vai_tro']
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
