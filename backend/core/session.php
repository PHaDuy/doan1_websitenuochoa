<?php
//Khởi tạo và cấu hình PHP Session. nhận biết request thuộc cùng một phiên người dùng.
//Mở phiên làm việc, đặt tên cookie TOPAZSESSID, bật httponly (JavaScript không đọc được cookie).
declare(strict_types=1);

if (session_status() !== PHP_SESSION_ACTIVE) {

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_name('TOPAZSESSID');

    $isHttps = !empty($_SERVER['HTTPS'])
        && $_SERVER['HTTPS'] !== 'off';

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();
}