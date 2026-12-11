/* ==========================================================
   SHOP — edit this list to change what's for sale.
   These are SAMPLE products until Khosi adds her own.
   price is in rand. Leave img empty ("") for a placeholder.
   sizes is optional: add it for clothes.
   ========================================================== */
const SHOP_SAMPLE = true;   // set to false once these are her real products

const PRODUCTS = [
  { id: "print-a4",   name: "Signed print, A4",     price: 350, category: "Prints",
    note: "Black and white portrait, signed on the front.", img: "" },
  { id: "print-a3",   name: "Signed print, A3",     price: 550, category: "Prints",
    note: "Large-format portrait on matte art paper, signed.", img: "" },
  { id: "zine",       name: "Zine, Vol. 1",         price: 280, category: "Prints",
    note: "40 pages of behind-the-scenes photos from set.", img: "" },
  { id: "tee",        name: "Logo T-shirt",         price: 390, category: "Merch",
    note: "Heavy cotton, cursive K on the chest.", sizes: ["S", "M", "L", "XL"], img: "" },
  { id: "cap",        name: "Embroidered cap",      price: 260, category: "Merch",
    note: "Washed cotton with the cursive K.", img: "" },
  { id: "tote",       name: "Canvas tote",          price: 220, category: "Merch",
    note: "Roomy everyday bag in natural canvas.", img: "" },
  { id: "wallpapers", name: "Phone wallpaper pack", price: 60,  category: "Digital",
    note: "Ten photos sized for your phone, sent by email.", digital: true, img: "" }
];
