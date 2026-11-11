# Connect Contact Us to EMAIL INQUIRIES

Netlify keeps the original verified `contact` submission. Its event function forwards that submission to the spreadsheet. Column A uses the Netlify submission ID, so delivering the same event twice adds one row. Column F contains the message and column G contains the original submission time in Philippine time. Phone and business name are optional.

## Set up the receiving sheet

1. Sign in with an account that can edit [EMAIL INQUIRIES](https://docs.google.com/spreadsheets/d/1Ry-vLx7Wh4HqFof0ip199kVREVckS4idUZFDCUf4XF4/edit#gid=0). On the linked tab, confirm the headers in A1:G1 are **ID, Full Name, Email Address, Phone Number, Business Name, Message, Date and Time**.
2. In the sheet, choose **Extensions → Apps Script**. Add the contents of [Code.gs](./Code.gs) to the script project and save. Under **Services**, click **+** and add **Google Sheets API** (identifier `Sheets`). If the script uses a custom Google Cloud project, also enable the Google Sheets API in that project. [Google’s advanced service setup](https://developers.google.com/apps-script/guides/services/advanced#enable_advanced_services)
3. Generate a private token on your computer. In Command Prompt, run:

   ```cmd
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

   In Apps Script, go to **Project Settings → Script properties** and save the token as `INQUIRY_WEBHOOK_TOKEN`.
4. Choose **Deploy → New deployment → Web app**. Select **Execute as me** and **Who has access: Anyone** so Netlify can call the script. Authorize access and copy the deployment URL ending in `/exec`. Keep the spreadsheet’s own sharing restricted. The script checks the private token before opening the sheet. [Google’s web app deployment guide](https://developers.google.com/apps-script/guides/web#deploy_a_script_as_a_web_app)

## Try the contact form on localhost

The setting below retains `/exec/TOKEN` for configuration compatibility. The server extracts the token and sends it in the JSON request body as `webhook_token`, posting to the bare `/exec` URL. Google rejected requests with a token path before they reached this deployment. Deploy the updated `Code.gs` receiver when updating the server; it accepts this body token and still supports older path-token callers.

1. After deploying the Apps Script web app, open the project’s `.env`. Set `CONTACT_SHEETS_WEBHOOK_URL` to the complete URL: `https://script.google.com/macros/s/DEPLOYMENT_ID/exec/YOUR_TOKEN`. Replace `YOUR_TOKEN` with the same 64-character lowercase hexadecimal token saved in Apps Script. Only the local server reads this setting.
2. Start or restart `npm run dev`. Open `/contact` at the local address Vite prints, for example `http://localhost:5173/contact`.
3. Submit a labeled test message. This writes a **real row** directly to the configured spreadsheet. The local form clears after Google acknowledges that inquiry. If delivery is uncertain, leave the fields as they are and retry so the form reuses its inquiry ID.

## Activate on Netlify

1. Under **Project configuration → Environment variables**, add `CONTACT_SHEETS_WEBHOOK_URL`. Set its production value to the deployment URL followed by a slash and your token: `https://script.google.com/macros/s/DEPLOYMENT_ID/exec/YOUR_TOKEN`. Make it available to **Functions**. Keep the complete URL in Netlify’s private settings.
2. Enable **Forms → Enable form detection** if needed. Deploy the project through its connected Git repository or with Netlify CLI so the deployment includes `netlify/functions/submission-created.mjs`. A manual upload of only `dist` contains the website but omits the function. Netlify registers the function for verified submissions automatically. [Netlify event functions](https://docs.netlify.com/build/functions/trigger-on-events/)
3. Send a clearly labeled test inquiry through the **deployed** Contact Us page. Verify it appears once in Netlify’s `contact` submissions and once in the sheet, with the message in F and Philippine time in G. A local Vite preview does not submit to Netlify Forms.

If a submission is in Netlify but missing from the sheet, check the **submission-created** function logs and **Apps Script → Executions**. Verify the deployed script version, secret URL, Sheets service, and A1:G1 headers. The original inquiry remains in Netlify for recovery if delivery attempts are exhausted.

## Diagnose a connection without adding a row

Run `npm run contact:check`. This server-side check reads `.env`, sends the token in a JSON body to `/exec`, and asks the updated receiver to check the sheet headers and Sheets API access. It never submits a contact inquiry, prints the private URL, or prints the token. A successful result verifies authentication and read access; confirm actual delivery with a labeled inquiry when ready.

Local 502 responses include a safe `code` in the Network response: `google_access` (Google access rejected), `google_deployment` (deployment not found), `webhook_token` (token mismatch or old receiver), `script_rejected` (receiver could not process the inquiry), `unexpected_response`, `network`, `timeout`, or `upstream_busy`. Form values stay intact after every failed or unconfirmed delivery.
