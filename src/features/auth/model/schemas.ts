import { z } from 'zod'
import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MAX_MESSAGE,
    PASSWORD_MIN_LENGTH,
    PASSWORD_MIN_MESSAGE,
    PASSWORD_SAME_MESSAGE,
} from '@shared/lib/passwordPolicy'

export const signInSchema = z.object({
    username: z
        .string()
        .min(1, 'Ingresa tu usuario')
        .max(64, 'El usuario es demasiado largo'),
    password: z
        .string()
        .min(1, 'Ingresa tu contraseña')
        .max(128, 'La contraseña es demasiado larga'),
})

export type SignInFormValues = z.infer<typeof signInSchema>

export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Ingresa tu contraseña actual'),
        newPassword: z
            .string()
            .min(PASSWORD_MIN_LENGTH, PASSWORD_MIN_MESSAGE)
            .max(PASSWORD_MAX_LENGTH, PASSWORD_MAX_MESSAGE),
        confirmNewPassword: z.string().min(1, 'Confirma tu nueva contraseña'),
    })
    .refine((data) => data.newPassword !== data.currentPassword, {
        message: PASSWORD_SAME_MESSAGE,
        path: ['newPassword'],
    })
    .refine((data) => data.confirmNewPassword === data.newPassword, {
        message: 'Las contraseñas no coinciden',
        path: ['confirmNewPassword'],
    })

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>
