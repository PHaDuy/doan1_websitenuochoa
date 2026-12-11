<?php
//Nạp session, auth, csrf và tất cả controller
declare(strict_types=1);
require __DIR__ . '/../core/session.php';
require __DIR__ . '/../core/auth.php';
require __DIR__ . '/../core/csrf.php';
require_once __DIR__ . '/../controllers/register.php';
require_once __DIR__ . '/../controllers/login.php';
require_once __DIR__ . '/../controllers/logout.php';
require_once __DIR__ . '/../controllers/profile.php';
require_once __DIR__ . '/../controllers/admin_users.php';
require_once __DIR__ . '/../controllers/admin_orders.php';
require_once __DIR__ . '/../controllers/admin_products.php';
require_once __DIR__ . '/../controllers/public_products.php';
require_once __DIR__ . '/../core/product_catalog.php';
require_once __DIR__ . '/../controllers/cart.php';
require_once __DIR__ . '/../controllers/checkout.php';
require_once __DIR__ . '/../controllers/orders.php';
require_once __DIR__ . '/../controllers/admin_brands.php';
require_once __DIR__ . '/../controllers/admin_groups.php';
require_once __DIR__ . '/../controllers/dashboard.php';

//Lấy URL ($path) và phương thức ($method)
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$method = $_SERVER['REQUEST_METHOD'];

// ---API---
$allowedMethods = [
    //trang chủ
    '/' => ['GET'],

    // Lấy mã CSRF Token
    '/csrf-token' => ['GET'],

    // Kiểm tra trạng thái đăng nhập và xác thực người dùng
    '/auth-status' => ['GET'],

    // Kiểm tra tình trạng hoạt động của hệ thống 
    '/health' => ['GET'],

    //trang quản trị
    '/admin' => ['GET'],

    // Lấy dữ liệu thống kê tổng quan dashboard cho trang quản trị
    '/admin/dashboard/stats' => ['GET'],

    // Lấy dữ liệu biểu mẫu phục vụ thêm hoặc chỉnh sửa sản phẩm
    '/admin/product-form' => ['GET'],

    // Đăng ký tài khoản khách hàng
    '/register' => ['POST'],

    //đăng nhập
    '/login' => ['POST'],
    //đăng xuất
    '/logout' => ['POST'],

    // Lấy thông tin hồ sơ cá nhân của người dùng
    '/profile' => ['GET'],

    // Cập nhật thông tin hồ sơ cá nhân
    '/profile/update' => ['POST'],

    //thay đổi mật khẩu tk
    '/profile/change-password' => ['POST'],

    // Lấy danh sách tài khoản người dùng
    '/admin/users' => ['GET'],

    // Lấy thông tin chi tiết một tài khoản
    '/admin/users/detail' => ['GET'],

    // Cập nhật trạng thái tài khoản người dùng
    '/admin/users/status' => ['POST'],

    // Lấy danh sách thương hiệu
    '/admin/brands/list' => ['GET'],

    // Thêm mới hoặc cập nhật thông tin thương hiệu
    '/admin/brands/save' => ['POST'],

    // Cập nhật trạng thái hoạt động của thương hiệu
    '/admin/brands/status' => ['POST'],

    // Lấy danh sách nhóm hướng
    '/admin/groups/list' => ['GET'],

    // Thêm mới hoặc cập nhật thông tin nhóm hương
    '/admin/groups/save' => ['POST'],

    // Xóa nhóm hương
    '/admin/groups/delete' => ['POST'],

    '/admin/products/list' => ['GET'],

    //lấy danh sách sp
    //'/api/products' => ['GET'],

    //Lấy danh sách sản phẩm phục vụ trang danh mục
    '/api/catalog-products' => ['GET'],

    // Lấy danh sách tùy chọn danh mục sản phẩm
    '/api/catalog-options' => ['GET'],

    // Lấy danh sách sản phẩm hiển thị tại trang chủ
    '/api/home-products' => ['GET'],

    // Lấy thông tin chi tiết của một sản phẩm
    '/api/products/detail' => ['GET'],

    // Gợi ý tìm kiếm khi gõ (tối đa 7 sản phẩm)
    '/api/search-suggest' => ['GET'],

    // Lấy danh sách tùy chọn (options) của sản phẩm
    '/api/product-options' => ['GET'],

    // Lấy danh sách danh mục sản phẩm trong trang quản trị
    '/admin/products/catalogs' => ['GET'],

    // Lấy thông tin chi tiết sản phẩm trong trang quản trị
    '/admin/products/detail' => ['GET'],

    // Thêm sản phẩm mới hoặc cập nhật thông tin sản phẩm
    '/admin/products/save' => ['POST'],

    // Cập nhật trạng thái hoạt động của sản phẩm
    '/admin/products/status' => ['POST'],

    // Cập nhật ảnh đại diện (ảnh bìa) của sản phẩm
    '/admin/products/cover' => ['POST'],

    // Xóa hình ảnh của sản phẩm
    '/admin/products/delete-image' => ['POST'],

    // Lấy thông tin giỏ hàng và xử lý các thao tác liên quan đến giỏ hàng
    '/api/cart' => ['GET', 'POST'],

    // Lấy thông tin thanh toán và tiếp nhận yêu cầu đặt hàng
    '/api/checkout' => ['GET', 'POST'],

    // Lấy danh sách đơn hàng của khách hàng
    '/api/orders' => ['GET'],

    // Lấy thông tin chi tiết một đơn hàng
    '/api/orders/detail' => ['GET'],

    // Gửi yêu cầu hủy đơn hàng
    '/api/orders/cancel' => ['POST'],

    // Lấy danh sách tất cả đơn hàng trong trang quản trị
    '/admin/orders/list' => ['GET'],

    // Lấy thông tin chi tiết đơn hàng trong trang quản trị
    '/admin/orders/detail' => ['GET'],

    // Cập nhật trạng thái đơn hàng
    '/admin/orders/status' => ['POST'],
];

