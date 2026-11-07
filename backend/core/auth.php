<?php

declare(strict_types=1);

// Kiem tra nguoi dung da dang nhap va tai khoan con hoat dong
//chưa đăng nhập hoặc tài khoản bị khóa thì dừng với lỗi 401
function requireAuthenticatedUser(PDO $pdo): array
{
    $userId = $_SESSION['user_id'] ?? null;
    if (!is_int($userId) || $userId <= 0) {
        http_response_code(401);
        exit('401 - Vui long dang nhap');
    }
    $sql = "
        SELECT id, vai_tro
        FROM public.nguoi_dung
        WHERE id = :id
          AND trang_thai = TRUE
    ";

    $stmt = $pdo->prepare($sql);

    $stmt->bindValue(':id', $userId, PDO::PARAM_INT);

    $stmt->execute();

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($user === false) {
        unset($_SESSION['user_id']);

        http_response_code(401);
        exit('401 - Phien dang nhap khong hop le');
    }
    return $user;
}

// Kiem tra vai tro cua nguoi dung
//sai vai trò (không phải ADMIN) thì lỗi 403
function requireRole(PDO $pdo, string $requiredRole): array
{
    $user = requireAuthenticatedUser($pdo);
    if ($user['vai_tro'] !== $requiredRole) {
        http_response_code(403);
        exit('403 - Ban khong co quyen truy cap');
    }
    return $user;
}
