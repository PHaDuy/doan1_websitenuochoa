<?php
//Kiểm tra dữ liệu, băm mật khẩu, thêm tài khoản
declare(strict_types=1);

function handleRegister(PDO $pdo): void
{
    header('Content-Type: application/json; charset=utf-8');

    //Kiem tra CSRF Token
    requireValidCsrfToken();

    //Nhan du lieu tu form dang ky
    $hoTen = $_POST['ho_ten'] ?? null;
    $soDienThoai = $_POST['so_dien_thoai'] ?? null;
    $email = $_POST['email'] ?? '';
    $matKhau = $_POST['mat_khau'] ?? null;
    //Kiem tra kieu du lieu
    if (
        !is_string($hoTen) ||
        !is_string($email) ||
        !is_string($soDienThoai) ||
        !is_string($matKhau)
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Dữ liệu không hợp lệ'
        ]);
        return;
    }

    //Chuan hoa du lieu
    $hoTen = trim($hoTen);
    $soDienThoai = trim($soDienThoai);
    $email = strtolower(trim($email));
    // Chuyen +84 thanh 0
    if (str_starts_with($soDienThoai, '+84')) {
        $soDienThoai = '0' . substr($soDienThoai, 3);
    }
    // Email rong duoc luu thanh NULL
    if ($email === '') {
        $email = null;
    }

    //Kiem tra dinh dang ho ten
    if ($hoTen === '' || mb_strlen($hoTen, 'UTF-8') > 50) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Họ tên phải có từ 1 đến 50 ký tự'
        ]);
        return;
    }

    //Kiem tra dinh dang email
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
            'message' => 'Email không hợp lệ'
        ]);
        return;
    }

    //Kiem tra so dien thoai
    if (
        !preg_match(
            '/\A0[35789][0-9]{8}\z/',
            $soDienThoai
        )
    ) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Số điện thoại không hợp lệ'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    //Kiem tra dinh dang & băm mat khau
    if (strlen($matKhau) < 8 || strlen($matKhau) > 72) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'message' => 'Mật khẩu phải có từ 8 đến 72 byte'
        ]);
        return;
    }   
    try {
        // Bam mat khau
        $matKhauHash = password_hash(
            $matKhau,
            PASSWORD_DEFAULT
        );

        //Luu tai khoan vao PostgreSQL
            $sql = "
                INSERT INTO public.nguoi_dung
                    (ho_ten, so_dien_thoai, email, mat_khau_hash)
                VALUES
                    (:ho_ten, :so_dien_thoai, :email, :mat_khau_hash)
                RETURNING id
            ";

            $stmt = $pdo->prepare($sql);

            $stmt->execute([
                'ho_ten' => $hoTen,
                'so_dien_thoai' => $soDienThoai,
                'email' => $email,
                'mat_khau_hash' => $matKhauHash
            ]);

            $userId = (int) $stmt->fetchColumn();

            http_response_code(201);

            echo json_encode([
                'success' => true,
                'message' => 'Đăng ký thành công',
                'user_id' => $userId
            ], JSON_UNESCAPED_UNICODE);

        } catch (PDOException $e) {
            //nếu trùng email hoặc SĐT (mã lỗi 23505) thì trả 409
            if ($e->getCode() === '23505') {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'message' => 'Số điện thoại hoặc email đã tồn tại'
                ], JSON_UNESCAPED_UNICODE);
                return;
            }

            error_log($e->getMessage());

            http_response_code(500);

            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ]);

        } catch (Throwable $e) {

            error_log($e->getMessage());

            http_response_code(500);

            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
}
