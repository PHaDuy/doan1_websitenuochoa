"use strict";

/*
 * TOPAZ PERFUMES - DU LIEU SAN PHAM MAU (chi dung de thiet ke giao dien)
 * Ten truong dat theo cot CSDL (bang san_pham) de sau nay Duy tra JSON tu PHP
 * thi chi can thay mang nay bang ket qua fetch.
 *  - gioi_tinh: "Nam" | "Nữ" | "Unisex"
 *  - nhom_huong, mua: MANG (1 san pham co the thuoc nhieu nhom / nhieu mua)
 *  - mua: chi dung "Xuân" | "Hè" | "Thu" | "Đông"
 *  - anh: duong dan anh chinh (null = ve chai mo phong theo mau)
 *  - so_luong = 0 thi hien "Het hang"
 */
window.TOPAZ_PRODUCTS = [
    { id: 1,  ten_san_pham: "Cedar Dusk",    thuong_hieu: "Tom Ford",           nong_do: "EDP",     gioi_tinh: "Nam",    dung_tich_ml: 100, gia_ban: 1250000, gia_goc: 1390000, so_luong: 12, nhom_huong: ["Gỗ"],                mua: ["Thu", "Đông"], anh: null, mau: "#6b4a2f" },
    { id: 2,  ten_san_pham: "Rose Veil",     thuong_hieu: "Dior",               nong_do: "EDP",     gioi_tinh: "Nữ",     dung_tich_ml: 50,  gia_ban: 1450000, gia_goc: null,    so_luong: 8,  nhom_huong: ["Hoa cỏ"],            mua: ["Xuân", "Hè"],  anh: null, mau: "#d77c9b" },
    { id: 3,  ten_san_pham: "Amber Cloud",   thuong_hieu: "Byredo",             nong_do: "EDP",     gioi_tinh: "Unisex", dung_tich_ml: 100, gia_ban: 1650000, gia_goc: null,    so_luong: 15, nhom_huong: ["Phương Đông"],      mua: ["Thu", "Đông"], anh: null, mau: "#c8933f" },
    { id: 4,  ten_san_pham: "Noir Santal",   thuong_hieu: "Le Labo",            nong_do: "EDP",     gioi_tinh: "Nam",    dung_tich_ml: 100, gia_ban: 1890000, gia_goc: 2100000, so_luong: 5,  nhom_huong: ["Gỗ", "Phương Đông"], mua: ["Thu", "Đông"], anh: null, mau: "#2b2b33" },
    { id: 5,  ten_san_pham: "Blanc Pétale",  thuong_hieu: "Jo Malone",          nong_do: "EDT",     gioi_tinh: "Nữ",     dung_tich_ml: 50,  gia_ban: 1350000, gia_goc: null,    so_luong: 20, nhom_huong: ["Hoa cỏ"],            mua: ["Xuân"],        anh: null, mau: "#e9dfe6" },
    { id: 6,  ten_san_pham: "Azur Mist",     thuong_hieu: "Bvlgari",            nong_do: "EDT",     gioi_tinh: "Unisex", dung_tich_ml: 100, gia_ban: 1550000, gia_goc: null,    so_luong: 9,  nhom_huong: ["Biển"],              mua: ["Hè"],          anh: null, mau: "#5aa4c9" },
    { id: 7,  ten_san_pham: "Velvet Iris",   thuong_hieu: "Chanel",             nong_do: "EDP",     gioi_tinh: "Nữ",     dung_tich_ml: 75,  gia_ban: 2450000, gia_goc: null,    so_luong: 6,  nhom_huong: ["Hoa cỏ", "Phấn"],    mua: ["Xuân", "Thu"], anh: null, mau: "#8f6fc4" },
    { id: 8,  ten_san_pham: "Poseidon Blue", thuong_hieu: "Versace",            nong_do: "EDT",     gioi_tinh: "Nam",    dung_tich_ml: 100, gia_ban: 1250000, gia_goc: null,    so_luong: 18, nhom_huong: ["Biển", "Cam chanh"], mua: ["Hè"],          anh: null, mau: "#2f6fd0" },
    { id: 9,  ten_san_pham: "Citrus Ginger", thuong_hieu: "Maison Margiela",    nong_do: "EDT",     gioi_tinh: "Unisex", dung_tich_ml: 100, gia_ban: 2900000, gia_goc: null,    so_luong: 7,  nhom_huong: ["Cam chanh"],         mua: ["Xuân", "Hè"],  anh: null, mau: "#e3d98a" },
    { id: 10, ten_san_pham: "Passion Red",   thuong_hieu: "Yves Saint Laurent", nong_do: "EDP",     gioi_tinh: "Nữ",     dung_tich_ml: 90,  gia_ban: 3050000, gia_goc: null,    so_luong: 0,  nhom_huong: ["Trái cây", "Ngọt"],  mua: ["Thu", "Đông"], anh: null, mau: "#c2271f" },
    { id: 11, ten_san_pham: "Oud Légende",   thuong_hieu: "Roja Dove",          nong_do: "Extrait", gioi_tinh: "Nam",    dung_tich_ml: 50,  gia_ban: 4200000, gia_goc: null,    so_luong: 3,  nhom_huong: ["Gỗ", "Phương Đông"], mua: ["Đông"],        anh: null, mau: "#3b2a22" },
    { id: 12, ten_san_pham: "Sage Aire",     thuong_hieu: "Burberry",           nong_do: "EDT",     gioi_tinh: "Unisex", dung_tich_ml: 100, gia_ban: 1950000, gia_goc: null,    so_luong: 11, nhom_huong: ["Gỗ", "Thảo mộc"],    mua: ["Xuân", "Thu"], anh: null, mau: "#9fc0a0" }
];
