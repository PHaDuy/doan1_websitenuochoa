<?php
declare(strict_types=1);
require __DIR__ . '/../core/session.php';
require __DIR__ . '/../core/auth.php';
require __DIR__ . '/../core/csrf.php';

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

$method = $_SERVER['REQUEST_METHOD'];

$allowedMethods = [
    '/' => ['GET'],
    '/health' => ['GET'],
    '/admin' => ['GET'],
    '/csrf-test' => ['GET', 'POST']
];
if (
    isset($allowedMethods[$path]) &&
    !in_array($method, $allowedMethods[$path], true)
) {
    http_response_code(405);
    header(
        'Allow: ' . implode(', ', $allowedMethods[$path])
    );
    exit('405 - Method Not Allowed');
}

switch ($path) {
    case '/':
        header('Content-Type: text/html; charset=utf-8');
        echo '<h1>TOPAZ - Trang chủ</h1>';
        echo '<p>PHP Routing đang hoạt động!</p>';
        break;


    case '/health':
        header('Content-Type: application/json; charset=utf-8');
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            $pdo->query('SELECT 1');
            echo json_encode([
                'status' => 'ok',
                'database' => 'connected'
            ]);

        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            echo json_encode([
                'status' => 'error'
            ]);
        }
        break;
    

    case '/admin':
        header('Content-Type: text/html; charset=utf-8');
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            $admin = requireRole($pdo, 'ADMIN');
            echo '<h1>TOPAZ - Trang quan tri</h1>';
            echo '<p>Ban co quyen ADMIN.</p>';

        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            echo '<h1>500 - Loi may chu</h1>';
        }
        break;

    default:
        http_response_code(404);
        header('Content-Type: text/html; charset=utf-8');
        echo '<h1>404 - Không tìm thấy trang</h1>';
        break;
}
