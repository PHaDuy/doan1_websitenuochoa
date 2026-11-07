<?php
//Tiếp nhận URL ở PHP development server, phục vụ tài nguyên tĩnh hợp lệ hoặc chuyển yêu cầu sang index.php.
declare(strict_types=1);

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$publicDir = realpath(__DIR__);
$file = realpath(__DIR__ . $path);
$extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));

$allowedStatic = [
    'css',
    'js',
    'png',
    'jpg',
    'jpeg',
    'webp',
    'svg',
    'ico'
];
if (
    $file !== false &&
    str_starts_with($file, $publicDir . DIRECTORY_SEPARATOR) &&
    is_file($file) &&
    in_array($extension, $allowedStatic, true)
) {
    return false;
}

// Phuc vu cac file giao dien Customer qua PHP local server.
$customerPrefix = '/frontend/customer/';
if (str_starts_with($path, $customerPrefix)) {
    $customerRoot = realpath(__DIR__ . '/../../frontend/customer');
    $relativePath = rawurldecode(substr($path, strlen($customerPrefix)));
    $customerFile = $customerRoot === false
        ? false
        : realpath($customerRoot . '/' . $relativePath);
    $extension = strtolower(pathinfo($customerFile ?: '', PATHINFO_EXTENSION));
    $mimeTypes = [
        'html' => 'text/html; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'js' => 'text/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
        'svg' => 'image/svg+xml',
        'ico' => 'image/x-icon',
        'woff' => 'font/woff',
        'woff2' => 'font/woff2'
    ];

    if (
        $customerRoot !== false &&
        $customerFile !== false &&
        str_starts_with($customerFile, $customerRoot . DIRECTORY_SEPARATOR) &&
        is_file($customerFile) &&
        isset($mimeTypes[$extension])
    ) {
        header('Content-Type: ' . $mimeTypes[$extension]);
        header('X-Content-Type-Options: nosniff');
        readfile($customerFile);
        exit;
    }
    http_response_code(404);
    exit('404 - Khong tim thay tai nguyen');
}


// danh sách phuc vu CSS va JavaScript cua giao dien Admin.
$adminAssets = [
    //css trang chủ admin
    '/frontend/admin/css/admin.css' => [
        'file' => __DIR__ . '/../../frontend/admin/css/admin.css',
        'mime' => 'text/css; charset=utf-8'
    ],

    //js trang chủ admin
    '/frontend/admin/js/admin.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/admin.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],

    // css quản lý sản phẩm
    '/frontend/admin/css/products.css' => [
    'file' => __DIR__ . '/../../frontend/admin/css/products.css',
    'mime' => 'text/css; charset=utf-8'
    ],
    
    //js quản lý san phẩm
    '/frontend/admin/js/products.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/products.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],

    //css quản lý thương hiệu
    '/frontend/admin/css/brands.css' => [
        'file' => __DIR__ . '/../../frontend/admin/css/brands.css',
        'mime' => 'text/css; charset=utf-8'
    ],

    //js quản lý thương hiệu
    '/frontend/admin/js/brands.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/brands.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],

    // CSS QUAN LY NHOM HUONG
    '/frontend/admin/css/groups.css' => [
        'file' => __DIR__ . '/../../frontend/admin/css/groups.css',
        'mime' => 'text/css; charset=utf-8'
    ],

    // JAVASCRIPT QUAN LY NHOM HUONG
    '/frontend/admin/js/groups.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/groups.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],

    // CSS QUAN LY TAI KHOAN VA DON HANG
    '/frontend/admin/css/management.css' => [
        'file' => __DIR__ . '/../../frontend/admin/css/management.css',
        'mime' => 'text/css; charset=utf-8'
    ],

    // JAVASCRIPT QUAN LY TAI KHOAN VA DON HANG
    '/frontend/admin/js/management.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/management.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],
    
    //css trang thống kê dashboard
    '/frontend/admin/css/dashboard.css' => [
    'file' => __DIR__ . '/../../frontend/admin/css/dashboard.css',
    'mime' => 'text/css; charset=utf-8'
    ],

    //js trang thống kê dashboard
    '/frontend/admin/js/dashboard.js' => [
        'file' => __DIR__ . '/../../frontend/admin/js/dashboard.js',
        'mime' => 'text/javascript; charset=utf-8'
    ],
];

//nếu url nằm trong danh sách trên thì trả file
if (isset($adminAssets[$path])) {
    $asset = $adminAssets[$path];
    $file = realpath($asset['file']);
    if ($file === false || !is_file($file)) {
        http_response_code(404);
        exit('404 - Khong tim thay tai nguyen');
    }
    header('Content-Type: ' . $asset['mime']);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    readfile($file);
    exit;
}

require __DIR__ . '/index.php';
