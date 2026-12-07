/** Tailwind v3 config — dipakai untuk rebuild css/tailwind.css
 *  (lihat README bagian "Rebuild Tailwind"). Jalankan dari root repo:
 *    npx tailwindcss -i ./tailwind.input.css -o ./css/tailwind.css --minify
 *  Content path memindai index.html + js/* supaya semua class yang dipakai
 *  (termasuk yang dibentuk dinamis di JS sebagai string literal) tercakup.
 */
module.exports = {
  content: ["./index.html", "./js/**/*.js"],
  theme: { extend: {} },
  plugins: []
};
