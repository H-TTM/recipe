# Pare recipes

Paste a recipe link, keep only the recipe. Includes cook mode and a shopping list you can type, speak or photograph.

    npm install
    npm start        # http://localhost:3000
    npm test

Needs Node 20 or later. Voice input and installing to a phone need HTTPS, which any normal web host provides.

## Settings (environment variables, all optional)

| Name | Use |
|---|---|
| `PORT` | Port to listen on, default 3000 |
| `APP_PASSWORD` | Password for the whole app. Set this if it is online, especially with an AI key. Any username works. |
| `AI_BASE_URL` | Any OpenAI-compatible service, e.g. `https://openrouter.ai/api/v1`, or `http://localhost:11434/v1` for Ollama |
| `AI_API_KEY` | Key for that service |
| `AI_MODEL` | Text model, used only when a page has no structured recipe |
| `AI_VISION_MODEL` | Image model, used for shopping list photos, including handwriting |

Without a vision model, photos are read on the device by Tesseract, which suits printed lists.
With one, photos are sent to your AI service. Some browsers send speech to their own provider.

Recipes and lists are stored in the browser on each device. Use Back up on the home screen to move or keep them.
Leave `ALLOW_PRIVATE_HOSTS` unset; it exists for tests and turns off a security check.
