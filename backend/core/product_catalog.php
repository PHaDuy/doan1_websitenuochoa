<?php
declare(strict_types=1);
//quản lý các danh mục tùy chọn dùng chung cho phần sản phẩm.
function topazProductCatalog(): array
{
    return [
        //danh sách xuất xứ cố định
        'origins' => [
            'Pháp',
            'Dubai',
            'Việt Nam',
            'Ý',
            'Ả Rập',
            'Anh',
            'Canada',
            'Đức',
            'Hà Lan',
            'Hàn Quốc',
            'Mỹ',
            'Nhật',
            'Oman',
            'Tây Ban Nha',
            'Thái Lan',
            'Thổ Nhĩ Kỳ',
            'Thụy Sĩ',
            'Australia',
            'Indonesia',
            'Trung Quốc',
            'Ba Lan',
            'Bồ Đào Nha',
            'Thụy Điển',
            'Romania',
            'Bỉ',
            'Áo',
            'Hy Lạp',
            'Đan Mạch',
            'Cộng hòa Séc',
            'Mexico',
            'Malaysia',
            'New Zealand',
            'Phần Lan',
            'Na Uy',
        ]
    ];
}

function topazNormalizeNote(string $note): string
{
    // Loại bỏ khoảng trắng thừa.
    $note = preg_replace('/\s+/u', ' ', trim($note));

    // Chuẩn hóa chữ hoa/thường trong tiếng Việt.
    $note = mb_strtolower($note, 'UTF-8');

    // Ví dụ: "hƯƠNG bIỂN" -> "Hương Biển"
    return mb_convert_case($note, MB_CASE_TITLE, 'UTF-8');
}