//sai phương thức thì trả lỗi 405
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

//mỗi case là một URL, gọi đúng hàm controller
switch ($path) {

    //Chuyển sang trang chủ khách
    case '/':
        header('Location: /frontend/customer/index.html', true, 302);
        exit;

    //Trả mã CSRF
    case '/csrf-token':
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode([
            'csrf_token' => csrfToken()
        ], JSON_UNESCAPED_UNICODE);
        break;

    //Kiểm tra kết nối DB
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
    
    //gọi handleAdminDashboard
    case '/admin/dashboard/stats':
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: private, no-store');
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';

            // Controller se kiem tra quyen ADMIN va truy van.
            handleAdminDashboard($pdo);
        } catch (Throwable $e) {
            error_log((string) $e);
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'message' => 'Không thể tải dữ liệu Dashboard.'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    //Kiểm tra ADMIN rồi trả dashboard.html
    case '/admin':
    case '/admin/product-form':
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: private, no-store');
        try {
            // 1. Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';

            // 2. Chi ADMIN moi duoc truy cap.
            requireRole($pdo, 'ADMIN');

            // 3. Lay giao dien Dashboard da thiet ke.
            $dashboardFile = __DIR__ . '/../../frontend/admin/dashboard.html';
            if (!is_file($dashboardFile)) {
                throw new RuntimeException('Khong tim thay Dashboard Admin');
            }

            // 4. Hien thi Dashboard sau khi xac thuc.
            readfile($dashboardFile);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            echo '<h1>500 - Loi may chu</h1>';
        }
        break;

    //gọi handleRegister
    case '/register':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            // Goi ham xu ly dang ky
            handleRegister($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    //kiểm tra đăng nhập và vai trò
    case '/auth-status':
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        $userId = $_SESSION['user_id'] ?? null;
        if (!is_int($userId) || $userId <= 0) {
            echo json_encode(['authenticated' => false]);
            break;
        }
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            $stmt = $pdo->prepare("
                SELECT id, ho_ten, vai_tro
                FROM public.nguoi_dung
                WHERE id = :id AND trang_thai = TRUE
            ");
            $stmt->execute(['id' => $userId]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$user) {
                unset($_SESSION['user_id']);
                echo json_encode(['authenticated' => false]);
                break;
            }
            echo json_encode([
                'authenticated' => true,
                'user' => [
                    'ho_ten' => $user['ho_ten'],
                    'vai_tro' => $user['vai_tro']
                ]
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            echo json_encode([
                'error' => 'Không thể kiểm tra phiên đăng nhập'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/login':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            // Goi ham xu ly dang nhap
            handleLogin($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/logout':
        handleLogout();
        break;

    case '/profile':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            // Lay thong tin nguoi dung dang dang nhap
            handleGetProfile($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/profile/update':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleUpdateProfile($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/profile/change-password':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            // Goi ham doi mat khau
            handleChangePassword($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;


    case '/admin/users':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleAdminListUsers($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/admin/users/detail':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleAdminGetUserDetail($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/admin/users/status':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleAdminUpdateUserStatus($pdo);
        } catch (Throwable $e) {
            error_log($e->getMessage());
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/admin/orders/list':
    case '/admin/orders/detail':
    case '/admin/orders/status':
        try {
            // Ket noi SQL.
            $pdo = require __DIR__ . '/../config/database.php';
            // Xac dinh chuc nang tu URL.
            $actions = [
                '/admin/orders/list' => 'list',
                '/admin/orders/detail' => 'detail',
                '/admin/orders/status' => 'status'
            ];
            // Goi controller don hang Admin.
            handleAdminOrders(
                $pdo,
                $actions[$path]
            );
        } catch (Throwable $e) {
            error_log((string) $e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ.'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    //chi tiết sản phẩm
    case '/api/products/detail':
        try {
            //két nối sql
            $pdo = require __DIR__ . '/../config/database.php';
            handlePublicProductDetail($pdo);
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    //Danh sách thương hiệu và nhóm hương cho form admin
    case '/api/product-options':
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            $options = topazProductCatalog();
            $options['brands'] = $pdo->query("
                SELECT ten_thuong_hieu
                FROM public.thuong_hieu
                WHERE trang_thai = TRUE
                ORDER BY LOWER(ten_thuong_hieu), id
            ")->fetchAll(PDO::FETCH_COLUMN);

            // Lay TOAN BO nhom huong cho quan tri vien.
            $options['groups'] = $pdo->query("
                SELECT ten_nhom_huong
                FROM public.nhom_huong
                ORDER BY ten_nhom_huong
            ")->fetchAll(PDO::FETCH_COLUMN);
            echo json_encode([
                'success' => true,
                'data' => $options
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            error_log((string)$e);

            http_response_code(500);

            echo json_encode([
                'success' => false,
                'message' => 'Không thể tải danh mục sản phẩm'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    //Sản phẩm trang chủ
    case '/api/home-products':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            handleHomeProducts($pdo);
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/api/catalog-products':
            try {
                // Ket noi SQL
                $pdo = require __DIR__ . '/../config/database.php';
                handleCatalogProducts($pdo);
            } catch (Throwable $e) {
                error_log((string)$e);
                http_response_code(500);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode([
                    'success' => false,
                    'message' => 'Lỗi máy chủ'
                ], JSON_UNESCAPED_UNICODE);
            }
            break;

    // API danh muc phuc vu bo loc.
    case '/api/catalog-options':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            handleCatalogOptions($pdo);
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
            }
        break;


    //Toàn bộ sản phẩm (dùng cho ô tìm kiếm)
    //case '/api/products':
        //try {
            // Ket noi SQL
          //  $pdo = require __DIR__ . '/../config/database.php';
          //  handlePublicProducts($pdo);
       // } catch (Throwable $e) {
           // error_log((string)$e);
           // http_response_code(500);
            //header('Content-Type: application/json; charset=utf-8');

          //  echo json_encode([
               // 'success' => false,
               // 'message' => 'Lỗi máy chủ'
          //  ], JSON_UNESCAPED_UNICODE);
       // }
       // break;


    case '/admin/brands/list':
    case '/admin/brands/save':
    case '/admin/brands/status':
        $brandActions = [
            '/admin/brands/list' => 'list',
            '/admin/brands/save' => 'save',
            '/admin/brands/status' => 'status'
        ];

        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';

            // Xu ly thong qua Controller.
            handleAdminBrands(
                $pdo,
                $brandActions[$path]
            );

        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Không thể xử lý thương hiệu.'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    // Gợi ý tìm kiếm khi người dùng đang gõ
    case '/api/search-suggest':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleSearchSuggest($pdo);
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/admin/groups/list':
    case '/admin/groups/save':
    case '/admin/groups/delete':
        // Xac dinh chuc nang tu URL.
        $groupActions = [
            '/admin/groups/list' => 'list',
            '/admin/groups/save' => 'save',
            '/admin/groups/delete' => 'delete'
        ];
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            // Chuyen yeu cau cho Controller.
            handleAdminGroups(
                $pdo,
                $groupActions[$path]
            );
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Không thể xử lý nhóm hương.'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/admin/products/list':
    case '/admin/products/catalogs':
    case '/admin/products/detail':
    case '/admin/products/save':
    case '/admin/products/status':
    case '/admin/products/cover':
    case '/admin/products/delete-image':
        $actions = [
            '/admin/products/list' => 'list',
            '/admin/products/catalogs' => 'catalogs',
            '/admin/products/detail' => 'detail',
            '/admin/products/save' => 'save',
            '/admin/products/status' => 'status',
            '/admin/products/cover' => 'cover',
            '/admin/products/delete-image' => 'delete-image'
        ];
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            handleAdminProducts(
                $pdo,
                $actions[$path]
            );
        } catch (Throwable $e) {
            error_log((string)$e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Không thể xử lý yêu cầu'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/api/cart':
        try {
            // Ket noi SQL
            $pdo = require __DIR__ . '/../config/database.php';
            handleCart($pdo);
        } catch (Throwable $e) {
            error_log((string) $e);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Lỗi máy chủ giỏ hàng.'
            ], JSON_UNESCAPED_UNICODE);
        }
        break;

    case '/api/checkout':
        try {
            $pdo = require __DIR__ . '/../config/database.php';
            handleCheckout($pdo);
        } catch (Throwable $e) {
            error_log((string) $e);
            checkoutJson(500, [
                'success' => false,
                'message' => 'Lỗi máy chủ thanh toán.'
            ]);
        }
        break;

    case '/api/orders':
    case '/api/orders/detail':
    case '/api/orders/cancel':
        $pdo = require __DIR__ . '/../config/database.php';
        $action = [
            '/api/orders' => 'list',
            '/api/orders/detail' => 'detail',
            '/api/orders/cancel' => 'cancel'
        ][$path];
        handleOrders($pdo, $action);
        break;

    //không khớp URL nào thì trả 404
    default:
        http_response_code(404);
        header('Content-Type: text/html; charset=utf-8');
        echo '<h1>404 - Không tìm thấy trang</h1>';
        break;
}