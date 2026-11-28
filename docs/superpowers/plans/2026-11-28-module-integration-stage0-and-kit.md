# Подключение модулей, часть 1: этап 0 (выравнивание модулей) и подключение kit

> **Для исполнителя-агента:** обязательный навык — superpowers:subagent-driven-development (рекомендуется) или superpowers:executing-plans. Шаги отмечаются чекбоксами (`- [ ]`).

**Цель:** все модули цепочки ссылаются друг на друга по одной версии каждой зависимости, `kit` даёт общий пул подключений, и платформа (первый PR) переходит на `@intgetion/kit` вместо своих копий.

**Архитектура:** снизу вверх по цепочке зависимостей каждый модуль получает новый тег с выровненными ссылками `@intgetion/*`; затем платформа ставит `@intgetion/kit`, закрепляет все теги в `pnpm.overrides`, проверяет в CI отсутствие двух копий одного модуля и строит свой `getDb()` поверх пула kit.

**Стек:** TypeScript, npm (модули), pnpm (платформа), Next.js 16, Drizzle, postgres.js, Vitest, GitHub Actions.

**Дизайн:** `docs/superpowers/specs/2026-11-28-module-integration-design.md`

**Следующие части:** план подключения каждого следующего модуля (`taxonomy` → … → `matching`) пишется перед его шагом, после сверки расхождений (раздел 5.3 дизайна), по шаблону раздела 5.5.

## Общие ограничения

- Модули: работа в `C:\Users\Admin\Documents\intgetion-<name>`, ветка `align/deps-<tag>` от `main`, push, PR, зелёный CI модуля, проверка ревьюером, merge в `main` (`gh pr merge --merge`), затем тег на коммите слияния и `git push origin refs/tags/<tag>`. Это исполнитель делает сам (решение владельца).
- Платформа: worktree `C:\Users\Admin\Documents\intgetion-egress`, ветка `integrate/kit` от свежего `origin/master`, PR в `master`; merge только по «да» владельца.
- Ссылки на модули — только `github:theonyxiesss/intgetion-<name>#<tag>`; никаких ссылок на ветки или коммиты.
- Поведение не меняется: этап 0 и подключение kit — чистая замена источника кода.
- Нет миграций на облачной базе. Интеграционные тесты локально не запускать (нет локальной базы); они идут в CI.
- Коммиты от `Mark Evans`, без `Co-Authored-By` и `Generated with Claude Code`; тексты коммитов и PR на английском.
- Не читать `.env*`.

## Фокус ревью

1. После выравнивания в дереве зависимостей модуля всё ещё две версии kit или другого модуля → `npm ls @intgetion/<dep>` показывает одну версию (Задачи 2–11).
2. Пул kit и пул платформы — разные объекты → после Задачи 12 `getDb()` платформы и `getDb()` kit используют один клиент postgres.js (тест Задачи 12).
3. Модуль, получив новый тег зависимости, перестал собираться из-за изменения её экспорта → `npm run typecheck` и `npm test` модуля зелёные перед тегом (Задачи 2–11).
4. В `pnpm-lock.yaml` платформы появилось две версии одного `@intgetion/*` → проверка `scripts/check-module-copies.mjs` падает в CI (Задача 13).
5. Переход платформы на kit изменил вывод денег/часовых поясов/писем → существующие unit-тесты этих функций зелёные без правок ожиданий (Задача 14).

---

## Целевые теги этапа 0

| Модуль       | Сейчас | Новый тег  | Ссылки `@intgetion/*` после выравнивания                                                       |
| ------------ | ------ | ---------- | ---------------------------------------------------------------------------------------------- |
| kit          | v0.3.1 | **v0.4.0** | —                                                                                              |
| taxonomy     | v0.3.0 | **v0.3.1** | kit#v0.4.0                                                                                     |
| billing      | v0.2.0 | **v0.2.1** | kit#v0.4.0 (если зависит)                                                                      |
| users        | v0.1.1 | **v0.1.2** | kit#v0.4.0, billing#v0.2.1                                                                     |
| companies    | v0.1.1 | **v0.1.2** | kit#v0.4.0                                                                                     |
| contacts     | v0.1.0 | **v0.1.1** | kit#v0.4.0                                                                                     |
| candidates   | v0.1.1 | **v0.1.2** | kit#v0.4.0, taxonomy#v0.3.1                                                                    |
| jobs         | v0.1.3 | **v0.1.4** | kit#v0.4.0, taxonomy#v0.3.1, companies#v0.1.2                                                  |
| applications | v0.1.1 | **v0.1.2** | kit#v0.4.0, companies#v0.1.2, candidates#v0.1.2                                                |
| ingestion    | v0.2.0 | **v0.2.1** | kit#v0.4.0, jobs#v0.1.4, taxonomy#v0.3.1, companies#v0.1.2                                     |
| matching     | v0.2.0 | **v0.2.1** | kit#v0.4.0, candidates#v0.1.2, taxonomy#v0.3.1, jobs#v0.1.4, applications#v0.1.2, users#v0.1.2 |

