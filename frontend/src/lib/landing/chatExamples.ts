import type { ChatTopic } from '../store'

export type ChatLine = { from: 'pembeli' | 'apoteker'; text: string }

/**
 * Example conversations for the landing page, clearly labelled "Contoh percakapan".
 * No real people, no specific doses: the pharmacist asks for what they need and points to
 * the label, a doctor, or the emergency number when that is the right answer.
 */
export const CHAT_EXAMPLES: Record<ChatTopic, ChatLine[]> = {
  penggunaan_obat: [
    { from: 'pembeli', text: 'Obat maag tablet kunyah diminum sebelum atau sesudah makan?' },
    { from: 'apoteker', text: 'Tergantung jenisnya. Boleh kirim foto kemasannya? Aturan pakainya saya bacakan.' },
    { from: 'pembeli', text: 'Boleh barengan obat lain?' },
    { from: 'apoteker', text: 'Sebaiknya diberi jeda karena bisa mengganggu penyerapan. Sebutkan obat lain yang sedang diminum, nanti saya cek.' },
  ],
  dosis: [
    { from: 'pembeli', text: 'Anak saya 4 tahun demam. Berapa takaran sirup penurun panasnya?' },
    { from: 'apoteker', text: 'Takaran anak dihitung dari berat badan dan kekuatan sirupnya. Berapa berat badannya, dan sirup apa yang ada di rumah?' },
    { from: 'pembeli', text: '16 kg, sirup paracetamol.' },
    { from: 'apoteker', text: 'Baik, saya hitungkan sesuai kemasannya dan saya tuliskan di sini, lengkap dengan jarak minumnya.' },
  ],
  efek_samping: [
    { from: 'pembeli', text: 'Setelah minum antibiotik dari dokter, perut saya mual. Wajar?' },
    { from: 'apoteker', text: 'Mual bisa terjadi. Bila aturan pakainya membolehkan, minum setelah makan. Jangan dihentikan sendiri.' },
    { from: 'pembeli', text: 'Kalau muncul gatal dan bentol?' },
    { from: 'apoteker', text: 'Itu bisa tanda alergi: hentikan dan periksa ke dokter. Bila sesak atau wajah bengkak, segera ke IGD atau hubungi 119.' },
  ],
  interaksi: [
    { from: 'pembeli', text: 'Saya minum obat darah tinggi dari dokter. Boleh minum obat flu yang dijual bebas?' },
    { from: 'apoteker', text: 'Beberapa obat flu mengandung dekongestan yang bisa menaikkan tekanan darah. Boleh tahu obat dari dokternya?' },
    { from: 'pembeli', text: 'Tablet kecil, sekali sehari. Ini fotonya.' },
    { from: 'apoteker', text: 'Terima kasih. Saya sarankan obat flu tanpa dekongestan; pilihannya saya kirim di sini.' },
  ],
}

export const CHAT_TOPICS: { value: ChatTopic; label: string }[] = [
  { value: 'penggunaan_obat', label: 'Penggunaan obat' },
  { value: 'dosis', label: 'Dosis' },
  { value: 'efek_samping', label: 'Efek samping' },
  { value: 'interaksi', label: 'Interaksi obat' },
]
