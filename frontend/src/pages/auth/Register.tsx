import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Spinner'
import { applyServerErrors } from '../../lib/api'
import { useRegister } from '../../lib/auth'
import { AuthLayout } from './AuthLayout'
import { registerSchema } from './schemas'

type Values = z.input<typeof registerSchema>
type Output = z.output<typeof registerSchema>

export default function Register() {
  const navigate = useNavigate()
  const signup = useRegister()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, Output>({ resolver: zodResolver(registerSchema), defaultValues: { accept_terms: false } })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const user = await signup.mutateAsync(values)
      navigate(user.home_path, { replace: true })
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'email', 'phone', 'password', 'password_confirmation', 'accept_terms'])
    }
  })

  return (
    <AuthLayout
      title="Daftar"
      subtitle="Buat akun untuk memesan obat, mengunggah resep, dan berkonsultasi dengan apoteker."
      footer={
        <>
          Sudah punya akun?{' '}
          <Link to="/masuk" className="font-semibold text-primary underline-offset-4 hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        <Field label="Nama lengkap" autoComplete="name" error={errors.name} {...register('name')} />
        <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email} {...register('email')} />
        <Field
          label="Nomor HP (WhatsApp)"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="081234567890"
          hint="Untuk konfirmasi pesanan dan pengantaran."
          error={errors.phone}
          {...register('phone')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter, berisi huruf dan angka."
          error={errors.password}
          {...register('password')}
        />
        <Field
          label="Ulangi password"
          type="password"
          autoComplete="new-password"
          error={errors.password_confirmation}
          {...register('password_confirmation')}
        />
        <div>
          <label className="flex items-start gap-3 text-[0.92rem] leading-relaxed">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-primary"
              aria-invalid={errors.accept_terms ? true : undefined}
              aria-describedby={errors.accept_terms ? 'terms-error' : undefined}
              {...register('accept_terms')}
            />
            <span>
              Saya menyetujui{' '}
              <Link to="/syarat-layanan" target="_blank" className="font-semibold text-primary underline-offset-2 hover:underline">
                Syarat Layanan
              </Link>{' '}
              dan{' '}
              <Link to="/kebijakan-privasi" target="_blank" className="font-semibold text-primary underline-offset-2 hover:underline">
                Kebijakan Privasi
              </Link>
              , termasuk pengolahan data resep dan konsultasi kesehatan saya untuk melayani pesanan.
            </span>
          </label>
          {errors.accept_terms?.message && (
            <p id="terms-error" className="mt-1.5 text-[0.83rem] font-medium text-accent-700">
              {errors.accept_terms.message}
            </p>
          )}
        </div>
        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full disabled:opacity-70">
          {isSubmitting && <Spinner className="size-4" />}
          Buat akun
        </button>
      </form>
    </AuthLayout>
  )
}
