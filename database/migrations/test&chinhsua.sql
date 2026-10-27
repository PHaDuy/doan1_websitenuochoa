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

-- Tim don cua mot khach theo thu tu moi nhat.
CREATE INDEX IF NOT EXISTS idx_don_hang_user_date
ON public.don_hang (
    nguoi_dung_id,
    ngay_dat DESC,
    id DESC
);

-- Tim cac san pham thuoc mot don hang.
CREATE INDEX IF NOT EXISTS idx_ctdh_order
ON public.chi_tiet_don_hang (don_hang_id);

-- Lay lich su thay doi trang thai.
CREATE INDEX IF NOT EXISTS idx_order_history
ON public.lich_su_trang_thai_don_hang (
    don_hang_id,
    thoi_gian,
    id
);

--kiểm tra thương hiệu đc thêm
SELECT
    id,
    ten_thuong_hieu,
    mo_ta,
    trang_thai
FROM public.thuong_hieu
ORDER BY ten_thuong_hieu;


BEGIN;

-- 1. Chan trung ten thuong hieu khong phan biet chu hoa/thuong.
CREATE UNIQUE INDEX IF NOT EXISTS uq_thuong_hieu_ten_ci
ON public.thuong_hieu (
    LOWER(TRIM(ten_thuong_hieu))
);

-- 2. Bo sung danh muc thuong hieu TOPAZ.
-- Khong ghi de thuong hieu da ton tai.
INSERT INTO public.thuong_hieu (ten_thuong_hieu)
VALUES
    ('Armaf'),
    ('BDK Parfum'),
    ('Calvin Klein'),
    ('Chanel'),
    ('Creed'),
    ('Dior'),
    ('Dolce & Gabbana'),
    ('Exnihilo'),
    ('Gucci'),
    ('Killian'),
    ('Lacoste'),
    ('Le Labo'),
    ('Louis Vuitton'),
    ('Moschino'),
    ('Narciso'),
    ('Nautica'),
    ('Prada'),
    ('Versace'),
    ('Roja Dove'),
    ('Tom Ford'),
    ('Valentino'),
    ('Xerjoff'),
    ('Yves Saint Laurent'),
    ('Zara')
ON CONFLICT DO NOTHING;

COMMIT;



