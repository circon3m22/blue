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

В GitHub Actions workflow **BLUE Launcher for GitHub Pages** собирает обе Next.js-игры и добавляет остальные три готовые игры. Публикация запускается вручную из ветки `main` через **Run workflow** после выбора **GitHub Actions** в **Settings → Pages → Build and deployment → Source**.

Для локальной сборки используйте Node.js 24 и npm. Из корня репозитория в PowerShell:

```powershell
$env:GITHUB_PAGES = 'true'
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

Для проверки раздайте содержимое `_site` по HTTP с префиксом `/blue/`. Скрипт сборки требует все пять игр. Neхt.js генерирует ресурсы с путями GitHub Pages.

Knopik Tap и Knopik GO используют своё прежнее подключение к Supabase. «Ирбис», «Оттиск» и Blue Game хранят локальный прогресс в браузере. Сохранения на домене ChatGPT Sites и из локальных файлов останутся доступны по прежним адресам. При первом запуске на GitHub Pages у этих игр будет локальный прогресс текущего домена.
