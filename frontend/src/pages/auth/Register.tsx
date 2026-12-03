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
  } = useForm<Values, unknown, Output>({ resolver: zodResolver(registerSchema) })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const user = await signup.mutateAsync(values)
      navigate(user.home_path, { replace: true })
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'email', 'phone', 'password', 'password_confirmation'])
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
        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full disabled:opacity-70">
          {isSubmitting && <Spinner className="size-4" />}
          Buat akun
        </button>
      </form>
    </AuthLayout>
  )
}
