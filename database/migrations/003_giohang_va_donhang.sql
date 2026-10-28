CREATE TABLE public.gio_hang (
    id BIGSERIAL PRIMARY KEY,
    nguoi_dung_id BIGINT NOT NULL UNIQUE,
    ngay_tao TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gio_hang_nguoi_dung
        FOREIGN KEY (nguoi_dung_id)
        REFERENCES public.nguoi_dung(id)
);

CREATE TABLE public.chi_tiet_gio_hang (
    id BIGSERIAL PRIMARY KEY,
    gio_hang_id BIGINT NOT NULL,
    san_pham_id BIGINT NOT NULL,
    so_luong INTEGER NOT NULL
        CHECK (so_luong > 0),
    CONSTRAINT fk_ctgh_gio_hang
        FOREIGN KEY (gio_hang_id)
        REFERENCES public.gio_hang(id),
    CONSTRAINT fk_ctgh_san_pham
        FOREIGN KEY (san_pham_id)
        REFERENCES public.san_pham(id),
    CONSTRAINT uq_ctgh_gio_hang_san_pham
        UNIQUE (gio_hang_id, san_pham_id)
);

CREATE TABLE public.don_hang (
    id BIGSERIAL PRIMARY KEY,
    nguoi_dung_id BIGINT NOT NULL,
    ma_don_hang VARCHAR(30) NOT NULL UNIQUE,
    ten_nguoi_nhan VARCHAR(50) NOT NULL,
    so_dien_thoai_nhan VARCHAR(12) NOT NULL,
    dia_chi_giao TEXT NOT NULL,
    ghi_chu TEXT,
    phuong_thuc_thanh_toan VARCHAR(20)
        NOT NULL DEFAULT 'COD',
    tong_tien NUMERIC(14,2) NOT NULL
        CHECK (tong_tien >= 0),
    trang_thai VARCHAR(20) NOT NULL
        DEFAULT 'DANG_XU_LY',
    ngay_dat TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_don_hang_nguoi_dung
        FOREIGN KEY (nguoi_dung_id)
        REFERENCES public.nguoi_dung(id),
    CONSTRAINT chk_don_hang_thanh_toan
        CHECK (phuong_thuc_thanh_toan = 'COD'),
    CONSTRAINT chk_don_hang_trang_thai
        CHECK (trang_thai IN (
            'DANG_XU_LY',
            'DANG_CHUAN_BI',
            'DANG_GIAO',
            'DA_HOAN_THANH',
            'DA_HUY',
            'HOAN_HANG'
        ))
);

CREATE TABLE public.chi_tiet_don_hang (
    id BIGSERIAL PRIMARY KEY,
    don_hang_id BIGINT NOT NULL,
    san_pham_id BIGINT NOT NULL,
    ten_san_pham VARCHAR(100) NOT NULL,
    dung_tich_ml INTEGER NOT NULL
        CHECK (dung_tich_ml > 0),
    don_gia NUMERIC(12,2) NOT NULL
        CHECK (don_gia >= 0),
    so_luong INTEGER NOT NULL
        CHECK (so_luong > 0),
    thanh_tien NUMERIC(14,2) NOT NULL,
    CONSTRAINT fk_ctdh_don_hang
        FOREIGN KEY (don_hang_id)
        REFERENCES public.don_hang(id),
    CONSTRAINT fk_ctdh_san_pham
        FOREIGN KEY (san_pham_id)
        REFERENCES public.san_pham(id),
    CONSTRAINT chk_ctdh_thanh_tien
        CHECK (thanh_tien = don_gia * so_luong)
);

CREATE TABLE public.lich_su_trang_thai_don_hang (
    id BIGSERIAL PRIMARY KEY,
    don_hang_id BIGINT NOT NULL,
    nguoi_thay_doi_id BIGINT NOT NULL,
    trang_thai_cu VARCHAR(20),
    trang_thai_moi VARCHAR(20) NOT NULL,
    thoi_gian TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    ghi_chu TEXT,
    CONSTRAINT fk_lstt_don_hang
        FOREIGN KEY (don_hang_id)
        REFERENCES public.don_hang(id),
    CONSTRAINT fk_lstt_nguoi_dung
        FOREIGN KEY (nguoi_thay_doi_id)
        REFERENCES public.nguoi_dung(id),
    CONSTRAINT chk_lstt_trang_thai_cu
        CHECK (
            trang_thai_cu IS NULL
            OR trang_thai_cu IN (
                'DANG_XU_LY',
                'DANG_CHUAN_BI',
                'DANG_GIAO',
                'DA_HOAN_THANH',
                'DA_HUY',
                'HOAN_HANG'
            )
        ),
    CONSTRAINT chk_lstt_trang_thai_moi
        CHECK (
            trang_thai_moi IN (
                'DANG_XU_LY',
                'DANG_CHUAN_BI',
                'DANG_GIAO',
                'DA_HOAN_THANH',
                'DA_HUY',
                'HOAN_HANG'
            )
        )
);

--BỔ SUNG CHO ĐƠN HÀNG
-- Bo sung phi van chuyen cho don hang.
BEGIN;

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

-- Tim don cua mot khach theo thu tu moi nhat.
CREATE INDEX IF NOT EXISTS idx_don_hang_user_date
ON public.don_hang (nguoi_dung_id, ngay_dat DESC, id DESC);

-- Tim cac san pham thuoc mot don hang.
CREATE INDEX IF NOT EXISTS idx_ctdh_order
ON public.chi_tiet_don_hang (don_hang_id);

-- Lay lich su thay doi trang thai.
CREATE INDEX IF NOT EXISTS idx_order_history
ON public.lich_su_trang_thai_don_hang (don_hang_id, thoi_gian, id);

COMMIT;