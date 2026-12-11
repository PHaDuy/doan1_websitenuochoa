<?php

declare(strict_types=1);
//Tạo và xác thực CSRF Token.
//Tao va lay CSRF Token cua phien hien tai
//tạo mã ngẫu nhiên và lưu trong session nhận yêu cầu thay đổi dữ liệu thì so mã gửi lên, sai thì trả 403
function csrfToken(): string
{
    if (
        !isset($_SESSION['csrf_token']) ||
        !is_string($_SESSION['csrf_token'])
    ) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

// Kiem tra CSRF Token khi nhan yeu cau, Sai thì dừng với lỗi 403
function requireValidCsrfToken(): void
{
    $expected = $_SESSION['csrf_token'] ?? null;
    $received = $_POST['_csrf']
        ?? $_SERVER['HTTP_X_CSRF_TOKEN']
        ?? null;
    if (
        !is_string($expected) ||
        !is_string($received) ||
        !hash_equals($expected, $received)
    ) {
        http_response_code(403);
        exit('403 - CSRF Token khong hop le');
    }
}
