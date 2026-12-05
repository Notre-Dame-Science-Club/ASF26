# Notre Dame Annual Science Festival: Website

## Page gulo (v1.2)

| Page | Link | Kaj |
|---|---|---|
| Home | `/` | Hero, countdown, motto, video, shortcut |
| Segments | `/segments` | Segment ar event er details, rules |
| Schedule | `/schedule` | Key dates, on-site ar online event list |
| Register | `/register` | Registration form |
| Rules and FAQ | `/faq` | Niyom ar proshno-uttor |
| Contact | `/contact` | Organizer, address, Facebook, Instagram |
| Credits | `/credits` | Club ar website team |
| Notifications | `/notifications` | Status ar participation card |

`config.json` e notun duita jinish: `schedule` (key date list, jemon `{"when":"10 April","title":"Registration deadline","note":""}`),
`videoUrl` (YouTube link, dile Home e video dekhabe), `credits` (jemon `{"name":"Nam","role":"Developer"}`) ar `contacts`.

## Chalanor niyom
1. **Node.js 18 ba tar porer version** install korun (https://nodejs.org). Check: `node -v`
2. Zip extract kore terminal e folder e jan: `cd ndsc-fest`
3. Admin er username ar password set korun: `node set-admin.js`
4. Server chalu korun: `node server.js`
5. Browser e kholun:
   - Website: http://localhost:3000
   - Admin panel: http://localhost:3000/admin

`npm install` lagbe na, database o install korte hobe na. Bondho korte `Ctrl + C`.

Step 3 skip korle prothom bar server chalu howar shomoy terminal e `ndsc-admin` er ekta random password ekbar dekhabe.
Password bhule gele abar `node set-admin.js` chalan, tarpor server restart korun.

Onno port: Mac/Linux `PORT=4000 node server.js`, PowerShell `$env:PORT=4000; node server.js`

Same Wi-Fi er phone theke test: `HOST=0.0.0.0 node server.js` (PowerShell: `$env:HOST="0.0.0.0"; node server.js`),
tarpor phone e `http://<computer-er-IP>:3000`. Ei connection encrypted na, tai shudhu bishshosto network e test er jonno.

## Launch er age
**Admin panel > Settings** theke date, countdown, venue, fee, registration open/bondho ar payment number din. Code edit lagbe na.
Number khali thakle site student der taka pathate mana kore. Settings `data/settings.json` e save hoy ar `config.json` er default er upore kaj kore.

`config.json` e shudhu egulo bodlate hobe: `edition` (card e chhapa hoy), `hashtag`, `address`, `facebook`, `instagram`,
`contacts`: `[{ "name": "...", "role": "General Secretary", "phone": "..." }]`

Event, niyom o segment: `public/js/events-data.js` (ekhon goto bosorer tottho). Chalu registration thakle kono event er `id` bodlaben na.
Form er validation: `public/js/form-rules.js`.

## Page gulo
- `/` : ek page er fest website (events, registration, rules, FAQ)
- `/notifications` : registration status ar participation card
- `/admin` : lukano admin panel (Registrations ar Settings)

## Notun version e update
Purono folder er `data/` folder ta notun folder e copy korun. Tahole admin password ar registration thakbe.

## Kivabe kaj kore
1. Student register kore ar ekta **Registration ID** pay.
2. Admin panel e card ashe. Admin bKash/Nagad account e TrxID ar taka milie **Confirm** ba **Reject** kore.
3. Je device theke register koreche, sekhane **Notifications** page e participation card ashe (download/print kora jay).
   Onno device e Registration ID + phone number dite hoy. Tai ekjoner card onno keu shohoje dekhte pare na.
4. Student ID hariye fellel, porichoy jachai kore admin panel theke ID janano jabe.

Email ba SMS pathano hoy na. Payment automatic verify hoy na, admin ke nije milate hobe.
Ek email ar ek TrxID diye ekta-i active registration hoy (rejected hole abar kora jay).

## Data
- Shob registration: `data/registrations.json`. Eta **nijomito backup** rakhun.
- `data/` folder GitHub e upload korben na (`.gitignore` e deoa ache). Ete student der personal info thake.

## Vercel e publish
1. Code ta GitHub er **private** repo te push korun (`data/` folder `.gitignore` e ache, upload hobe na).
2. vercel.com e GitHub diye login > **Add New > Project** > repo import. Framework Preset: **Other**.
3. Environment Variables: `ADMIN_USERNAME` ar `ADMIN_PASSWORD` (kompokkhe 12 character).
4. Deploy korar por project er **Storage** (ba Marketplace) theke **Upstash Redis** toiri kore project e connect korun. Region: Singapore.
   `KV_REST_API_URL` ar `KV_REST_API_TOKEN` (ba `UPSTASH_REDIS_REST_URL`/`_TOKEN`) nam e variable thakte hobe.
5. **Redeploy** korun. Tarpor `/admin` > Settings e payment number, fee ar date din.

Database ba admin variable na thakle site error dekhabe. Vercel e kokhono file e data save hoy na.
Computer/Termux er `data/` er registration ba settings online database e nije theke jabe na.
Admin password bodlate Vercel e variable bodle redeploy korun. Age theke login kora session shorboccho 8 ghonta thake.

Files: `vercel.json` (routing), `api/index.js` (function), `store.js` (file ba Redis storage).

**Plan:** Vercel er free Hobby plan non-commercial use er jonno. Launch er age Fair Use Guidelines dekhe nin:
https://vercel.com/docs/limits/fair-use-guidelines
Free plan ar database er usage limit dashboard e nojore rakhun ar admin panel theke nijomito CSV download korun.

## Onno hosting
Redis na thakle app file e data save kore, tai permanent disk lagbe. HTTPS ar `NODE_ENV=production` bebohar korun.
Reverse proxy er pichone chalale shob visitor er IP ek dekhabe, fole rate limit shobar jonno ekshathe kaj korbe.
File mode e server er ekta-i instance chalaben.
