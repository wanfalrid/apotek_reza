const STEPS = [
  {
    title: 'Pilih produk, atau siapkan resep',
    body: 'Cari di katalog dan masukkan ke keranjang. Untuk obat resep, siapkan foto resep dokter.',
  },
  {
    title: 'Checkout: ambil atau antar',
    body: 'Pilih ambil di apotek, atau diantar staf kami ke alamat dalam radius 10 km. Ongkir langsung terlihat.',
  },
  {
    title: 'Resep diperiksa, lalu bayar',
    body: 'Bila ada obat resep, apoteker memeriksanya dulu. Setelah disetujui, Anda memilih cara bayar.',
  },
  {
    title: 'Ambil atau terima di rumah',
    body: 'Pesanan dikemas di apotek. Ambil dengan menunjukkan kode pesanan, atau ikuti status pengantarannya.',
  },
]

export function HowToOrder() {
  return (
    <section
      id="cara-pesan"
      aria-labelledby="cara-pesan-title"
      className="relative flex min-h-[140vh] items-center py-[18vh]"
    >
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="ml-auto max-w-[36rem]">
          <header data-reveal>
            <p className="eyebrow">04 · Cara pesan</p>
            <h2
              id="cara-pesan-title"
              className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]"
            >
              Empat langkah, dari katalog sampai ke tangan Anda.
            </h2>
          </header>

          <ol className="panel mt-9 divide-y divide-line rounded-[2rem] px-6 sm:px-8" data-reveal>
            {STEPS.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-x-2 py-6">
                <span className="font-display text-[1.6rem] leading-none font-semibold tracking-[-0.03em] text-primary tabular-nums">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[1.08rem] font-semibold tracking-[-0.01em]">{step.title}</h3>
                  <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
