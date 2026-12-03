import { useEffect, useId, useState } from 'react'
import { errorMessage } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { usePrescriptions, useUploadPrescription } from '../../lib/shop'
import { IconUpload } from '../Icons'
import { Alert } from '../ui/Alert'
import { Spinner } from '../ui/Spinner'

const MAX_MB = 8
const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,application/pdf'

/** Choose a previously uploaded prescription or upload a new photo/PDF. */
export function PrescriptionPicker({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const prescriptions = usePrescriptions()
  const upload = useUploadPrescription()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const inputId = useId()

  const usable = (prescriptions.data ?? []).filter((p) => p.status !== 'ditolak')

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const pick = (f: File | undefined) => {
    setLocalError(null)
    if (!f) return setFile(null)
    if (f.size > MAX_MB * 1024 * 1024) return setLocalError(`Ukuran file maksimal ${MAX_MB} MB.`)
    setFile(f)
  }

  const send = () => {
    if (!file) return
    upload.mutate(
      { file, patient_note: note.trim() || undefined },
      {
        onSuccess: (p) => {
          onChange(p.id)
          setFile(null)
          setNote('')
        },
      },
    )
  }

  return (
    <div className="space-y-4">
      {usable.length > 0 && (
        <fieldset>
          <legend className="text-[0.9rem] font-medium">Resep yang sudah diunggah</legend>
          <ul className="mt-2 space-y-2">
            {usable.map((p) => (
              <li key={p.id}>
                <label
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                    value === p.id ? 'border-primary bg-primary-50' : 'border-line bg-white hover:border-primary/40'
                  }`}
                >
                  <input type="radio" name="prescription" className="size-4 accent-primary" checked={value === p.id} onChange={() => onChange(p.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.original_name}</span>
                    <span className="text-[0.83rem] text-ink-mute">
                      Diunggah {formatDate(p.created_at)} · {p.status_label}
                    </span>
                  </span>
                  <a href={p.file_url} target="_blank" rel="noopener" className="text-[0.85rem] font-semibold text-primary" onClick={(e) => e.stopPropagation()}>
                    Lihat
                  </a>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <div className="rounded-2xl border border-dashed border-line bg-white p-4">
        <label htmlFor={inputId} className="flex cursor-pointer items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary">
            <IconUpload className="size-5" />
          </span>
          <span>
            <span className="block font-semibold text-primary">{usable.length ? 'Unggah resep lain' : 'Unggah foto resep'}</span>
            <span className="text-[0.83rem] text-ink-mute">JPG, PNG, WEBP, HEIC, atau PDF. Maksimal {MAX_MB} MB.</span>
          </span>
        </label>
        <input id={inputId} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />

        {localError && <p className="mt-3 text-[0.88rem] font-medium text-accent-700">{localError}</p>}

        {file && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3">
              {preview ? (
                <img src={preview} alt="Pratinjau resep" className="size-20 rounded-xl object-cover" />
              ) : (
                <span className="grid size-20 place-items-center rounded-xl bg-primary-50 text-[0.8rem] font-semibold text-primary">PDF</span>
              )}
              <p className="min-w-0 flex-1 truncate text-[0.9rem]">{file.name}</p>
            </div>
            <label className="block text-[0.9rem] font-medium">
              Catatan untuk apoteker (opsional)
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                className="mt-1.5 block h-11 w-full rounded-xl border border-line px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                placeholder="Misalnya: resep dari dr. … untuk ibu saya"
              />
            </label>
            {upload.isError && <Alert>{errorMessage(upload.error)}</Alert>}
            <button type="button" className="btn btn-primary" onClick={send} disabled={upload.isPending}>
              {upload.isPending && <Spinner className="size-4" />}
              Unggah resep
            </button>
          </div>
        )}
      </div>
      {prescriptions.isPending && (
        <p className="flex items-center gap-2 text-[0.9rem] text-ink-soft">
          <Spinner className="size-4 text-primary" /> Memuat resep…
        </p>
      )}
    </div>
  )
}
