
<?php

header('Content-Type: text/html; charset=utf-8');

try {
    $pdo = require __DIR__ . '/../config/database.php';

    $sql = "
        SELECT
            current_database() AS ten_database,
            COUNT(*) AS so_bang
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
    ";

    $stmt = $pdo->query($sql);
    $result = $stmt->fetch();

    echo "<h1>TOPAZ - Kết nối PostgreSQL thành công!</h1>";

    echo "<p>Database: "
        . htmlspecialchars($result['ten_database'])
        . "</p>";

    echo "<p>Số bảng: "
        . (int) $result['so_bang']
        . "</p>";

} catch (PDOException $e) {

    error_log($e->getMessage());

    http_response_code(500);

    echo "<h2>Không thể kết nối PostgreSQL.</h2>";
    echo "<p>Kiểm tra Terminal để biết chi tiết lỗi.</p>";
}
