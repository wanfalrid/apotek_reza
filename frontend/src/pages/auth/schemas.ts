import { z } from 'zod'

export const email = z.string().trim().min(1, 'Email wajib diisi.').pipe(z.email('Masukkan alamat email yang valid.'))

/** Mirrors Laravel's Password::defaults(): 8+ characters with letters and numbers. */
export const newPassword = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .regex(/[A-Za-z]/, 'Password harus berisi huruf.')
  .regex(/\d/, 'Password harus berisi angka.')

/** Mirrors RegisterRequest::PHONE_REGEX after removing spaces and dashes. */
export const phone = z
  .string()
  .trim()
  .min(1, 'Nomor HP wajib diisi.')
  .transform((v) => v.replace(/[\s\-().]/g, ''))
  .pipe(z.string().regex(/^(\+?62|0)8[0-9]{7,12}$/, 'Gunakan nomor seluler Indonesia, contoh 081234567890.'))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password wajib diisi.'),
  remember: z.boolean().optional(),
})

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100, 'Nama maksimal 100 karakter.'),
    email,
    phone,
    password: newPassword,
    password_confirmation: z.string(),
    accept_terms: z.boolean().refine((v) => v, 'Setujui Syarat Layanan dan Kebijakan Privasi untuk membuat akun.'),
  })
  .refine((v) => v.password === v.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi password tidak sama.',
  })

export const forgotSchema = z.object({ email })

export const resetSchema = z
  .object({ password: newPassword, password_confirmation: z.string() })
  .refine((v) => v.password === v.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi password tidak sama.',
  })
