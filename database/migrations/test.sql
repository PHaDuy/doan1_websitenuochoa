--Kiểm tra tất cả người dùng trong hệ thống
SELECT
    id,
    ho_ten,
    so_dien_thoai,
    email,
    vai_tro,
    trang_thai,
	mat_khau_hash,
    ngay_tao
FROM public.nguoi_dung
ORDER BY id DESC
LIMIT 5;
-------------------------------------------
--Đổi quyền của người dùng bằng id
UPDATE public.nguoi_dung
SET vai_tro = 'ADMIN',
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE id = 5
  AND vai_tro = 'CUSTOMER'
RETURNING id, ho_ten, vai_tro;
-------------------------------------------
--Khóa tài khoản người dùng
UPDATE public.nguoi_dung
SET trang_thai = FALSE,
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE id = 1
  AND vai_tro = 'CUSTOMER'
RETURNING id, trang_thai;
--Mở
UPDATE public.nguoi_dung
SET trang_thai = TRUE,
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE id = 1
  AND vai_tro = 'CUSTOMER';

----------------------------------------------------------------------

--Xem tất cả đơn hàng trong hệ thống
SELECT
    ma_don_hang,
    ten_nguoi_nhan,
    so_dien_thoai_nhan,
    email_nguoi_nhan,
    ma_tinh_thanh,
    ma_phuong_xa,
    dia_chi_giao,
    phi_van_chuyen,
    tong_tien,
    trang_thai
FROM public.don_hang
ORDER BY id DESC
LIMIT 5;
-------------------------------------

--kiểm tra thương hiệu đc thêm
SELECT
    id,
    ten_thuong_hieu,
    mo_ta,
    trang_thai
FROM public.thuong_hieu
ORDER BY ten_thuong_hieu;





