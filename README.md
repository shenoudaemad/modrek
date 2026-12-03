# Modrek (مدرك)

**Try it online: https://modrek.pages.dev/**

[![Open Modrek](https://img.shields.io/badge/Open-Modrek%20Live-blue)](https://modrek.pages.dev/)

Arabic-first AI assistant powered by the Modrek AI server. One HTML file for the app, plus the `worker/` folder for the Modrek AI server.

## Features

- AI chat powered by Modrek AI, with extended thinking
- Remote MCP server support (manage servers, toggle tools, tool-call log)
- Image generation (Modrek AI)
- Modrek Code: run JavaScript and Python (Pyodide) in the browser, error-fix loop, ZIP project export
- Rich answers: numbered sections, source chips, Wikipedia images with attribution, quizzes
- Prompt templates, slash commands, find in chat, quote selection, focus mode
- Print / PDF export, dark and light themes, RTL Arabic UI

## Run

1. Open https://modrek.pages.dev/ (also available at https://shenoudaemad.github.io/modrek/) (or download the repo and open `index.html` in a modern browser).
2. Start chatting. No API key or sign-up needed.

## Privacy

Chats are stored locally in your browser. Requests go to the Modrek AI server only. No keys are asked for or stored.

## License

Proprietary. Copyright (c) 2026 Shenouda Emad. All rights reserved. The source is visible but is not open source: copying, modifying, redistributing or hosting it requires written permission. See LICENSE and NOTICE. Earlier copies obtained while the repo was MIT-licensed remain under MIT.

## Deploy

- https://modrek.pages.dev is Cloudflare Pages (direct upload). Redeploy after changes with `./deploy.sh` (needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`).
- https://shenoudaemad.github.io/modrek/ (GitHub Pages) keeps working and updates on every push to main.
