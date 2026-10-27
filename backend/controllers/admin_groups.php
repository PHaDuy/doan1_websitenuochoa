<?php
declare(strict_types=1);

/* TOPAZ - API quan ly nhom huong */

// 1. TRA KET QUA JSON VE FRONTEND
function groupResponse(
    int $code,
    string $message,
    ?array $data = null
): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    $result = [
        'success' => $code < 400,
        'message' => $message
    ];

    if ($data !== null) {
        $result['data'] = $data;
    }

    echo json_encode(
        $result,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

// 2. KIEM TRA ID NHOM HUONG
function groupId(mixed $raw): int
{
    if (
        !is_string($raw) ||
        !ctype_digit($raw) ||
        (int)$raw < 1
    ) {
        throw new DomainException(
            'ID nhóm hương không hợp lệ.'
        );
    }

    return (int)$raw;
}

// 3. CONTROLLER CHINH
function handleAdminGroups(PDO $pdo, string $action): void
{
    // Chi ADMIN duoc quan ly nhom huong.
    requireRole($pdo, 'ADMIN');

    try {
        // Moi thao tac thay doi du lieu phai co CSRF.
        if ($action !== 'list') {
            requireValidCsrfToken();
        }

        // A. LAY DANH SACH NHOM HUONG
        if ($action === 'list') {
            $stmt = $pdo->query(<<<'SQL'
                SELECT
                    n.id,
                    n.ten_nhom_huong,
                    n.mo_ta,
                    COUNT(sn.san_pham_id) AS so_san_pham
                FROM public.nhom_huong n
                LEFT JOIN public.san_pham_nhom_huong sn
                    ON sn.nhom_huong_id = n.id
                GROUP BY
                    n.id,
                    n.ten_nhom_huong,
                    n.mo_ta
                ORDER BY LOWER(n.ten_nhom_huong), n.id
            SQL);

            $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($groups as &$group) {
                $group['id'] = (int)$group['id'];
                $group['so_san_pham'] = (int)$group['so_san_pham'];
            }
            unset($group);

            groupResponse(
                200,
                'Danh sách nhóm hương.',
                ['groups' => $groups]
            );
        }

        // B. THEM HOAC SUA NHOM HUONG
        if ($action === 'save') {
            $rawId = $_POST['id'] ?? '';
            $rawName = $_POST['ten_nhom_huong'] ?? null;

            if (
                !is_string($rawId) ||
                !is_string($rawName)
            ) {
                throw new DomainException(
                    'Dữ liệu nhập không hợp lệ.'
                );
            }

            // ID rong la them moi.
            $id = $rawId === ''
                ? null
                : groupId($rawId);

            // Chuan hoa khoang trang.
            $name = preg_replace(
                '/\s+/u',
                ' ',
                trim($rawName)
            );

            // Kiem tra ten nhom huong.
            if (
                $name === null ||
                mb_strlen($name, 'UTF-8') < 2 ||
                mb_strlen($name, 'UTF-8') > 50 ||
                preg_match('/[\x00-\x1F\x7F]/', $name)
            ) {
                throw new DomainException(
                    'Tên nhóm hương phải từ 2 đến 50 ký tự hợp lệ.'
                );
            }

            // Kiem tra trung ten khong phan biet hoa thuong.
            $check = $pdo->prepare(<<<'SQL'
                SELECT id
                FROM public.nhom_huong
                WHERE LOWER(TRIM(ten_nhom_huong)) = LOWER(?)
                  AND id <> ?
                LIMIT 1
            SQL);

            $check->execute([
                $name,
                $id ?? 0
            ]);

            if ($check->fetchColumn() !== false) {
                groupResponse(
                    409,
                    'Tên nhóm hương đã tồn tại.'
                );
            }

            // THEM NHOM HUONG MOI
            if ($id === null) {
                $stmt = $pdo->prepare(<<<'SQL'
                    INSERT INTO public.nhom_huong
                        (ten_nhom_huong)
                    VALUES (?)
                    RETURNING id
                SQL);

                $stmt->execute([$name]);

                $id = (int)$stmt->fetchColumn();

            } else {
                // SUA NHOM HUONG HIEN CO
                $stmt = $pdo->prepare(<<<'SQL'
                    UPDATE public.nhom_huong
                    SET ten_nhom_huong = ?,
                    WHERE id = ?
                    RETURNING id
                SQL);

                $stmt->execute([$name, $id]);

                if ($stmt->fetchColumn() === false) {
                    groupResponse(
                        404,
                        'Không tìm thấy nhóm hương.'
                    );
                }
            }

            groupResponse(
                200,
                'Lưu nhóm hương thành công.',
                ['id' => $id]
            );
        }

        // C. XOA NHOM HUONG KHONG CO SAN PHAM
        if ($action === 'delete') {
            $id = groupId($_POST['id'] ?? null);

            // Chi xoa khi khong co san pham lien ket.
            $stmt = $pdo->prepare(<<<'SQL'
                DELETE FROM public.nhom_huong n
                WHERE n.id = ?
                  AND NOT EXISTS (
                      SELECT 1
                      FROM public.san_pham_nhom_huong sn
                      WHERE sn.nhom_huong_id = n.id
                  )
                RETURNING n.id
            SQL);

            $stmt->execute([$id]);

            if ($stmt->fetchColumn() === false) {
                $exists = $pdo->prepare(
                    'SELECT 1 FROM public.nhom_huong WHERE id = ?'
                );

                $exists->execute([$id]);

                if ($exists->fetchColumn() === false) {
                    groupResponse(
                        404,
                        'Không tìm thấy nhóm hương.'
                    );
                }

                groupResponse(
                    409,
                    'Nhóm hương đang liên kết với sản phẩm, không thể xóa.'
                );
            }

            groupResponse(
                200,
                'Xóa nhóm hương thành công.'
            );
        }

        groupResponse(404, 'API không tồn tại.');

    } catch (DomainException $e) {
        groupResponse(422, $e->getMessage());

    } catch (PDOException $e) {
        if ($e->getCode() === '23505') {
            groupResponse(
                409,
                'Tên nhóm hương đã tồn tại.'
            );
        }

        if ($e->getCode() === '23503') {
            groupResponse(
                409,
                'Nhóm hương đang được sử dụng, không thể xóa.'
            );
        }

        error_log((string)$e);
        groupResponse(500, 'Lỗi cơ sở dữ liệu.');

    } catch (Throwable $e) {
        error_log((string)$e);
        groupResponse(500, 'Lỗi máy chủ.');
    }
}
