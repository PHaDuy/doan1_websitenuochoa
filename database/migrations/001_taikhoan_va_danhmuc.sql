CREATE TABLE public.nguoi_dung (
    id BIGSERIAL PRIMARY KEY,
    ho_ten VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    so_dien_thoai VARCHAR(12) UNIQUE,
    mat_khau_hash VARCHAR(200) NOT NULL,
    dia_chi TEXT,
    vai_tro VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER',
    trang_thai BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_nguoi_dung_vai_tro
        CHECK (vai_tro IN ('CUSTOMER', 'ADMIN'))
);

CREATE TABLE public.thuong_hieu (
    id BIGSERIAL PRIMARY KEY,
    ten_thuong_hieu VARCHAR(50) NOT NULL UNIQUE,
    mo_ta TEXT,
    trang_thai BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.nhom_huong (
	id BIGSERIAL PRIMARY KEY,
	ten_nhom_huong VARCHAR(50) NOT NULL UNIQUE,
	mo_ta TEXT
);

CREATE TABLE public.mua (
	id BIGSERIAL PRIMARY KEY,
	ten_mua VARCHAR(20) NOT NULL UNIQUE
);


--CHỈNH SỬA TÀI KHOẢN
ALTER TABLE public.nguoi_dung
ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.nguoi_dung
ALTER COLUMN so_dien_thoai SET NOT NULL;

ALTER TABLE public.nguoi_dung
ADD CONSTRAINT chk_nguoi_dung_sdt_khong_rong
CHECK (BTRIM(so_dien_thoai) <> '');


--THÊM MÙA
BEGIN;
INSERT INTO public.mua (ten_mua)
VALUES
    ('Xuân'),
    ('Hạ'),
    ('Thu'),
    ('Đông')
ON CONFLICT (ten_mua) DO NOTHING;
COMMIT;

--Chan trung ten thuong hieu khong phan biet chu hoa/thuong.
CREATE UNIQUE INDEX IF NOT EXISTS uq_thuong_hieu_ten_ci
ON public.thuong_hieu (
    LOWER(TRIM(ten_thuong_hieu))
);