<?php
//Hủy dữ liệu phiên và cookie đăng nhập
declare(strict_types=1);

function handleLogout(): void
{
    header('Content-Type: application/json; charset=utf-8');

    //Kiem tra CSRF Token
    requireValidCsrfToken();

    //Xoa toan bo du lieu Session
    $_SESSION = [];

    //Xoa cookie Session tren trinh duyet
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 3600,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax'
        ]);
    }

    //Huy Session tren may chu
    if (!session_destroy()) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Không thể hoàn tất đăng xuất'
        ], JSON_UNESCAPED_UNICODE);
        return;
    }

    //Tra ket qua thanh cong
    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Đăng xuất thành công'
    ], JSON_UNESCAPED_UNICODE);
}
