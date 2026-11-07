<?php
//Đọc cấu hình, mở kết nối PostgreSQL bằng PDO.
$config = require __DIR__ . '/database.local.php';

$dsn = "pgsql:host={$config['host']};port={$config['port']};dbname={$config['dbname']}";

return new PDO(
    $dsn,
    $config['username'],
    $config['password'],
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]
);