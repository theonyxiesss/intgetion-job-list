# Компании — как устроено

Модуль `src/modules/companies`. Подписка кандидата на компанию — модуль `follows`, см. [job-search-tools.md](job-search-tools.md).

## Что делает

- Создание и правка компании, логотип (`setCompanyLogo`, хранилище Supabase Storage), члены команды с ролями (owner, admin, recruiter), места в команде по тарифу.
- Публичная страница компании `/companies/[slug]` (`getPublicCompany`).
- Проверка компании по домену: TXT-запись в DNS и реквизиты (`requestVerification`, `confirmVerification`, `submitIfReady`); одобряет админ (`approveCompanyVerification`). Знак «проверенная» пересчитывается кроном (`refreshTrustedFlags`).
- Поиск дублей при создании (`isPossibleDuplicate`).
- Утренние сводки для компании — включение `setOwnCompanyAgentBriefs` (сами сводки — модуль notifications).
- Заявка на управляемую услугу команды INTGETION со страницы `/services` (engagement brief, D413, D417): шаги «цель → бриф → проверка»; выбранные направления и описание сохраняются в `engagement_briefs.task`, а срок и контакт — в соответствующих полях. После успешного сохранения форма передаёт только цель, направления и описание в существующий Spoki-чат через `handSpokiAsk`; контакт, компанию и бюджет в сообщение ассистенту не включает. Список заявок видят на `/admin/engagements`.
- При `UI_V2=true` `/services` использует боковую оболочку и сетку направлений рядом с действующей формой `BriefForm`; выбор карточки передаёт номер направления в GET-параметре `direction`, подсвечивает её и отмечает это направление в форме. Кнопка в начале страницы ведёт к форме, ссылка Spoki — в существующий чат. Состав направлений и текст по-прежнему берутся из переводов. Новых таблиц и API нет.

## Главные файлы

| Что                | Где                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Вход               | `src/modules/companies/service/index.ts` — реэкспорт `@intgetion/companies` (v0.1.3) и `wireCompanies()`                         |
| Порты              | `src/modules/wiring/companies.ts`: аудит, лимиты, уведомления, очередь модерации, загрузка и чтение логотипов (Supabase Storage) |
| Логика модуля      | репозиторий `theonyxiesss/intgetion-companies`: сервисы, репозитории, проверка, дубли, заявки; в платформе не править            |
| Клиентские подпути | `src/lib/company-mark.ts`, `engagement-brief.ts`, `src/config/free-email-domains.ts` — реэкспорт чистых подпутей модуля          |
| Интерфейс          | `ui/company-form.tsx`, `ui/employer-company-switcher.tsx`, `ui/team-seats.tsx`                                                   |

## Таблицы и миграции

| Таблица                                                                 | Миграция                                                               |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `companies`, `company_members`, `employer_profiles`, `moderation_queue` | `0004_companies.sql`; поля — `0036`, `0040`, `0042`                    |
| `company_verifications`                                                 | `0014_company_verifications.sql`                                       |
| `engagement_briefs`                                                     | `0048_engagement_briefs.sql` — по MISSION_LOG на облако не применялась |

Схема: `src/db/schema/companies.ts` (таблицы модуля из `@intgetion/companies/db` и платформенная `moderation_queue`), `verifications.ts`, `engagement.ts` — реэкспорт `@intgetion/companies/db`.

## Маршруты и страницы

- Страницы: `/companies/[slug]`, `/employer/company`, `/employer/company/verify`, `/employer/billing`, `/services`; админка `/admin/companies`, `/admin/companies/[id]`, `/admin/engagements`.
- API: `/api/companies`, `/api/companies/[identifier]`, `/api/companies/[identifier]/logo`, `/api/companies/[identifier]/members` (+ `[userId]`), `/api/companies/[identifier]/verification` (+ `confirm`), `/api/company/briefs`, `/api/notifications/company-agent-briefs`.
- Cron: `/api/cron/trusted` в 03:45 UTC — `refreshTrustedFlags`.

## Env (без значений)

`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` (логотипы), `RESEND_API_KEY`, `EMAIL_FROM` (письма о проверке).

## ТЗ и решения

ТЗ: [14-moderation.md](../tz/14-moderation.md) (проверка), [04-data.md](../tz/04-data.md), [30-one-account.md](../tz/30-one-account.md) §30.7.

D: 13, 84, 127, 131, 133 (проверка и доверие), 368, 413, 417 (заявка на задачу), 506, 570 (несколько компаний).

## Что не сделано

- `0048_engagement_briefs.sql` на облаке нет: в production заявка со `/services` не сохранится, пока миграцию не применят; при ошибке страница предлагает Telegram, Discord или LinkedIn.
- Находки аудита 2026-10-14: SEC-5 — `POST /api/companies/:id/members` показывает, есть ли аккаунт с почтой, без лимита и добавляет человека без согласия; SEC-8 — лимит брифов перенести в `rateRules`, чтение контактов на `/admin/engagements` писать в `audit_logs`.
- Контекст нескольких компаний (D570, P1.2) — открыт.
