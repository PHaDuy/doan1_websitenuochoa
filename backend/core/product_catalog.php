<?php
declare(strict_types=1);
//quản lý các danh mục tùy chọn dùng chung cho phần sản phẩm.
function topazProductCatalog(): array
{
    return [
        'brands' => [
            'Armaf',
            'BDK Parfum',
            'Calvin Klein',
            'Chanel',
            'Creed',
            'Dior',
            'Dolce & Gabbana',
            'Exnihilo',
            'Gucci',
            'Killian',
            'Lacoste',
            'Le Labo',
            'Louis Vuitton',
            'Moschino',
            'Narciso',
            'Nautica',
            'Prada',
            'Versace',
            'Roja Dove',
            'Tom Ford',
            'Valentino',
            'Xerjoff',
            'Yves Saint Laurent',
            'Zara'
        ],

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
            'Indonesia'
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
