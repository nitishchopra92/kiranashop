KIRANA VOICE BILL - kaise chalayein

1. Is folder me terminal kholo aur chalao:
       python3 -m http.server 8000
2. Chrome me kholo:  http://localhost:8000
   (File ko double-click karne se menu.json nahi padhta, isliye server chahiye.)
3. Mobile par chalane ke liye folder ko free hosting par daalo (GitHub Pages / Netlify / Cloudflare Pages).
   Voice ke liye https link chahiye (ye teeno hosting par https milta hai).

Files
  index.html + app.js   bill screen (bolo -> cart -> total -> slip)
  menu.html  + menu.js  menu me item add / edit / delete, backup, reset
  menu.json             default menu (yahin se code me menu badlo)
  parser.js             bole hue text se item aur quantity nikalta hai
  store.js              menu aur bills ka storage
  style.css             design

Menu kaise badlega
  - menu.html par jo badlav karoge woh us phone/browser me save hote hain.
  - Hamesha ke liye menu.json me daalna ho: menu.html par "menu.json download" dabao,
    aur project ki purani menu.json is nayi file se badal do.
  - "Reset" dabane par is device ke badlav hat jaate hain aur menu.json wala menu wapas aa jata hai.
