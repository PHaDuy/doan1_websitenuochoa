<?php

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

require __DIR__ . '/index.php';