Если у модуля есть зависимость `@intgetion/*`, не указанная в таблице, — выровнять её на новый тег из таблицы (или текущий последний, если модуль вне таблицы) и отметить в отчёте.

### Задача 1: kit — общий пул подключений (v0.4.0)

**Файлы:**

- Изменить: `intgetion-kit/src/db.ts`, `intgetion-kit/src/index.ts`, `intgetion-kit/package.json` (version `0.4.0`), `README.md`
- Тест: `intgetion-kit/src/db.test.ts` (или рядом с существующими тестами kit)

**Интерфейсы:**

- Даёт: `getSqlClient(): Sql` (тип `Sql` из `postgres`) — единственный на процесс клиент postgres.js с текущими настройками (`max: maxConnections(url)`, `prepare: false`, `ssl: hostedSsl(url)`, `withoutSslMode(url)`), создаётся при первом вызове; `getDb(): PostgresJsDatabase` — `drizzle(getSqlClient())`, тоже один на процесс. `maxConnections` без изменений. Экспорт `getSqlClient` из `src/index.ts`.

- [ ] **Шаг 1: Падающие тесты:** два вызова `getSqlClient()` возвращают один и тот же объект; `getDb()` построен на нём (`getDb().$client === getSqlClient()` — drizzle postgres-js отдаёт клиент в `$client`); без `DATABASE_URL` оба бросают `"DATABASE_URL is not set"`. В тесте задать `DATABASE_URL=postgres://u:p@127.0.0.1:1/x` (подключение не открывается до запроса).
- [ ] **Шаг 2:** `npm test` → FAIL.
- [ ] **Шаг 3:** реализовать.
- [ ] **Шаг 4:** `npm test`, `npm run typecheck` → PASS.
- [ ] **Шаг 5:** README: раздел про общий пул (`getSqlClient` для потребителей со своей схемой: `drizzle(getSqlClient(), { schema })`).
- [ ] **Шаг 6:** ветка `align/deps-v0.4.0`, коммит `Expose one shared postgres client for consumers with their own schema`, push, PR, зелёный CI, merge, тег `v0.4.0` на коммите слияния, push тега.

### Задачи 2–11: выравнивание модулей (по одной на модуль, строго по порядку таблицы)

Для каждого модуля в порядке: taxonomy (2), billing (3), users (4), companies (5), contacts (6), candidates (7), jobs (8), applications (9), ingestion (10), matching (11).

**Файлы (в каждом):** `package.json` (ссылки `@intgetion/*` по таблице, `version` по таблице), `package-lock.json`, при необходимости исходники, если новая версия зависимости поменяла экспорт.

Дополнительно только в **Задаче 5 (companies):** `package.json` → `"exports"` добавить `"./schemas": "./src/modules/companies/schemas/index.ts"`; тест `src/modules/companies/__tests__/exports.test.ts` импортирует `@intgetion/companies/schemas` через относительный путь к файлу из exports и проверяет, что экспортированы `createCompanyInput`, `patchCompanyInput`, `requestVerificationInput`, `confirmVerificationInput`.

- [ ] **Шаг 1:** ветка `align/deps-<новый тег>` от `main`.
- [ ] **Шаг 2:** обновить ссылки и `version` по таблице; `npm install`.
- [ ] **Шаг 3: Проверка одной копии:** для каждой зависимости `@intgetion/<dep>` модуля `npm ls @intgetion/<dep> --all` показывает ровно одну версию (тег из таблицы). Если две — найти, кто тянет старую, и выровнять (вверх по таблице всё уже переведено, значит это ошибка ссылки).
- [ ] **Шаг 4:** `DATABASE_URL= npm test` и `npm run typecheck` → PASS. Если новая версия зависимости сломала сборку — минимальная правка импорта, без изменения поведения; описать в отчёте.
- [ ] **Шаг 5:** коммит `Align @intgetion dependencies on <список тегов>` (для companies — плюс `and export schemas`), push, PR, зелёный CI модуля, merge, тег на коммите слияния, push тега.

### Задача 12: платформа — `getDb()` поверх пула kit

**Файлы:**

- Изменить: `package.json` (зависимость `"@intgetion/kit": "github:theonyxiesss/intgetion-kit#v0.4.0"`; блок `"pnpm": { "overrides": { ... } }` со всеми одиннадцатью `@intgetion/*` из таблицы на новых тегах), `pnpm-lock.yaml`, `next.config.ts` (`transpilePackages: ["@intgetion/kit"]`), `src/db/client.ts`
- Удалить: `src/db/ssl.ts`, если больше нигде не используется
- Тест: `src/db/client.test.ts`

**Интерфейсы:**

- Потребляет: `getSqlClient`, `maxConnections` из `@intgetion/kit`.
- Даёт: `getDb()` платформы = один на процесс `drizzle(getSqlClient(), { schema })`; `maxConnections` реэкспортируется из `@intgetion/kit` (сохранить имя для существующих импортов).

