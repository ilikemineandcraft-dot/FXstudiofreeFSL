# FSLstudio 2.15.05

Одностраничный редактор Minecraft-эффектов (Pro, без Lite-ограничений).

## Локально
Открой `FSLstudio.html` или `index.html` из этой папки. Папки `emotes/`, `bundled/` и остальные должны лежать рядом.

Если браузер блокирует `file://`:
```bash
python -m http.server 8080
```
→ http://localhost:8080/

## GitHub Pages
1. Создай репозиторий, залей **содержимое** этой папки в корень (или в `/docs`).
2. Settings → Pages → Deploy from branch → `main` / root (или `/docs`).
3. Сайт: `https://USERNAME.github.io/REPO/`

Работает на Pages: UI, эффекты, локальные ассеты, IndexedDB.
Может требовать сеть: скины с ником (mc-heads / minotar), иногда CDN текстур.
Не работает без сервера: только если открыть один HTML без папок.
