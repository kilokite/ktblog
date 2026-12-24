import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { verifyPassword, hashPassword, generateToken, hashToken } from '../lib/crypto.js'
import { userPublicSelect } from '../lib/select.js'
import { inc } from '../lib/stats.js'
import { authMiddleware } from '../middleware/auth.js'

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
})

const auth = new Hono()
  .post('/login',
    zValidator('json', z.object({
      username: z.string(),
      password: z.string(),
    })),
    async (c) => {
      const { username, password } = c.req.valid('json')
      const user = await prisma.user.findUnique({
        where: { username },
        select: { passwordHash: true, ...userPublicSelect },
      })
      if (!user || !verifyPassword(password, user.passwordHash)) {
        inc('auth_fail')
        return c.json({ success: false as const })
      }
      inc('auth_login')
      const token = generateToken()
      await prisma.authToken.create({
        data: { tokenHash: hashToken(token), userId: user.id },
      })
      const { passwordHash: _, ...publicUser } = user
      return c.json({
        success: true as const,
        token,
        user: publicUser,
      })
    },
  )
  .post('/logout', authMiddleware, async (c) => {
    await prisma.authToken.deleteMany({
      where: { tokenHash: c.get('tokenHash') },
    })
    return c.json({ success: true })
  })
  .put(
    '/password',
    authMiddleware,
    zValidator('json', changePasswordSchema),
    async (c) => {
      const { currentPassword, newPassword } = c.req.valid('json')
      const currentUser = c.get('user')

      const row = await prisma.user.findUnique({
        where: { id: currentUser.id },
        select: { passwordHash: true },
      })
      if (!row || !verifyPassword(currentPassword, row.passwordHash)) {
        return c.json({ error: '当前密码不正确' }, 400)
      }

      await prisma.$transaction([
        prisma.user.update({
          where: { id: currentUser.id },
          data: { passwordHash: hashPassword(newPassword) },
        }),
        // 修改密码后清空该用户所有会话，需重新登录
        prisma.authToken.deleteMany({
          where: { userId: currentUser.id },
        }),
      ])

      return c.json({ success: true })
    },
  )

export default auth
