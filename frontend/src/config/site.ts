/**
 * CADANGAN data usaha Apotek Reza. Data yang tampil diambil dari "Pengaturan toko" di panel admin
 * (GET /api/store, lihat lib/siteInfo.ts); nilai di sini hanya dipakai selama API belum termuat
 * atau tidak bisa dihubungi. Kolom kosong ('') tidak ditampilkan.
 */
export const site = {
  name: 'Apotek Reza',
  area: 'Sindangkasih, Purwakarta, Jawa Barat',

  pharmacist: {
    name: 'Usep Supriatna, S.Farm., Apt.',
    role: 'Pemilik & Apoteker Penanggung Jawab',
  },

  /**
   * Nomor WhatsApp apotek, format internasional tanpa "+" dan tanpa spasi, contoh: 6281234567890.
   * Selama masih kosong, tombol WhatsApp membuka pilihan kontak di WhatsApp (pesan sudah terisi)
   * agar tidak pernah mengarah ke nomor orang lain.
   */
  whatsapp: '',

  /** Alamat jalan lengkap. Kosong = hanya menampilkan `area`. */
  streetAddress: '',

  /** Tautan Google Maps ke lokasi apotek. Kosong = pencarian "Apotek Reza Sindangkasih Purwakarta". */
  mapsUrl: '',

  /** Jam buka, contoh: [{ days: 'Senin–Sabtu', hours: '07.00–21.00' }]. Kosong = baris disembunyikan. */
  openingHours: [] as { days: string; hours: string }[],

  /** Nomor izin, tampil di footer bila diisi. */
  licenses: {
    sia: '', // Surat Izin Apotek
    sipa: '', // Surat Izin Praktik Apoteker
  },

  deliveryRadiusKm: 10,
} as const

export function waLink(message: string): string {
  const text = encodeURIComponent(message)
  const number = site.whatsapp.replace(/\D/g, '')
  return number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`
}

export function mapsLink(): string {
  if (site.mapsUrl) return site.mapsUrl
  const q = encodeURIComponent(`${site.name} ${site.area}`)
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}

export const messages = {
  general: 'Halo Apotek Reza, saya ingin memesan obat.',
  prescription:
    'Halo Apotek Reza, saya ingin mengirim foto resep untuk diverifikasi. Foto resep saya lampirkan setelah pesan ini.',
  catalog: (category: string) =>
    `Halo Apotek Reza, saya ingin menanyakan produk kategori "${category}".`,
  delivery: 'Halo Apotek Reza, apakah alamat saya masuk area antar 10 km? Alamat saya: ',
}
