BEGIN;

ALTER TABLE public.san_pham
ADD COLUMN IF NOT EXISTS phong_cach TEXT;

ALTER TABLE public.san_pham
ADD COLUMN IF NOT EXISTS thoi_diem_su_dung VARCHAR(20);

CREATE TABLE IF NOT EXISTS public.san_pham_note_huong (
    san_pham_id BIGINT NOT NULL
        REFERENCES public.san_pham(id)
        ON DELETE CASCADE,

    ten_note_huong VARCHAR(80) NOT NULL,

    PRIMARY KEY (san_pham_id, ten_note_huong)
);
INSERT INTO public.mua (ten_mua)
VALUES
    ('Xuân'),
    ('Hạ'),
    ('Thu'),
    ('Đông')
ON CONFLICT (ten_mua) DO NOTHING;
COMMIT;

