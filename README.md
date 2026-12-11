# BLUE Launcher

Единая веб-библиотека для Knopik Tap, Knopik GO, Irbis Game, «Оттиска» и Blue Game. Точка входа на GitHub Pages — `/blue/`. Каждая игра открывается по собственному адресу внутри сайта.

| Игра | Маршрут | Исходная версия |
| --- | --- | --- |
| Knopik Tap | `games/knopik-tap/` | `circon3m22/knopik-tap@ee8ddff` |
| Knopik GO | `games/knopik-go/` | `circon3m22/knopik-go@7697414` |
| Irbis Game | `games/irbis-game/` | Локальная веб-сборка 3.1.2 BETA |
| Оттиск | `games/ottisk/` | ChatGPT Sites `46bfab3` |
| Blue Game | `games/blue-game/` | ChatGPT Sites `a920802` |

## Сборка и публикация

В GitHub Actions workflow **BLUE Launcher for GitHub Pages** собирает обе Next.js-игры и добавляет остальные три готовые игры. Публикация автоматически запускается после push в `main`; также доступен ручной запуск **Run workflow**. В **Settings → Pages → Build and deployment → Source** должен быть выбран **GitHub Actions**.

Для локальной сборки используйте Node.js 24 и npm. Из корня репозитория в PowerShell:

```powershell
$env:GITHUB_PAGES = 'true'
$env:NEXT_PUBLIC_BLUE_LAUNCHER = 'true'
foreach ($game in 'knopik-tap', 'knopik-go') {
    Push-Location "games/$game"
    try {
        $env:NEXT_PUBLIC_BASE_PATH = "/blue/games/$game"
        $env:NEXT_PUBLIC_SITE_URL = "https://circon3m22.github.io$env:NEXT_PUBLIC_BASE_PATH"
        npm ci
        if ($LASTEXITCODE) { throw "npm ci failed for $game" }
        npm run build:pages
        if ($LASTEXITCODE) { throw "Build failed for $game" }
    } finally {
        Pop-Location
    }
}
node scripts/assemble-pages.mjs
```

Для проверки раздайте содержимое `_site` по HTTP с префиксом `/blue/`. Скрипт сборки требует все пять игр. Next.js генерирует ресурсы с путями GitHub Pages.

Вход через Supabase выполняется в BLUE Launcher. Игры на том же домене используют одну сессию. Knopik Tap и Knopik GO синхронизируют прогресс через свои облачные сохранения. «Ирбис», «Оттиск» и Blue Game хранят отдельный локальный прогресс для каждого аккаунта. Сохранения с других доменов остаются по прежним адресам.

Кнопка «Установить» скачивает пакет игры в кэш браузера. Каждая сборка проверяется по списку файлов и контрольным суммам. Только после проверки всего пакета появляется «Играть». Для установки нужен HTTPS или localhost. Первый вход и сетевые функции требуют соединения с Supabase.

Обновления установленных игр обнаруживаются автоматически при открытии лаунчера, возвращении к нему, восстановлении сети и периодической проверке. Кнопка «Играть» меняется на «Обновить»; скачивание начинается только по нажатию. Неизменившиеся файлы переиспользуются из кэша, а весь новый пакет повторно проверяется после записи по размеру и SHA-256. Только после проверки появляется «Играть». При ошибке предыдущая сборка сохраняется, а обновление можно повторить. Открытые игровые страницы продолжают использовать свой пакет файлов, а новые запускаются с обновлённым пакетом. Наличие фоновой вкладки не блокирует обновление. Аккаунты и сохранения не очищаются.
