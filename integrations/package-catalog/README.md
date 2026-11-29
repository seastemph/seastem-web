# Package catalog and staff login

Visitors use `/services#packages`. The private editor at `/admin` accepts **seastemph@gmail.com** using an email and password. The account, sessions, and packages live in MongoDB. Google OAuth setup is no longer needed for CMS login. The existing Contact form still sends inquiries to its Google Sheet.

## Set up the Seastem database

Use a new cluster named **seastem-cms**. Leave the existing **ashgard-cms** cluster and its data untouched.

1. In [MongoDB Atlas](https://cloud.mongodb.com/), create a project named **Seastem**. Create a **Free** cluster named **seastem-cms** in a nearby available region. Atlas supports one Free cluster per project. [Create a Free cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/)
2. In **Database & Network Access**, create a password database user, for example `seastem_app`, with a generated password and the `readWrite` role scoped to `seastem_dev`. This database connection credential is separate from the website's staff sign-in. [Database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
3. Add your current public IP to the network access list for local development. [Atlas network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
4. Open **Connect → Drivers**, choose **Node.js**, and copy the `mongodb+srv://` connection string. Replace the password placeholder with the database user's password, URL-encoding reserved characters if present. Store the completed URI in the ignored `.env` file. [Connect a driver](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)
5. Set `MONGODB_DB=seastem_dev`. MongoDB creates the database when the seed commands write records. Keep the existing contact webhook entry.

| Variable | Usage | Value |
| --- | --- | --- |
| `MONGODB_URI` | Server and seed commands | Private driver URI for **seastem-cms** |
| `MONGODB_DB` | Server and seed commands | `seastem_dev` locally; use a separate production database such as `seastem_prod` |
| `ADMIN_INITIAL_PASSWORD` | Local admin seed command only | Temporary first-login password; remove after successful account creation |

The tracked `.env.example` has empty placeholders. The private local `.env` has been prepared for setup. Never add a `VITE_` prefix to a database URI or password: Vite exposes prefixed values in the browser build.

If a local connection fails with `querySrv ECONNREFUSED` or an SRV DNS timeout, use Atlas's **Legacy URI String** option to obtain the equivalent standard `mongodb://` URI. Preserve every server hostname, port, replica-set option, and `tls=true` (or `ssl=true`). Simply removing `+srv` does not produce an equivalent connection. This avoids the SRV lookup without changing computer-wide DNS settings. [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

## Create the account and publish packages

With Node 24, run:

```sh
npm run admin:seed
npm run packages:seed
npm run dev
```

`admin:seed` creates the approved email account once, stores a salted scrypt hash, and marks its temporary password for replacement. Rerunning it preserves an existing account and password. It never creates a default account from a web request. Remove `ADMIN_INITIAL_PASSWORD` from `.env` after account creation.

1. Open `/admin` on the local address printed by Vite. Enter `seastemph@gmail.com` and your temporary password.
2. Choose a different password of 12–128 characters before editing. Use a unique passphrase; only-numeric passwords and repeated single characters are rejected. Enter the current password and confirm the new one. **Change password** remains available after setup.
3. Select **Landing Page**, check the draft prices, use **Preview**, then **Publish**. Saving a draft leaves the published catalog intact. Package seeding inserts only missing drafts; Business Website and Booking Website start with blank prices.
4. Open `/services#packages` to confirm publication and Contact handoff. A quote request opens the editable Contact form; sending the form delivers the inquiry.

The unconfigured Vite server supplies a read-only Landing Page example when both database variables are empty. Marketing editorial drafts are never returned as a public fallback. A partially configured connection fails visibly. `npm run preview` serves static build files only; use Netlify Dev or a deploy preview to check packaged functions.

## Marketing packages

Use the same Seastem database and staff account. Initialize the new catalog once against the intended database:

```sh
npm run marketing:seed
```

This inserts only missing records in `marketing_packages`; reruns preserve all edits and publications. It creates seven unpublished groups containing 22 offerings: monthly Social Media Management, SEO and Email Marketing, plus one-time offerings for those services and Branding & Design. It does not change `website_packages`, staff accounts, or contact settings.

Every monthly PHP and USD price starts at **0**, meaning **price not set**. Zero is allowed in saved drafts, but a visible monthly plan needs positive prices in both currencies before it can be published. Prices are authored independently; no exchange-rate conversion is applied. One-time work always uses **Custom Quote**, with **To Be Agreed** as its initial delivery text.

In `/admin`, choose **Marketing Services**, the billing mode, service, and plan. Review the proposed content, fill in prices, and edit **Full inclusions**, **Scope and limitations**, **Summary note**, and one-time **Delivery** text. The original references supplied full details for seven offerings; the other fifteen contain suggested editorial copy requiring review. The monthly summary derives its first two lines from **Full inclusions**, so there is no separate comparison-highlights field.

Use visibility controls to leave incomplete plans hidden and order controls to arrange the cards. **Save draft** preserves the live version. **Preview** displays the current editing state without publishing. **Publish** applies to the selected service/billing group and includes only visible plans; hiding every plan and publishing withdraws that group. Hidden plans remain in the saved draft for future editing. Empty or whitespace-only required fields prevent publication. Unsaved-edit warnings and revision conflicts protect ongoing work.

The public `/api/marketing-packages` route returns published groups only. Protected routes under `/api/admin/marketing-packages` use the existing staff session and same-origin checks. Website and marketing routes share the database pool but load independently; an uninitialized marketing collection does not block website packages. Deploy both the frontend and the updated Netlify function route configuration.

**Request This Plan** opens the existing editable Contact form with the selected service, billing, plan, currency and price/custom-quote details. The customer still submits the Contact form to send the inquiry.

## Deploy to Netlify

Set `MONGODB_URI` and `MONGODB_DB` in the Functions scope for the intended deployment context. Use a database user scoped to the production database. The seed-only temporary password does not belong in Netlify or the browser. Remove unused Google client ID variables.

Allow Atlas connections from the deployed backend. Netlify's default function egress addresses can vary; allowlisting your home IP only enables local development. Configure deployment network access before testing. [Netlify private connectivity](https://docs.netlify.com/manage/security/private-connectivity/) · [Function environment variables](https://docs.netlify.com/build/functions/environment-variables/)

Deploy the frontend and Netlify Functions together. Seed the intended production database separately, log in at `/admin`, replace its temporary password, then review and publish Landing Page. Verify login, refresh, draft save, publication, and sign-out on the HTTPS deployment. Later content edits need only CMS publication.

### Troubleshoot live storage errors

If the editor says **Package storage is unavailable**, open **Cloud compute → Functions → packages** in Netlify and retry the failing action once. The function logs error names, numeric MongoDB codes, and allowlisted network codes; it never logs raw driver messages, connection strings, or passwords. Environment changes require a new deployment before the function uses them. [Function logs](https://docs.netlify.com/build/functions/logs/)

| Logged detail | Check |
| --- | --- |
| `MongoServerSelectionError` / `ReplicaSetNoPrimary` | Atlas network access for the deployed backend, cluster availability, and the complete connection URI. A selection timeout alone does not prove an IP access-list problem. |
| MongoDB code `18` | The database username, password, and `authSource` in `MONGODB_URI`. This is separate from the CMS password. |
| MongoDB code `13` | The database user's permissions for `MONGODB_DB`, including creating the CMS indexes. |
| `ENOTFOUND`, `ENODATA`, or `querySrv` | The cluster hostname and DNS resolution. |
| `MongoTopologyClosedError` | Confirm the connection-recovery fix is deployed, then inspect the preceding connection error. |

The API awaits one shared connection before performing database work. It reuses healthy pools, retires clients whose initial connection failed or whose topology closed, and reconnects on a later request. It does not replay a failed save, publication, or authentication operation. Signed-out session checks do not need a database connection. [MongoDB connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

## Authentication behavior

- Only the seeded active admin account is accepted. There is no public registration endpoint.
- Passwords use asynchronous scrypt with a random salt (`N=32768, r=8, p=3`). MongoDB never stores a plaintext password. [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- The browser holds a random session ID in a host-only `HttpOnly`, `SameSite=Strict` cookie; HTTPS deployments also use `Secure` and the `__Host-` prefix. MongoDB stores only its SHA-256 digest. Nothing is saved to local storage. Sessions last eight hours; temporary-password sessions last 15 minutes and cannot read or edit packages. [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Password changes invalidate all earlier sessions and issue a new session. Sign-out revokes the active session server-side. Explicit expiry checks apply before MongoDB's TTL cleanup runs.
- Same-origin checks protect sign-in, sign-out, password changes, and package writes. Shared MongoDB counters allow five attempts per account and 25 per client address per 15-minute window. Password changes have a separate five-attempt limit.
- Collections are `admin_users`, `admin_sessions`, `admin_login_attempts`, `website_packages`, and `marketing_packages`. Public package responses contain only published content.

## Recover a lost password

There is no email reset flow in this phase. An authorized database operator can reset the single admin deliberately: generate a new hash with the server's `hashPassword` helper, update only that admin's `passwordHash`, set `mustChangePassword: true`, increment `passwordVersion`, and remove that user's sessions. The seed command deliberately does not reset an existing password.
