<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * DATA CONTOH. Generic products to try the shop with. Prices are rough examples, not HET;
 * replace them with the pharmacy's real catalogue and prices before going live.
 * No narcotics or psychotropics: those are never sold online.
 */
class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['obat-bebas', 'Obat bebas & bebas terbatas', 'tablet', 'Obat berlogo lingkaran hijau dan biru untuk keluhan ringan.'],
            ['obat-resep', 'Obat resep', 'prescription', 'Obat keras, hanya diserahkan dengan resep dokter yang sudah diverifikasi apoteker.'],
            ['vitamin-suplemen', 'Vitamin & suplemen', 'vitamin', 'Vitamin dan suplemen harian.'],
            ['alat-kesehatan', 'Alat kesehatan', 'device', 'Alat ukur, perlengkapan luka, dan isi kotak P3K.'],
            ['personal-care', 'Personal care', 'care', 'Perawatan kulit, kebersihan, dan perawatan gigi.'],
            ['ibu-anak', 'Kebutuhan ibu & anak', 'baby', 'Perlengkapan merawat bayi dan anak.'],
        ];

        $ids = [];
        foreach ($categories as $i => [$slug, $name, $icon, $description]) {
            $ids[$slug] = Category::updateOrCreate(['slug' => $slug], [
                'name' => $name, 'icon' => $icon, 'description' => $description, 'sort_order' => $i, 'is_active' => true,
            ])->id;
        }

        $sesuaiResep = 'Sesuai resep dan petunjuk dokter.';
        $peringatanResep = 'Obat keras. Hanya dengan resep dokter. Jangan menghentikan atau mengubah dosis tanpa berkonsultasi dengan dokter.';

        $products = [
            // [category, name, golongan, price, stock, unit, description, dosage, warnings]
            ['obat-bebas', 'Paracetamol 500 mg tablet', 'bebas', 5000, 120, 'strip isi 10',
                'Meredakan demam dan nyeri ringan hingga sedang, seperti sakit kepala dan sakit gigi.',
                'Dewasa: 1–2 tablet tiap 4–6 jam bila perlu. Maksimal 8 tablet (4 gram) sehari.',
                'Jangan melebihi dosis. Hati-hati pada penderita gangguan hati dan peminum alkohol. Jangan dipakai bersama obat lain yang mengandung paracetamol.'],
            ['obat-bebas', 'Paracetamol sirup anak 120 mg/5 mL', 'bebas', 12000, 40, 'botol 60 mL',
                'Penurun demam dan pereda nyeri untuk anak.',
                'Ikuti tabel dosis menurut usia atau berat badan pada kemasan. Gunakan sendok takar yang tersedia.',
                'Jangan melebihi dosis. Bila demam lebih dari 3 hari, segera periksakan ke dokter.'],
            ['obat-bebas', 'Antasida DOEN tablet kunyah', 'bebas', 4000, 80, 'strip isi 10',
                'Mengurangi gejala kelebihan asam lambung: perih, kembung, dan mual.',
                'Dewasa: 1–2 tablet dikunyah, 3–4 kali sehari, 1 jam setelah makan dan sebelum tidur.',
                'Beri jarak 1–2 jam dengan obat lain. Hati-hati pada penderita gangguan ginjal.'],
            ['obat-bebas', 'Oralit 200 mL', 'bebas', 1500, 200, 'sachet',
                'Mengganti cairan dan elektrolit tubuh yang hilang karena diare atau muntah.',
                'Larutkan 1 sachet dalam 200 mL air matang. Minum sedikit-sedikit tetapi sering.',
                'Larutan yang sudah dibuat dibuang setelah 24 jam. Bila diare disertai darah atau tidak membaik, segera ke dokter.'],
            ['obat-bebas', 'Ibuprofen 200 mg tablet', 'bebas_terbatas', 8000, 60, 'strip isi 10',
                'Meredakan nyeri ringan hingga sedang dan menurunkan demam.',
                'Dewasa: 1–2 tablet tiap 4–6 jam sesudah makan. Maksimal 6 tablet sehari.',
                'Awas! Obat keras. Bacalah aturan pemakaiannya. Tidak untuk penderita tukak lambung, gangguan ginjal, atau ibu hamil trimester akhir.'],
            ['obat-bebas', 'Klorfeniramin maleat (CTM) 4 mg tablet', 'bebas_terbatas', 3000, 90, 'strip isi 10',
                'Meredakan gejala alergi seperti bersin, gatal, dan biduran.',
                'Dewasa: 1 tablet 3–4 kali sehari.',
                'Dapat menyebabkan kantuk. Jangan mengemudi atau menjalankan mesin setelah minum obat ini.'],
            ['obat-bebas', 'Gliseril guaiakolat 100 mg tablet', 'bebas_terbatas', 3500, 70, 'strip isi 10',
                'Membantu mengencerkan dahak pada batuk berdahak.',
                'Dewasa: 1–2 tablet 3 kali sehari.',
                'Bila batuk lebih dari 2 minggu atau disertai sesak napas, periksakan ke dokter.'],

            ['obat-resep', 'Amoksisilin 500 mg kapsul', 'keras', 8000, 50, 'strip isi 10',
                'Antibiotik untuk infeksi bakteri. Hanya dengan resep dokter.', $sesuaiResep,
                $peringatanResep.' Habiskan antibiotik sesuai resep walau sudah merasa sembuh. Beri tahu apoteker bila alergi penisilin.'],
            ['obat-resep', 'Amlodipin 5 mg tablet', 'keras', 6000, 60, 'strip isi 10',
                'Obat tekanan darah tinggi. Hanya dengan resep dokter.', $sesuaiResep, $peringatanResep],
            ['obat-resep', 'Metformin 500 mg tablet', 'keras', 5000, 60, 'strip isi 10',
                'Obat diabetes melitus tipe 2. Hanya dengan resep dokter.', $sesuaiResep, $peringatanResep],
            ['obat-resep', 'Omeprazol 20 mg kapsul', 'keras', 9000, 40, 'strip isi 10',
                'Obat untuk mengurangi produksi asam lambung. Hanya dengan resep dokter.', $sesuaiResep, $peringatanResep],

            ['vitamin-suplemen', 'Vitamin C 500 mg tablet', null, 25000, 60, 'botol isi 30',
                'Suplemen vitamin C untuk membantu memelihara daya tahan tubuh.', '1 tablet sehari sesudah makan.',
                'Hati-hati pada penderita batu ginjal dan gangguan lambung.'],
            ['vitamin-suplemen', 'Multivitamin dan mineral dewasa', null, 45000, 40, 'botol isi 30',
                'Membantu memenuhi kebutuhan vitamin dan mineral harian.', '1 tablet sehari sesudah makan.',
                'Bukan pengganti makanan bergizi seimbang.'],
            ['vitamin-suplemen', 'Vitamin D3 1000 IU kapsul lunak', null, 55000, 30, 'botol isi 30',
                'Suplemen vitamin D3.', '1 kapsul sehari sesudah makan.',
                'Konsultasikan dengan dokter atau apoteker bila sedang minum obat lain secara rutin.'],
            ['vitamin-suplemen', 'Tablet tambah darah (zat besi + asam folat)', 'bebas', 6000, 80, 'strip isi 10',
                'Membantu mencegah dan mengatasi anemia kurang zat besi.', '1 tablet sehari, sebaiknya malam hari.',
                'Dapat membuat tinja berwarna hitam. Jangan diminum bersama teh, kopi, atau susu.'],
            ['vitamin-suplemen', 'Minyak ikan omega-3 kapsul lunak', null, 60000, 25, 'botol isi 30',
                'Suplemen asam lemak omega-3.', '1 kapsul sehari sesudah makan.',
                'Hati-hati pada pengguna obat pengencer darah.'],

            ['alat-kesehatan', 'Termometer digital', null, 35000, 25, 'pcs',
                'Termometer digital untuk mengukur suhu tubuh lewat mulut atau ketiak.', 'Ikuti petunjuk pada kemasan.',
                'Bersihkan ujung termometer sebelum dan sesudah dipakai.'],
            ['alat-kesehatan', 'Tensimeter digital lengan atas', null, 350000, 8, 'pcs',
                'Alat ukur tekanan darah otomatis dengan manset lengan atas.', 'Ukur dalam keadaan duduk tenang, lengan sejajar jantung.',
                'Hasil pengukuran tidak menggantikan pemeriksaan dokter.'],
            ['alat-kesehatan', 'Masker medis 3 lapis', null, 30000, 50, 'kotak isi 50',
                'Masker sekali pakai tiga lapis dengan tali telinga.', 'Ganti masker setiap 4 jam atau bila basah.', null],
            ['alat-kesehatan', 'Kasa steril 16 × 16 cm', null, 12000, 40, 'kotak isi 10',
                'Kasa steril untuk menutup dan merawat luka.', 'Gunakan sekali pakai.', 'Jangan dipakai bila kemasan rusak.'],
            ['alat-kesehatan', 'Plester luka', null, 10000, 60, 'kotak isi 10',
                'Plester untuk menutup luka kecil.', null, null],
            ['alat-kesehatan', 'Kapas 100 g', null, 9000, 50, 'bungkus',
                'Kapas untuk keperluan kesehatan dan kebersihan.', null, null],

            ['personal-care', 'Hand sanitizer 100 mL', null, 15000, 50, 'botol',
                'Pembersih tangan berbahan alkohol tanpa bilas.', 'Tuang secukupnya dan ratakan di kedua tangan hingga kering.',
                'Mudah terbakar. Jauhkan dari api dan jangkauan anak-anak.'],
            ['personal-care', 'Tabir surya SPF 30', null, 45000, 30, 'tube 50 mL',
                'Melindungi kulit dari sinar matahari.', 'Oleskan 15 menit sebelum beraktivitas di luar ruangan. Ulangi tiap 2 jam.', null],
            ['personal-care', 'Minyak kayu putih 60 mL', null, 25000, 40, 'botol',
                'Membantu meredakan perut kembung dan gatal akibat gigitan serangga.', 'Oleskan secukupnya.',
                'Hanya untuk pemakaian luar. Hindari mata dan luka terbuka.'],
            ['personal-care', 'Pasta gigi untuk gigi sensitif', null, 25000, 40, 'tube 100 g',
                'Pasta gigi berfluoride untuk gigi sensitif.', 'Sikat gigi 2 kali sehari.', null],

            ['ibu-anak', 'Minyak telon 60 mL', null, 22000, 40, 'botol',
                'Memberi rasa hangat pada bayi dan anak.', 'Oleskan tipis di perut dan punggung.', 'Hanya untuk pemakaian luar.'],
            ['ibu-anak', 'Popok bayi celana ukuran M', null, 55000, 20, 'bungkus isi 20',
                'Popok sekali pakai model celana untuk bayi 7–12 kg.', null, null],
            ['ibu-anak', 'Sabun mandi cair bayi 200 mL', null, 18000, 30, 'botol',
                'Sabun mandi lembut untuk kulit bayi.', null, 'Hindari mata.'],
        ];

        foreach ($products as [$cat, $name, $golongan, $price, $stock, $unit, $description, $dosage, $warnings]) {
            Product::updateOrCreate(['slug' => Str::slug($name)], [
                'category_id' => $ids[$cat],
                'name' => $name,
                'golongan' => $golongan,
                'requires_prescription' => $golongan === 'keras',
                'price' => $price,
                'stock' => $stock,
                'unit' => $unit,
                'description' => $description,
                'dosage' => $dosage,
                'warnings' => $warnings,
                'is_active' => true,
            ]);
        }
    }
}
