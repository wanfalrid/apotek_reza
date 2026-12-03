/** Required on every consultation screen for buyers. */
export function ConsultDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <p role="note" className={`rounded-2xl bg-accent-50 text-accent-700 ${compact ? 'px-4 py-2.5 text-[0.85rem]' : 'px-5 py-4 text-[0.92rem]'} leading-relaxed`}>
      <span className="font-semibold">Konsultasi apoteker bukan pengganti pemeriksaan dokter.</span> Dalam keadaan darurat (sesak napas, nyeri dada, pingsan,
      kejang, perdarahan hebat, keracunan), segera ke IGD terdekat atau hubungi <a href="tel:119" className="font-semibold underline">119</a>.
    </p>
  )
}
