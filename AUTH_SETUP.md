# Вход и сессии Osek Time

## Схема подключения
Браузер localhost → HTTPS Tailscale Serve → Next.js на 127.0.0.1:3000 → MySQL локально на ноутбуке владельца.
MySQL 3306 не публиковать ни в интернете, ни в tailnet. Другу нужен только HTTPS-адрес приложения, никаких реквизитов MySQL.
Cookie `__Host-osek-session`: HttpOnly, Secure, SameSite=None, Path=/, без Domain, срок 7 дней. В MySQL хранится SHA-256 токена из 32 случайных байтов. Пароли — scrypt N=131072, r=8, p=1, уникальная соль. Регистрация всегда USER. Лимиты попыток хранятся в AuthThrottle.
CORS разрешает точные origin из конфигурации. Изменяющие запросы требуют Origin, JSON и X-Osek-Request. Next слушает только loopback: заголовок x-forwarded-proto доверенный только при таком размещении за Serve.

## Действия владельца (выполнить самостоятельно)
1. Сделать резервную копию общей базы. Проверить изменения и миграцию. Никому не передавать DATABASE_URL и пароль.
2. В своей локальной конфигурации сохранить существующий DATABASE_URL, указывающий на локальную MySQL. Не добавлять его в Git. Для migrate deploy SHADOW_DATABASE_URL не нужен.
3. Установить зависимости командой `npm ci --ignore-scripts`, затем `npm run db:generate`.
4. В Tailscale включить MagicDNS и HTTPS certificates. Выполнить `tailscale serve --bg --https=443 http://127.0.0.1:3000`, затем `tailscale serve status`. Использовать выданный адрес вида https://имя-устройства.имя-tailnet.ts.net. Не включать Funnel.
5. В локальном .env владельца задать APP_PUBLIC_URL равным этому HTTPS-origin без пути. APP_ALLOWED_ORIGINS — точный origin сайта друга, например http://localhost:3000 (если другой порт, указать его явно). Не использовать wildcard. NEXT_PUBLIC_API_BASE_URL у владельца оставить пустым для работы через тот же origin.
6. Проверить `npx prisma migrate status`. Затем только владелец выполняет `npx prisma migrate deploy`. Новая миграция 20261127000000_auth_sessions создаёт Session и AuthThrottle, старых пользователей не изменяет. Если схема раньше создавалась через db push, сначала согласовать baseline существующей начальной миграции; не применять init повторно к заполненной базе.
7. Выполнить `npm run build`, затем `npm run start -- --hostname 127.0.0.1 --port 3000`. Не использовать dev:shared для этой схемы. Ограничить доступ Tailscale к HTTPS приложения нужными пользователями, оставить 3306 и внутренний 3000 недоступными извне.
8. Друг задаёт ТОЛЬКО NEXT_PUBLIC_API_BASE_URL равным HTTPS-origin Serve у себя, перезапускает Next (при production пересобирает). У него не должно быть доступа к MySQL.
9. Проверить регистрацию нового тестового аккаунта, вход, обновление страницы, пост, лайк, комментарий и выход. Второй аккаунт не должен удалять/редактировать чужие посты и комментарии даже с подставленным username в запросе.
10. Если браузер блокирует cross-site cookie, открыть весь сайт по HTTPS-адресу Serve. Не отключать Secure, не переносить токен в localStorage, не разрешать произвольные origin. После входа форма дополнительно проверяет /api/auth/me и объясняет отказ cookie.

## Старые аккаунты
Повторная регистрация занятого ника запрещена даже при passwordHash=NULL. Автоматического присвоения старых аккаунтов нет. Владелец должен отдельно подтвердить владельца такого аккаунта и организовать безопасное назначение пароля; интерфейс восстановления в эту работу не входит. Роли назначаются владельцем отдельно, клиентские коды администратора отключены.

## Проверки и ограничения
Миграция НЕ запускалась на общей базе, .env НЕ менялся. Генерация Prisma выполнялась с фиктивным локальным DATABASE_URL без соединения с БД.
TypeScript проверяется командой npx tsc --noEmit. Новые проверки криптографии и защиты запросов: node --test tests/auth.test.cjs.
Общий ESLint обнаруживает существующие ошибки в src/usePostViews.ts и CommonJS-тестах, предупреждения AdminPanel.tsx. Старый local-state тест имеет расхождение createdAt: undefined при миграции комментариев.
Полный сценарий на настоящих MySQL/Tailscale ещё должен проверить владелец после миграции. Подписки, сохранения, закрепления, голосование и журнал модерации пока не имеют серверных API. Состояние публикаций и профиль теперь загружаются с сервера; старые локальные данные не принимаются за авторизованный аккаунт. Закладки и закрепления текущего интерфейса сейчас сохраняются в памяти вкладки; это ограничение нужно учитывать перед выпуском. Для постоянных личных данных нужен отдельный перенос этих функций в БД.

Источники: https://tailscale.com/docs/reference/tailscale-cli/serve и https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

## Изменённые файлы
- `prisma.config.ts`
- `prisma/schema.prisma`
- `src/app/api/posts/[id]/comments/route.ts`
- `src/app/api/posts/[id]/likes/route.ts`
- `src/app/api/posts/[id]/route.ts`
- `src/app/api/posts/route.ts`
- `src/components/profile/EditProfileModal.tsx`
- `src/components/profile/ProfileView.tsx`
- `src/data/local-state.ts`
- `src/data/local-store.ts`
- `src/lib/api-response.ts`
- `src/lib/api-user.ts`
- `src/lib/post-api.ts`
- `src/lib/shared-api.ts`
- `src/moderation.ts`
- `prisma/migrations/20261127000000_auth_sessions/migration.sql`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/logout/route.ts`
- `src/app/api/auth/me/route.ts`
- `src/app/api/auth/register/route.ts`
- `src/components/auth/AuthForm.tsx`
- `src/lib/auth-crypto.ts`
- `src/lib/auth-types.ts`
- `src/lib/auth.ts`
- `tests/auth.test.cjs`
- `AUTH_SETUP.md`
