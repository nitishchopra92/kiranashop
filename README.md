# Kirana Bill (Next.js)

Kirana dukaan ke liye voice billing app. Dukaandaar bolta hai "1 kilo cheeni, 2 Maggi", items cart me aa jaate
hain, total judta hai aur slip banti hai (print ya WhatsApp). Ek hi ID/password se login hota hai.

## Voice ke do tareeke

Bill page par "Browser voice" aur "Wispr Flow" ka switch hai. Jo chuno, wo us phone/computer par yaad rehta hai.

- **Browser voice** (default): Chrome ki apni voice. Mic dabao, bolo, items jud jaate hain.
- **Wispr Flow**: jinke paas Wispr Flow app hai. "Wispr Flow se bolo" dabane par cursor text box me jaata hai;
  phir Wispr Flow se bolo (phone par Wispr keyboard, computer par Wispr ki key). Wispr Flow text likhta hai aur
  likhna rukne ke 1.2 second baad items apne aap jud jaate hain. Website khud Wispr Flow chalu nahi kar sakti
  aur na pata laga sakti hai ki wo installed hai, isliye ye switch haath se chunna padta hai.

## Is computer par chalana

```bash
npm install
npm run dev
```

Browser me `http://localhost:3000` kholo. Test ke liye ID/password `.env.local` me daalo (namoona: `.env.example`).
Ye sirf test ke liye hai; asli deploy par apna id/password daalna.

**Phone se test karna (same WiFi):** terminal me jo `Network:` wala link aata hai (jaise
`http://192.168.1.5:3000`) wo phone me kholo. Login aur billing chalegi, par mic nahi, kyunki mic ke liye
https chahiye. Mic test karna ho to Vercel par deploy karke https link se kholo.

Agar port 3000 par pehle se koi aur project chal raha hai to Next.js 3001 jaisa doosra port le leta hai.
Terminal me `Local:` wala link dekh ke wahi kholo.

## Login ki settings (environment variables)

| Naam             | Kya hai                                                        |
|------------------|----------------------------------------------------------------|
| `LOGIN_ID`       | Login ID                                                        |
| `LOGIN_PASSWORD` | Password                                                        |
| `AUTH_SECRET`    | Cookie sign karne ki random key, kam se kam 32 akshar           |

`AUTH_SECRET` banane ke liye:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- ID, password ya `AUTH_SECRET` badalne par sabhi phones se login apne aap hat jaata hai.
- Login 30 din tak yaad rehta hai, ya Logout dabane tak.
- Ye teeno browser tak kabhi nahi jaate; sirf server par rehte hain. `.env.local` ko git me mat daalna
  (`.gitignore` me pehle se hai).

## Vercel par deploy

1. Code GitHub par daalo.
2. Vercel par "New Project" se repo chuno. Baaki settings jaisi hain waisi rehne do.
3. **Settings → Environment Variables** me `LOGIN_ID`, `LOGIN_PASSWORD`, `AUTH_SECRET` daalo.
4. Deploy. Vercel https link deta hai, isliye phone par mic bhi chalega.

## GitHub Pages par (bina login)

GitHub Pages par server nahi hota, isliye wahan **login band** rehta hai: app link kholte hi seedha bill page
aata hai aur Logout button nahi dikhta. Login ka code hata nahi hai, bas is build me shamil nahi hota.

- `main` par push karte hi `.github/workflows/deploy-pages.yml` static build banake GitHub Pages par daal deta hai.
- Pehli baar: GitHub repo me **Settings → Pages → Build and deployment → Source = "GitHub Actions"** chuno.
- App yahan khulegi: `https://<github-username>.github.io/<repo-naam>/`
- Computer par wahi build banana ho: `BASE_PATH=/kiranashop npm run build:pages` (files `out/` me banti hain).

Login wapas chahiye to Vercel par deploy karo (upar wale steps). Wahan normal `npm run build` chalta hai,
jisme login apne aap shamil hota hai. Code me kuch badalna nahi padta.

## Kaise bana hai

| Jagah                         | Kaam                                                         |
|-------------------------------|--------------------------------------------------------------|
| `app/(app)/page.js`           | Bill page                                                    |
| `app/(app)/menu/page.js`      | Menu page: item add / edit / delete, backup, reset           |
| `app/(app)/layout.auth.js`    | In pages se pehle server par login ki jaanch                 |
| `app/login/page.auth.js`      | Login page                                                   |
| `app/api/*/route.auth.js`     | Login / logout API (cookie lagana / hatana)                  |
| `proxy.auth.js`               | Har request par login check; bina login `/login` par bhejta  |
| `next.config.mjs`             | Normal build me `.auth.js` files shamil, Pages build me nahi |
| `scripts/build-pages.mjs`     | GitHub Pages ke liye static build (`npm run build:pages`)     |
| `lib/auth.js`                 | Signed cookie banana / jaanchna                              |
| `lib/parser.js`               | Bole hue text se item aur quantity nikalna (Hindi + Hinglish)|
| `lib/store.js`                | Menu, cart, bills ka browser storage; aadhe kilo ka hisaab   |
| `components/useSpeech.js`     | Mic: browser ki Web Speech API                               |
| `data/menu.json`              | Default menu                                                 |

## Dhyan rakhne wali baatein

- Menu, cart aur bills har phone ke browser me alag save hote hain. Login sirf app ka darwaza band karta hai;
  data phones ke beech sync nahi hota.
- Menu page ke badlav hamesha ke liye chahiye to "menu.json download" dabao, `data/menu.json` ko us file se
  badlo aur dobara deploy karo. Jis phone par pehle Menu page se badlav save hue hain, wahan naya default menu
  dekhne ke liye Menu page par "Reset" dabao.
- Galat password par server thoda rukta hai, par baar-baar galat koshish par account lock nahi hota.
  Isliye password lamba aur mushkil rakho.
- Voice Chrome me sabse achha chalta hai aur internet chahiye.
