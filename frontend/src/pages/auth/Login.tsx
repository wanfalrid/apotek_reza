import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Spinner'
import { applyServerErrors } from '../../lib/api'
import { destinationAfterLogin, useLogin } from '../../lib/auth'
import { AuthLayout } from './AuthLayout'
import { loginSchema } from './schemas'

type Values = z.infer<typeof loginSchema>

export default function Login() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const login = useLogin()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(loginSchema), defaultValues: { remember: true } })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const user = await login.mutateAsync(values)
      navigate(destinationAfterLogin(user, params.get('next')), { replace: true })
    } catch (e) {
      applyServerErrors(e, setError, ['email', 'password'])
    }
  })

  return (
    <AuthLayout
      title="Masuk"
      subtitle="Satu halaman masuk untuk pelanggan dan staf Apotek Reza."
      footer={
        <>
          Belum punya akun?{' '}
          <Link to="/daftar" className="font-semibold text-primary underline-offset-4 hover:underline">
            Daftar sebagai pelanggan
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
        <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email} {...register('email')} />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
          {...register('password')}
        />
        <div className="flex items-center justify-between gap-4 text-[0.92rem]">
          <label className="inline-flex min-h-11 items-center gap-2.5 text-ink-soft">
            <input type="checkbox" className="size-4 accent-primary" {...register('remember')} />
            Ingat saya
          </label>
          <Link to="/lupa-password" className="font-medium text-primary underline-offset-4 hover:underline">
            Lupa password?
          </Link>
        </div>
        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full disabled:opacity-70">
          {isSubmitting && <Spinner className="size-4" />}
          Masuk
        </button>
      </form>
    </AuthLayout>
  )
}
