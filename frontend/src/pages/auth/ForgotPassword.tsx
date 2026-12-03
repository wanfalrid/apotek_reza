import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Link } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Spinner'
import { api, applyServerErrors } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { forgotSchema } from './schemas'

type Values = z.infer<typeof forgotSchema>

export default function ForgotPassword() {
  const [sent, setSent] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(forgotSchema) })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { data } = await api.post<{ message: string }>('/auth/forgot-password', values)
      setSent(data.message)
    } catch (e) {
      applyServerErrors(e, setError, ['email'])
    }
  })

  return (
    <AuthLayout
      title="Lupa password"
      subtitle="Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru."
      footer={
        <Link to="/masuk" className="font-semibold text-primary underline-offset-4 hover:underline">
          Kembali ke halaman masuk
        </Link>
      }
    >
      {sent ? (
        <Alert tone="success">{sent}</Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
          <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email} {...register('email')} />
          <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full disabled:opacity-70">
            {isSubmitting && <Spinner className="size-4" />}
            Kirim tautan
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
