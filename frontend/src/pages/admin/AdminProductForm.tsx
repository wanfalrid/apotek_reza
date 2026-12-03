import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormSection, SelectField, TextareaField } from '../../components/admin/FormBits'
import { AppShell, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { FullPageLoader, Spinner } from '../../components/ui/Spinner'
import { applyServerErrors, errorMessage } from '../../lib/api'
import { useAdminCategories, useAdminProduct, useDeleteProduct, useSaveProduct } from '../../lib/admin'
import { ADMIN_NAV } from './nav'

const MAX_IMAGE = 3 * 1024 * 1024

const schema = z.object({
  name: z.string().trim().min(2, 'Nama produk minimal 2 karakter.').max(150),
  category_id: z.string().min(1, 'Pilih kategori.'),
  golongan: z.enum(['', 'bebas', 'bebas_terbatas', 'keras']),
  requires_prescription: z.boolean(),
  price: z.coerce.number<string>().int('Harga dalam rupiah, tanpa desimal.').min(0, 'Harga tidak boleh negatif.'),
  stock: z.coerce.number<string>().int('Stok harus bilangan bulat.').min(0, 'Stok tidak boleh negatif.'),
  unit: z.string().trim().min(1, 'Isi satuan, misalnya "strip isi 10".').max(30),
  description: z.string().max(2000),
  dosage: z.string().max(1000),
  warnings: z.string().max(1000),
  is_active: z.boolean(),
})
type Input = z.input<typeof schema>
type Values = z.output<typeof schema>
const FIELDS = ['name', 'category_id', 'golongan', 'requires_prescription', 'price', 'stock', 'unit', 'description', 'dosage', 'warnings', 'is_active'] as const

export default function AdminProductForm() {
  const { id } = useParams()
  const productId = id && id !== 'baru' ? Number(id) : undefined
  const navigate = useNavigate()
  const product = useAdminProduct(productId)
  const categories = useAdminCategories()
  const save = useSaveProduct()
  const remove = useDeleteProduct()

  const [image, setImage] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', category_id: '', golongan: '', requires_prescription: false, price: '', stock: '0', unit: '', description: '', dosage: '', warnings: '', is_active: true },
  })
  const { register, handleSubmit, reset, watch, setValue, setError, formState } = form

  useEffect(() => {
    const p = product.data
    if (!p) return
    reset({
      name: p.name,
      category_id: String(p.category_id),
      golongan: p.golongan ?? '',
      requires_prescription: p.requires_prescription,
      price: String(p.price),
      stock: String(p.stock),
      unit: p.unit,
      description: p.description ?? '',
      dosage: p.dosage ?? '',
      warnings: p.warnings ?? '',
      is_active: p.is_active,
    })
  }, [product.data, reset])

  useEffect(() => {
    if (!image) return setPreview(null)
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  const golongan = watch('golongan')
  const keras = golongan === 'keras'
  useEffect(() => {
    if (keras) setValue('requires_prescription', true)
  }, [keras, setValue])

  if (productId && product.isPending) return <AppShell area="Admin" nav={ADMIN_NAV}><FullPageLoader /></AppShell>
  if (productId && product.isError) return <AppShell area="Admin" nav={ADMIN_NAV}><Alert>{errorMessage(product.error)}</Alert></AppShell>

  const submit = handleSubmit((v) => {
    setSaved(false)
    const body = new FormData()
    for (const key of FIELDS) {
      const value = v[key]
      body.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value))
    }
    if (image) body.append('image', image)
    if (removeImage && !image) body.append('remove_image', '1')
    save.mutate(
      { id: productId, body },
      {
        onSuccess: (p) => {
          setImage(null)
          setRemoveImage(false)
          setSaved(true)
          if (!productId) navigate(`/admin/produk/${p.id}`, { replace: true })
        },
        onError: (e) => applyServerErrors(e, setError, FIELDS),
      },
    )
  })

  const currentImage = preview ?? (removeImage ? null : product.data?.image_url)

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader
        title={productId ? 'Ubah produk' : 'Tambah produk'}
        description={
          <Link to="/admin/produk" className="font-semibold text-primary">
            ← Kembali ke daftar produk
          </Link>
        }
      />

      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="space-y-6">
          <FormSection title="Data produk">
            <Field label="Nama produk" error={formState.errors.name} {...register('name')} />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField label="Kategori" error={formState.errors.category_id} {...register('category_id')}>
                <option value="">Pilih kategori</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.is_active ? '' : ' (nonaktif)'}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Golongan obat"
                hint="Narkotika dan psikotropika tidak dijual online."
                error={formState.errors.golongan}
                {...register('golongan')}
              >
                <option value="">Bukan obat (vitamin, alkes, dll.)</option>
                <option value="bebas">Obat bebas (lingkaran hijau)</option>
                <option value="bebas_terbatas">Obat bebas terbatas (lingkaran biru)</option>
                <option value="keras">Obat keras (huruf K merah)</option>
              </SelectField>
            </div>
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-primary" disabled={keras} {...register('requires_prescription')} />
              <span>
                <span className="block font-medium">Hanya dengan resep dokter</span>
                <span className="text-[0.88rem] text-ink-soft">
                  {keras
                    ? 'Obat keras selalu butuh resep.'
                    : 'Produk resep tidak pernah tampil di beranda atau promo, dan baru bisa dibayar setelah resep disetujui apoteker.'}
                </span>
              </span>
            </label>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Harga (Rp)" inputMode="numeric" hint="Mengikuti HET." error={formState.errors.price} {...register('price')} />
              <Field label="Stok" inputMode="numeric" error={formState.errors.stock} {...register('stock')} />
              <Field label="Satuan" placeholder="strip isi 10" error={formState.errors.unit} {...register('unit')} />
            </div>
          </FormSection>

          <FormSection title="Informasi untuk pembeli">
            <TextareaField label="Kegunaan / deskripsi" rows={4} error={formState.errors.description} {...register('description')} />
            <TextareaField label="Aturan pakai" error={formState.errors.dosage} {...register('dosage')} />
            <TextareaField label="Peringatan" error={formState.errors.warnings} {...register('warnings')} />
          </FormSection>
        </div>

        <div className="space-y-6">
          <FormSection title="Foto">
            <div className="aspect-square overflow-hidden rounded-2xl bg-surface-2">
              {currentImage ? (
                <img src={currentImage} alt="" className="size-full object-cover" />
              ) : (
                <p className="grid size-full place-items-center px-6 text-center text-[0.9rem] text-ink-mute">Belum ada foto. Halaman toko memakai ikon kategori.</p>
              )}
            </div>
            <div>
              <label htmlFor="foto" className="block text-[0.9rem] font-medium">
                Unggah foto
              </label>
              <input
                id="foto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="mt-1.5 block w-full text-[0.9rem] file:mr-3 file:rounded-full file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-semibold file:text-primary"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  setImageError(null)
                  if (f && f.size > MAX_IMAGE) {
                    setImageError('Ukuran foto maksimal 3 MB.')
                    e.target.value = ''
                    return
                  }
                  setImage(f)
                }}
              />
              <p className="mt-1.5 text-[0.83rem] text-ink-mute">JPG, PNG, atau WebP, maks. 3 MB. Foto persegi paling rapi.</p>
              {imageError && <p className="mt-1.5 text-[0.83rem] font-medium text-accent-700">{imageError}</p>}
            </div>
            {product.data?.image_url && !image && (
              <label className="flex items-center gap-2 text-[0.92rem]">
                <input type="checkbox" className="size-4 accent-primary" checked={removeImage} onChange={(e) => setRemoveImage(e.target.checked)} />
                Hapus foto saat ini
              </label>
            )}
          </FormSection>

          <FormSection title="Penjualan">
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-primary" {...register('is_active')} />
              <span>
                <span className="block font-medium">Dijual di toko online</span>
                <span className="text-[0.88rem] text-ink-soft">Matikan untuk menyembunyikan produk tanpa menghapus riwayatnya.</span>
              </span>
            </label>
          </FormSection>

          {save.isError && !Object.keys(formState.errors).length && <Alert>{errorMessage(save.error)}</Alert>}
          {saved && <Alert tone="success">Produk tersimpan.</Alert>}

          <button type="submit" className="btn btn-primary w-full" disabled={save.isPending}>
            {save.isPending && <Spinner className="size-4" />}
            {productId ? 'Simpan perubahan' : 'Tambah produk'}
          </button>

          {productId && (
            <div className="rounded-2xl border border-line p-4">
              <p className="text-[0.9rem] text-ink-soft">Hapus hanya bisa untuk produk yang belum pernah dipesan.</p>
              {remove.isError && (
                <div className="mt-3">
                  <Alert>{errorMessage(remove.error)}</Alert>
                </div>
              )}
              <button
                type="button"
                className="mt-3 rounded-full px-3 py-2 text-[0.9rem] font-semibold text-accent-700 hover:bg-accent-50"
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Hapus "${product.data?.name}"? Tindakan ini tidak bisa dibatalkan.`)) {
                    remove.mutate(productId, { onSuccess: () => navigate('/admin/produk', { replace: true }) })
                  }
                }}
              >
                Hapus produk
              </button>
            </div>
          )}
        </div>
      </form>
    </AppShell>
  )
}
