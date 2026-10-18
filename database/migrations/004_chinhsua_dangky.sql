ALTER TABLE public.nguoi_dung
ALTER COLUMN email DROP NOT NULL;

ALTER TABLE public.nguoi_dung
ALTER COLUMN so_dien_thoai SET NOT NULL;


ALTER TABLE public.nguoi_dung
ADD CONSTRAINT chk_nguoi_dung_sdt_khong_rong
CHECK (BTRIM(so_dien_thoai) <> '');

