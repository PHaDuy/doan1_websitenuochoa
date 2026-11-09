<?php
declare(strict_types=1);

/*
 * TOPAZ - API QUAN LY THUONG HIEU
 */

// 1. TRA KET QUA JSON VE FRONTEND
function brandResponse(
    int $code,
    string $message,
    ?array $data = null
): never {
    http_response_code($code);

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    $body = [
        'success' => $code < 400,
        'message' => $message
    ];

    if ($data !== null) {
        $body['data'] = $data;
    }

    echo json_encode(
        $body,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );

    exit;
}

// 2. KIEM TRA ID THUONG HIEU
function brandId(mixed $value): int
{
    if (
        !is_string($value) ||
        !ctype_digit($value) ||
        (int)$value < 1
    ) {
        throw new DomainException(
            'ID thương hiệu không hợp lệ.'
        );
    }

    return (int)$value;
}

// 3. CONTROLLER CHINH
function handleAdminBrands(
    PDO $pdo,
    string $action
): void {

    // Chi tai khoan ADMIN moi duoc quan ly thuong hieu.
    requireRole($pdo, 'ADMIN');

    try {

        // Cac thao tac thay doi du lieu bat buoc co CSRF.
        if (!in_array($action, ['list', 'products'], true)) {
            requireValidCsrfToken();
        }

        // ==========================================
        // A. LAY DANH SACH THUONG HIEU
        // ==========================================
        if ($action === 'list') {

            $stmt = $pdo->query(<<<'SQL'
                SELECT
                    t.id,
                    t.ten_thuong_hieu,
                    t.mo_ta,
                    CASE
                        WHEN t.trang_thai THEN 1
                        ELSE 0
                    END AS trang_thai,
                    COUNT(s.id) AS so_san_pham
                FROM public.thuong_hieu t
                LEFT JOIN public.san_pham s
                    ON s.thuong_hieu_id = t.id
                GROUP BY
                    t.id,
                    t.ten_thuong_hieu,
                    t.mo_ta,
                    t.trang_thai
                ORDER BY LOWER(t.ten_thuong_hieu), t.id
            SQL);

            $brands = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($brands as &$item) {
                $item['id'] = (int)$item['id'];
                $item['trang_thai'] = (int)$item['trang_thai'];
                $item['so_san_pham'] = (int)$item['so_san_pham'];
            }

            unset($item);

            brandResponse(
                200,
                'Danh sách thương hiệu.',
                ['brands' => $brands]
            );
        }

        // ==========================================
        // B. THEM HOAC SUA THUONG HIEU
        // ==========================================
        if ($action === 'save') {

            $idInput = $_POST['id'] ?? '';

            if (!is_string($idInput)) {
                throw new DomainException('ID không hợp lệ.');
            }

            // ID rong = them moi; co ID = sua.
            $id = $idInput === ''
                ? null
                : brandId($idInput);

            $rawName = $_POST['ten_thuong_hieu'] ?? null;

            if (
                !is_string($rawName)
            ) {
                throw new DomainException(
                    'Dữ liệu nhập không hợp lệ.'
                );
            }

            // Xoa khoang trang thua.
            $name = preg_replace(
                '/\s+/u',
                ' ',
                trim($rawName)
            );

            // Kiem tra ten.
            if (
                $name === null ||
                mb_strlen($name, 'UTF-8') < 2 ||
                mb_strlen($name, 'UTF-8') > 50
            ) {
                throw new DomainException(
                    'Tên thương hiệu phải từ 2 đến 50 ký tự.'
                );
            }

            // Khong cho ky tu dieu khien.
            if (preg_match('/[\x00-\x1F\x7F]/', $name)) {
                throw new DomainException(
                    'Tên chứa ký tự điều khiển không hợp lệ.'
                );
            }

            // Kiem tra trung ten, khong phan biet hoa/thuong.
            $check = $pdo->prepare(<<<'SQL'
                SELECT id
                FROM public.thuong_hieu
                WHERE LOWER(TRIM(ten_thuong_hieu)) = LOWER(?)
                  AND id <> ?
                LIMIT 1
            SQL);

            $check->execute([
                $name,
                $id ?? 0
            ]);

            if ($check->fetchColumn() !== false) {
                brandResponse(
                    409,
                    'Tên thương hiệu đã tồn tại.'
                );
            }

            // THEM MOI
            if ($id === null) {

                $stmt = $pdo->prepare(<<<'SQL'
                    INSERT INTO public.thuong_hieu
                        (ten_thuong_hieu)
                    VALUES (?)
                    RETURNING id
                SQL);

                $stmt->execute([$name]);

                $id = (int)$stmt->fetchColumn();

            } else {

                // CAP NHAT THUONG HIEU
                $stmt = $pdo->prepare(<<<'SQL'
                    UPDATE public.thuong_hieu
                    SET ten_thuong_hieu = ?
                    WHERE id = ?
                    RETURNING id
                SQL);

                $stmt->execute([$name, $id]);

                if ($stmt->fetchColumn() === false) {
                    brandResponse(
                        404,
                        'Không tìm thấy thương hiệu.'
                    );
                }
            }

            brandResponse(
                200,
                'Lưu thương hiệu thành công.',
                ['id' => $id]
            );
        }

        // ==========================================
        // C. AN HOAC HIEN THUONG HIEU
        // ==========================================
        if ($action === 'status') {

            $id = brandId($_POST['id'] ?? null);
            $value = $_POST['trang_thai'] ?? null;

            if (
                !is_string($value) ||
                !in_array($value, ['0', '1'], true)
            ) {
                throw new DomainException(
                    'Trạng thái không hợp lệ.'
                );
            }

            $stmt = $pdo->prepare(<<<'SQL'
                UPDATE public.thuong_hieu
                SET trang_thai = ?
                WHERE id = ?
                RETURNING id
            SQL);

            $stmt->bindValue(
                1,
                $value === '1',
                PDO::PARAM_BOOL
            );

            $stmt->bindValue(
                2,
                $id,
                PDO::PARAM_INT
            );

            $stmt->execute();

            if ($stmt->fetchColumn() === false) {
                brandResponse(
                    404,
                    'Không tìm thấy thương hiệu.'
                );
            }

            brandResponse(
                200,
                'Đã cập nhật trạng thái thương hiệu.'
            );
        }

        brandResponse(404, 'API không tồn tại.');
        // XEM SAN PHAM THUOC THUONG HIEU
        if ($action === 'products') {

            $id = brandId($_GET['id'] ?? null);

            // Kiem tra thuong hieu co ton tai khong.
            $brandStmt = $pdo->prepare(
                'SELECT ten_thuong_hieu
                 FROM public.thuong_hieu
                 WHERE id = ?'
            );

            $brandStmt->execute([$id]);
            $brandName = $brandStmt->fetchColumn();

            if ($brandName === false) {
                brandResponse(
                    404,
                    'Không tìm thấy thương hiệu.'
                );
            }

            // Lay cac san pham thuoc thuong hieu nay.
            $stmt = $pdo->prepare(<<<'SQL'
                SELECT
                    s.id,
                    s.ten_san_pham,
                    s.dung_tich_ml,
                    s.gia_ban,
                    s.so_luong,
                    CASE
                        WHEN s.dang_kinh_doanh THEN 1
                        ELSE 0
                    END AS dang_kinh_doanh
                FROM public.san_pham s
                WHERE s.thuong_hieu_id = ?
                ORDER BY LOWER(s.ten_san_pham), s.id
            SQL);

            $stmt->execute([$id]);

            brandResponse(
                200,
                'Danh sách sản phẩm của thương hiệu.',
                [
                    'brand' => $brandName,
                    'products' => $stmt->fetchAll(PDO::FETCH_ASSOC)
                ]
            );
        }

    } catch (DomainException $e) {

        brandResponse(
            422,
            $e->getMessage()
        );

    } catch (PDOException $e) {

        if ($e->getCode() === '23505') {
            brandResponse(
                409,
                'Tên thương hiệu đã tồn tại.'
            );
        }

        error_log((string)$e);
        brandResponse(500, 'Lỗi cơ sở dữ liệu.');

    } catch (Throwable $e) {

        error_log((string)$e);
        brandResponse(500, 'Lỗi máy chủ.');
    }
}