- [ ] **Шаг 1:** ветка `integrate/kit` от свежего `origin/master` в worktree `intgetion-egress`.
- [ ] **Шаг 2: Падающий тест** `src/db/client.test.ts`: `getDb().$client === getSqlClient()` (kit); два вызова `getDb()` — один объект; без `DATABASE_URL` — `"DATABASE_URL is not set"`.
- [ ] **Шаг 3:** `pnpm vitest run src/db/client.test.ts` → FAIL.
- [ ] **Шаг 4:** зависимость, overrides, `transpilePackages`, `pnpm install`; переписать `src/db/client.ts`.
- [ ] **Шаг 5:** тест → PASS; `pnpm typecheck`, `pnpm lint`.
- [ ] **Шаг 6:** коммит `Build the platform database client on the shared kit pool`.

### Задача 13: платформа — проверка одной копии каждого модуля

**Файлы:**

- Создать: `scripts/check-module-copies.mjs`, `scripts/module-copies.mjs` (чистая функция)
- Изменить: `package.json` (скрипт `"check:modules": "node scripts/check-module-copies.mjs"`), `.github/workflows/ci.yml` (шаг `pnpm check:modules` в job `check` рядом с `format:check`)
- Тест: `src/lib/module-copies.test.ts` (импортирует `../../scripts/module-copies.mjs`)

**Интерфейсы:**

- Даёт: `findDuplicateModules(lockText: string): Array<{ name: string; versions: string[] }>` — ищет в тексте `pnpm-lock.yaml` все разрешения пакетов `@intgetion/*` и возвращает те, у которых больше одного источника/тега. Скрипт читает `pnpm-lock.yaml`, печатает дубликаты и выходит с кодом 1, если они есть.

- [ ] **Шаг 1: Падающие тесты:** фрагмент lock-файла с `@intgetion/kit` по двум тегам (`#v0.3.1` и `#v0.4.0`) → `[{ name: "@intgetion/kit", versions: [два значения] }]`; с одним тегом → `[]`; пакеты не `@intgetion/*` игнорируются. Фрагменты взять по формату текущего `pnpm-lock.yaml` (как pnpm записывает `github:`-зависимости — посмотреть после Задачи 12).
- [ ] **Шаг 2:** запуск → FAIL.
- [ ] **Шаг 3:** реализовать функцию и скрипт.
- [ ] **Шаг 4:** тест → PASS; `pnpm check:modules` на текущем lock-файле → код 0.
- [ ] **Шаг 5:** коммит `Fail CI when two copies of one module are installed`.

### Задача 14: платформа — копии `src/lib` заменены на kit

**Файлы:**

- Изменить: все импорты платформы из `@/lib/{money,tz,logger,email-html,telegram-actions,telegram-bot}` и `@/i18n/locale` (а также `@/lib/http`, `@/lib/request-id`, `@/lib/site`, если kit отдаёт те же функции) → `@intgetion/kit`
- Удалить: соответствующие файлы `src/lib/*.ts`, `src/i18n/locale.ts`, если всё их содержимое есть в kit с теми же сигнатурами
- Тест: существующие unit-тесты этих функций (перенести импорт на kit; ожидания не менять)

**Правило сверки:** для каждого файла сравнить экспорты копии платформы и kit. Совпадает полностью → импорт на kit, копию удалить. В копии платформы есть то, чего нет в kit → **не удалять** копию; перенос недостающего в kit — отдельной задачей в репозитории kit (новый тег) перед этой, отметить в отчёте и остановиться (BLOCKED), если расхождение есть.

- [ ] **Шаг 1:** сверка экспортов по каждому файлу; таблица «файл → совпадает / чего не хватает в kit» в отчёт.
- [ ] **Шаг 2:** замена импортов и удаление совпавших копий.
- [ ] **Шаг 3:** `pnpm vitest run` (полный unit), `pnpm typecheck`, `pnpm lint`, `npx prettier --check --end-of-line auto <изменённые файлы>`, `pnpm check:modules` → всё зелёное, ожидания тестов не менялись.
- [ ] **Шаг 4:** обновить `PROJECTS.md` (kit подключён к платформе, тег v0.4.0; из списка заморозки убрать файлы, ушедшие в kit) — это файл владельца вне репозитория, правка одной строки по образцу прошлых изменений, сохранить окончания строк CRLF.
- [ ] **Шаг 5:** коммит `Use @intgetion/kit instead of the platform copies of shared helpers`; push ветки `integrate/kit`, PR в `master` (тело — что заменено, проверки, что поведение не менялось). **Не вливать** — merge по «да» владельца.

---

## После части 1

- Сверка и план подключения `taxonomy` (шаблон раздела 5.5 дизайна), затем следующий модуль.
- PR #52 (`contacts`) обновить: kit#v0.4.0 через overrides, `contacts#v0.1.1`, — при шаге `candidates` + `contacts`.
