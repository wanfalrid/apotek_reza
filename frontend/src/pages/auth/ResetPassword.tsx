import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Spinner'
import { api, applyServerErrors } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { resetSchema } from './schemas'

type Values = z.infer<typeof resetSchema>

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const email = params.get('email')
  const [done, setDone] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(resetSchema) })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { data } = await api.post<{ message: string }>('/auth/reset-password', { ...values, token, email })
      setDone(data.message)
    } catch (e) {
      // Token/email problems come back on "email", which has no input here: show them as a banner.
      applyServerErrors(e, setError, ['password', 'password_confirmation'])
    }
  })

  const linkBroken = !token || !email

  return (
    <AuthLayout title="Buat password baru" subtitle={email ? `Untuk akun ${email}` : undefined}>
      {linkBroken ? (
        <Alert>
          Tautan ini tidak lengkap. Buka lagi tautan dari email, atau{' '}
          <Link to="/lupa-password" className="font-semibold underline">
            minta tautan baru
          </Link>
          .
        </Alert>
      ) : done ? (
        <div className="space-y-5">
          <Alert tone="success">{done}</Alert>
          <Link to="/masuk" className="btn btn-primary w-full">
            Masuk
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
          <Field
            label="Password baru"
            type="password"
            autoComplete="new-password"
            hint="Minimal 8 karakter, berisi huruf dan angka."
            error={errors.password}
            {...register('password')}
          />
          <Field
            label="Ulangi password baru"
            type="password"
            autoComplete="new-password"
            error={errors.password_confirmation}
            {...register('password_confirmation')}
          />
          <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full disabled:opacity-70">
            {isSubmitting && <Spinner className="size-4" />}
            Simpan password
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
