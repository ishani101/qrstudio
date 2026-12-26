# QR Studio – QR Code Generator (HTML, CSS, JavaScript)

npm ની જરૂર નથી. `index.html` ને browser માં ખોલો (double-click, અથવા PowerShell માં `start index.html`). Internet વગર પણ ચાલે છે.

## QR Library
`vendor/qrcode.min.js` – Kazuhiko Arase ની "QRCode for JavaScript" library (MIT license), project માં જ સમાવેલી છે, એટલે CDN કે internet ની જરૂર નથી.
"QR Code" DENSO WAVE નો registered trademark છે.

## Features
- 5 પ્રકાર: **URL**, **Text** (ગુજરાતી, હિન્દી અને emoji પણ), **Wi-Fi** (scan કરતાં જ phone Wi-Fi સાથે જોડાય), **Email**, **Phone**
- લખો તેમ QR તરત બને છે
- Style: square / rounded / dots, રંગો (color picker + ready themes), error correction L / M / Q / H
- વચ્ચે તમારો **logo** મૂકો (ત્યારે level H આપોઆપ વપરાય)
- **Download PNG** (256 થી 2048 px) અને **SVG** (કોઈ પણ size માં sharp), અથવા image copy
- રંગો scan ન થાય એવા હોય તો ચેતવણી
- Recent list (Wi-Fi password ક્યારેય save થતો નથી)
