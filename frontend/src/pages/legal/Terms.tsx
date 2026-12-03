import { Link } from 'react-router'
import { useSiteInfo } from '../../lib/siteInfo'
import { LegalLayout, Section } from './LegalLayout'

export default function Terms() {
  const { site, waLink } = useSiteInfo()

  return (
    <LegalLayout
      title="Syarat Layanan"
      intro={
        <p>
          Syarat ini berlaku untuk pemakaian situs {site.name}, termasuk belanja, pengantaran, dan konsultasi apoteker. Dengan membuat akun atau
          memesan, Anda menyetujui syarat ini dan{' '}
          <Link to="/kebijakan-privasi" className="font-semibold text-primary">
            Kebijakan Privasi
          </Link>
          .
        </p>
      }
    >
      <Section n={1} title="Akun">
        <ul>
          <li>Isi data yang benar, terutama nomor HP, karena dipakai apoteker dan kurir untuk menghubungi Anda.</li>
          <li>Jaga kerahasiaan password Anda. Aktivitas yang dilakukan dengan akun Anda menjadi tanggung jawab Anda.</li>
          <li>Kami dapat menonaktifkan akun yang dipakai untuk penyalahgunaan, misalnya resep palsu atau pesanan fiktif.</li>
        </ul>
      </Section>

      <Section n={2} title="Obat resep dan obat keras">
        <ul>
          <li>Obat keras (bertanda huruf K merah) hanya diserahkan dengan resep dokter yang sah.</li>
          <li>
            Setiap resep diperiksa apoteker sebelum pesanan bisa dibayar. Apoteker dapat menolak resep yang tidak terbaca, tidak lengkap, sudah tidak
            berlaku, atau diragukan keasliannya; pesanan tersebut dibatalkan dan stok dikembalikan.
          </li>
          <li>Narkotika dan psikotropika tidak dijual melalui situs ini.</li>
          <li>Apoteker dapat membatasi jumlah obat demi keamanan pasien.</li>
        </ul>
      </Section>

      <Section n={3} title="Harga, stok, dan pesanan">
        <ul>
          <li>Harga dan stok yang berlaku adalah yang tercatat saat pesanan dibuat. Harga dihitung ulang oleh sistem, bukan dari tampilan di perangkat Anda.</li>
          <li>Pesanan baru berlaku setelah muncul kode pesanan (contoh: AR-261203-XXXXXX) di halaman pesanan Anda.</li>
          <li>Bila terjadi kesalahan harga atau stok yang nyata, kami akan menghubungi Anda dan dapat membatalkan pesanan dengan pengembalian dana penuh.</li>
        </ul>
      </Section>

      <Section n={4} title="Pembayaran">
        <ul>
          <li>Pilihan: bayar online melalui Midtrans, tunai ke kurir (COD) untuk pesanan antar, atau bayar di kasir untuk pesanan ambil sendiri.</li>
          <li>Pesanan yang belum dibayar sampai batas waktu yang ditampilkan di halaman pesanan dibatalkan otomatis.</li>
          <li>Anda dapat membatalkan pesanan sendiri selama belum dibayar dan belum disiapkan.</li>
          <li>Bila pesanan yang sudah dibayar online dibatalkan oleh apotek, dana dikembalikan ke metode pembayaran semula.</li>
        </ul>
      </Section>

      <Section n={5} title="Pengambilan dan pengantaran">
        <ul>
          <li>Pesanan ambil sendiri diserahkan di apotek setelah Anda menunjukkan kode pesanan.</li>
          <li>
            Pengantaran dilakukan oleh staf {site.name} untuk alamat dalam radius {site.deliveryRadiusKm} km dari apotek. Ongkos kirim dihitung dari jarak
            dan ditampilkan sebelum Anda memesan.
          </li>
          <li>
            Selama pengantaran, posisi kurir ditampilkan di halaman pesanan Anda. Pastikan nomor HP dapat dihubungi dan ada penerima di alamat tujuan.
          </li>
          <li>Kurir dapat meminta Anda menunjukkan identitas dan mengambil foto bukti serah terima.</li>
        </ul>
      </Section>

      <Section n={6} title="Pengembalian">
        <p>
          Demi keamanan dan mutu, obat yang sudah diserahkan tidak dapat dikembalikan, kecuali bila produk yang diterima salah, rusak, atau kedaluwarsa.
          Laporkan dalam 1×24 jam setelah diterima melalui{' '}
          <a href={waLink('Halo Apotek Reza, saya ingin melaporkan masalah pada pesanan saya.')} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
            WhatsApp apotek
          </a>{' '}
          dengan menyertakan kode pesanan dan foto produk.
        </p>
      </Section>

      <Section n={7} title="Konsultasi apoteker">
        <ul>
          <li>
            Konsultasi memberi informasi tentang penggunaan obat dan tidak menggantikan pemeriksaan, diagnosis, atau resep dari dokter.
          </li>
          <li>
            <strong>Dalam keadaan darurat</strong> (sesak napas, nyeri dada, pingsan, kejang, perdarahan hebat, keracunan), jangan menunggu jawaban:
            segera ke IGD terdekat atau hubungi 119.
          </li>
          <li>Di luar jam operasional, pertanyaan dijawab pada jam kerja berikutnya.</li>
          <li>Berikan informasi yang jujur dan lengkap (usia, berat badan, obat lain, alergi) agar saran apoteker tepat.</li>
        </ul>
      </Section>

      <Section n={8} title="Batas tanggung jawab">
        <p>
          Kami berusaha agar informasi di situs akurat dan layanan berjalan baik, tetapi tidak menjamin situs selalu tersedia tanpa gangguan. Kami tidak
          bertanggung jawab atas kerugian akibat informasi yang tidak benar dari pengguna, penggunaan obat yang tidak sesuai anjuran apoteker atau
          dokter, atau gangguan di luar kendali kami. Hal ini tidak mengurangi hak Anda sebagai konsumen menurut peraturan yang berlaku.
        </p>
      </Section>

      <Section n={9} title="Hukum yang berlaku dan perubahan">
        <p>
          Syarat ini tunduk pada hukum Republik Indonesia. Kami dapat mengubah syarat ini; versi baru berlaku sejak ditampilkan di halaman ini dengan
          tanggal berlaku yang baru.
        </p>
      </Section>

      <Section n={10} title="Kontak">
        <p>
          {site.name}, {site.address}. Apoteker penanggung jawab: {site.pharmacist.name}.
        </p>
      </Section>
    </LegalLayout>
  )
}
