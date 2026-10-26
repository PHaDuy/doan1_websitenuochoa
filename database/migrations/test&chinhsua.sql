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


UPDATE public.nguoi_dung
SET trang_thai = FALSE,
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE id = 1
  AND vai_tro = 'CUSTOMER'
RETURNING id, trang_thai;
------------------------------------

--Khóa tài khoản người dùng
UPDATE public.nguoi_dung
SET trang_thai = TRUE,
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE id = 1
  AND vai_tro = 'CUSTOMER';
------------------------------------

-- Bo sung phi van chuyen cho don hang.
ALTER TABLE public.don_hang
ADD COLUMN IF NOT EXISTS phi_van_chuyen 
NUMERIC(12,2) NOT NULL DEFAULT 0
CHECK (phi_van_chuyen >= 0);

-- Luu email nguoi nhan (khong bat buoc).
ALTER TABLE public.don_hang
ADD COLUMN IF NOT EXISTS email_nguoi_nhan VARCHAR(100);

-- Ma tinh/thanh pho sau sap nhap.
ALTER TABLE public.don_hang
ADD COLUMN IF NOT EXISTS ma_tinh_thanh VARCHAR(2);

-- Ma phuong/xa/dac khu sau sap nhap.
ALTER TABLE public.don_hang
ADD COLUMN IF NOT EXISTS ma_phuong_xa VARCHAR(5);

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