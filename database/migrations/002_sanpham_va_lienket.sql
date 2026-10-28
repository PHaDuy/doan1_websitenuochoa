CREATE TABLE public.san_pham (
    id BIGSERIAL PRIMARY KEY,
    thuong_hieu_id BIGINT NOT NULL,
    ten_san_pham VARCHAR(100) NOT NULL,
    nong_do VARCHAR(20),
    gioi_tinh VARCHAR(10) NOT NULL,
    xuat_xu VARCHAR(50),
    dung_tich_ml INTEGER NOT NULL
        CHECK (dung_tich_ml > 0),
    gia_ban NUMERIC(12,2) NOT NULL
        CHECK (gia_ban >= 0),
    so_luong INTEGER NOT NULL DEFAULT 0
        CHECK (so_luong >= 0),
    mo_ta TEXT,
    dang_kinh_doanh BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_san_pham_thuong_hieu
        FOREIGN KEY (thuong_hieu_id)
        REFERENCES public.thuong_hieu(id)
);

CREATE TABLE public.hinh_anh_san_pham (
    id BIGSERIAL PRIMARY KEY,
    san_pham_id BIGINT NOT NULL,
    duong_dan_anh TEXT NOT NULL,
    anh_chinh BOOLEAN NOT NULL DEFAULT FALSE,
    thu_tu_hien_thi INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_hinh_anh_san_pham
        FOREIGN KEY (san_pham_id)
        REFERENCES public.san_pham(id)
);

CREATE TABLE public.san_pham_nhom_huong (
    san_pham_id BIGINT NOT NULL,
    nhom_huong_id BIGINT NOT NULL,
    CONSTRAINT pk_san_pham_nhom_huong
        PRIMARY KEY (san_pham_id, nhom_huong_id),
    CONSTRAINT fk_spnh_san_pham
        FOREIGN KEY (san_pham_id)
        REFERENCES public.san_pham(id),
    CONSTRAINT fk_spnh_nhom_huong
        FOREIGN KEY (nhom_huong_id)
        REFERENCES public.nhom_huong(id)
);

CREATE TABLE public.san_pham_mua (
    san_pham_id BIGINT NOT NULL,
    mua_id BIGINT NOT NULL,
    CONSTRAINT pk_san_pham_mua
        PRIMARY KEY (san_pham_id, mua_id),
    CONSTRAINT fk_spm_san_pham
        FOREIGN KEY (san_pham_id)
        REFERENCES public.san_pham(id),
    CONSTRAINT fk_spm_mua
        FOREIGN KEY (mua_id)
        REFERENCES public.mua(id)
);


--BỔ SUNG SẢN PHẨM
BEGIN;
ALTER TABLE public.san_pham
ADD COLUMN IF NOT EXISTS phong_cach TEXT;
ALTER TABLE public.san_pham
ADD COLUMN IF NOT EXISTS thoi_diem_su_dung VARCHAR(20);
COMMIT;