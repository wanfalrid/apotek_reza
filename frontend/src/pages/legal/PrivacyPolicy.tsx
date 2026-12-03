import { useSiteInfo } from '../../lib/siteInfo'
import { LegalLayout, Section } from './LegalLayout'

export default function PrivacyPolicy() {
  const { site, waLink } = useSiteInfo()
  const contact = (
    <a href={waLink('Halo Apotek Reza, saya ingin bertanya tentang data pribadi saya.')} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
      WhatsApp apotek
    </a>
  )

  return (
    <LegalLayout
      title="Kebijakan Privasi"
      intro={
        <p>
          Kebijakan ini menjelaskan data apa yang dikumpulkan {site.name} ({site.address}) saat Anda memakai situs ini, untuk apa, kepada siapa
          dibagikan, berapa lama disimpan, dan hak Anda atas data tersebut sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data
          Pribadi. Sebagian data yang kami olah adalah data kesehatan (resep dan isi konsultasi), yang kami perlakukan sebagai data pribadi yang
          bersifat spesifik.
        </p>
      }
    >
      <Section n={1} title="Data yang kami kumpulkan">
        <ul>
          <li>
            <strong>Akun:</strong> nama, email, nomor HP, dan password (disimpan dalam bentuk hash, tidak dapat dibaca siapa pun).
          </li>
          <li>
            <strong>Alamat pengantaran:</strong> alamat, patokan, nama dan nomor penerima, serta titik lokasi yang Anda pilih di peta.
          </li>
          <li>
            <strong>Pesanan:</strong> produk, jumlah, harga, cara terima, cara bayar, dan riwayat status.
          </li>
          <li>
            <strong>Resep:</strong> foto atau PDF resep dokter yang Anda unggah, beserta catatan dan hasil pemeriksaan apoteker.
          </li>
          <li>
            <strong>Konsultasi:</strong> pertanyaan, pesan, dan foto yang Anda kirim, serta ringkasan dari apoteker.
          </li>
          <li>
            <strong>Pembayaran:</strong> status dan jenis pembayaran. Data kartu, rekening, atau dompet digital Anda diproses langsung oleh Midtrans
            dan tidak disimpan oleh kami.
          </li>
          <li>
            <strong>Lokasi kurir:</strong> bila Anda staf kurir, posisi GPS Anda dikirim hanya selama status pesanan &ldquo;sedang diantar&rdquo;.
          </li>
          <li>
            <strong>Data teknis:</strong> cookie sesi untuk menjaga Anda tetap masuk dan melindungi formulir (CSRF), serta catatan server berisi alamat
            IP dan waktu akses untuk keamanan. Kami tidak memakai cookie iklan atau alat analitik pihak ketiga.
          </li>
        </ul>
      </Section>

      <Section n={2} title="Untuk apa data dipakai">
        <ul>
          <li>Memproses pesanan, menghitung ongkir dan jangkauan antar, serta mengantar pesanan.</li>
          <li>Memeriksa resep sebelum obat keras diserahkan, sesuai kewajiban pelayanan kefarmasian.</li>
          <li>Menjawab konsultasi Anda dengan apoteker.</li>
          <li>Mengirim pemberitahuan status pesanan dan konsultasi lewat situs, email, dan (bila diaktifkan) WhatsApp.</li>
          <li>Menjaga keamanan akun dan mencegah penyalahgunaan.</li>
          <li>Memenuhi kewajiban hukum, termasuk pencatatan transaksi dan dokumen kefarmasian.</li>
        </ul>
        <p>Kami tidak menjual data Anda dan tidak memakainya untuk iklan.</p>
      </Section>

      <Section n={3} title="Dasar pemrosesan">
        <p>
          Kami memproses data atas dasar persetujuan yang Anda berikan saat mendaftar, untuk melaksanakan pesanan yang Anda buat, serta untuk
          memenuhi kewajiban hukum apotek. Persetujuan dapat Anda tarik kapan saja (lihat bagian 7); penarikan tidak memengaruhi pemrosesan yang
          sudah dilakukan sebelumnya atau yang wajib kami lakukan menurut hukum.
        </p>
      </Section>

      <Section n={4} title="Siapa yang dapat melihat data Anda">
        <ul>
          <li>
            <strong>Apoteker {site.name}:</strong> resep, pesanan, dan konsultasi yang mereka tangani.
          </li>
          <li>
            <strong>Kurir {site.name}:</strong> hanya nama penerima, nomor HP, alamat, dan isi pesanan yang ditugaskan kepadanya.
          </li>
          <li>
            <strong>Admin {site.name}:</strong> untuk mengelola toko; akses ke isi konsultasi hanya untuk membaca bila diperlukan.
          </li>
          <li>
            <strong>Penyedia layanan:</strong> Midtrans (pembayaran online), penyedia email (pengiriman notifikasi), penyedia server tempat situs
            ini berjalan, dan OpenStreetMap (gambar peta; server peta menerima alamat IP dan area peta yang ditampilkan). Mereka hanya menerima data
            yang diperlukan untuk layanannya.
          </li>
          <li>Pihak berwenang, bila diwajibkan oleh peraturan perundang-undangan.</li>
        </ul>
        <p>Pelanggan lain tidak pernah dapat melihat pesanan, resep, alamat, atau konsultasi Anda.</p>
      </Section>

      <Section n={5} title="Lokasi penyimpanan dan keamanan">
        <p>
          Data disimpan di server pusat data di Singapura. Kami melindunginya dengan koneksi terenkripsi (HTTPS), password yang di-hash, pembatasan
          akses berdasarkan peran, penyimpanan resep dan foto di area yang tidak dapat diakses publik, serta cadangan harian. Tidak ada sistem yang
          sepenuhnya bebas risiko; bila terjadi kegagalan pelindungan data yang memengaruhi Anda, kami akan memberi tahu Anda sesuai ketentuan yang
          berlaku.
        </p>
      </Section>

      <Section n={6} title="Berapa lama data disimpan">
        <ul>
          <li>Lokasi GPS kurir dihapus otomatis 30 hari setelah dicatat, dan tidak lagi ditampilkan setelah pesanan selesai.</li>
          <li>
            Resep, catatan konsultasi, dan data pesanan disimpan selama diperlukan untuk pelayanan dan selama masa penyimpanan dokumen yang diwajibkan
            peraturan kefarmasian dan perpajakan.
          </li>
          <li>Cadangan harian disimpan 14 hari, lalu dihapus.</li>
          <li>Data akun disimpan selama akun aktif, atau sampai Anda meminta penghapusan sepanjang tidak ada kewajiban hukum untuk menyimpannya.</li>
        </ul>
      </Section>

      <Section n={7} title="Hak Anda">
        <p>Anda berhak untuk:</p>
        <ul>
          <li>mendapatkan informasi dan salinan data pribadi Anda;</li>
          <li>memperbaiki data yang tidak akurat (nama dan nomor HP dapat diubah sendiri di halaman Akun);</li>
          <li>meminta penghapusan data atau akun;</li>
          <li>menarik persetujuan pemrosesan data;</li>
          <li>mengajukan keberatan atas pemrosesan tertentu.</li>
        </ul>
        <p>
          Ajukan permintaan melalui {contact}. Kami dapat meminta verifikasi identitas sebelum menindaklanjutinya, dan akan menanggapi dalam waktu yang
          wajar sesuai ketentuan yang berlaku.
        </p>
      </Section>

      <Section n={8} title="Anak-anak">
        <p>
          Akun dibuat oleh orang dewasa. Bila Anda memesan atau berkonsultasi untuk anak, Anda sebagai orang tua atau wali bertanggung jawab atas data
          anak yang Anda berikan.
        </p>
      </Section>

      <Section n={9} title="Perubahan kebijakan">
        <p>
          Bila kebijakan ini berubah, versi baru ditampilkan di halaman ini dengan tanggal berlaku yang baru. Untuk perubahan penting, kami juga akan
          memberi tahu lewat situs atau email.
        </p>
      </Section>

      <Section n={10} title="Kontak">
        <p>
          {site.name}, {site.address}. Apoteker penanggung jawab: {site.pharmacist.name}. Hubungi kami melalui {contact}.
        </p>
      </Section>
    </LegalLayout>
  )
}
