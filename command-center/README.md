# Command center

A private dashboard at `/command-center` for Wishfora, PromptVar and ViewportKit. One Google account may open it.

## How it works

- `lib/command-center/sources/` reads each service through its official API. Only the Chrome store has none, so its public page is read.
- The page shows the saved numbers at once, then reads whatever is out of date. Vercel's timer (`vercel.json`) does the same every hour. A failed read keeps the last good numbers and says so.
- Submissions are written down on the Releases tab. A Chrome, Edge or Firefox line turns live when the public store page shows that version. With the two review keys below, Chrome and Google Play also report "in review" and "refused" by themselves.
- Saved numbers, submissions, reminders and ticks live in a private schema (`command_center`) in the Wishfora database.
- Product totals are counted inside each database by `command-center/*.sql`. Those functions check a token and return totals only: no names, emails or content. The site holds no key that can read customer records.
- `lib/command-center/insights.ts` holds the rules behind "To do" and "Going well", `lib/command-center/submissions.ts` those for submissions and deploys.
- `npm run dev` shows made-up numbers when no database is set.

## Access

`COMMAND_CENTER_EMAIL` names the owner. Every page, action and refresh checks for a Google session with that verified address. The GitHub sign-in of `/admin` does not open it, and the other way round. Without `AUTH_SECRET` or the Google keys, nobody gets in.

## Setup

1. Run `node command-center/setup.mjs <folder outside this repository> <your Google address>`. It makes the secrets and three files.
2. Run `wishfora-viewportkit.sql` and `promptvar.sql` in the matching Supabase SQL editors. To undo, run `command-center/remove.sql`.
3. Import `vercel.env` in the Vercel project's environment variables, for Production only.
4. Add the keys below and redeploy. Each source starts working when its own keys exist.

| Source | Setting | What to create |
| --- | --- | --- |
| Sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth web client with the redirect address `https://<domain>/api/auth/callback/google` |
| Search Console, Analytics | `GOOGLE_SERVICE_ACCOUNT` | The JSON key of a Google service account, added as a restricted user of each property |
| Analytics | `COMMAND_CENTER_GA_PROPERTIES` | `{"PromptVar":"<property number>"}` |
| Chrome store reviews | `COMMAND_CENTER_CHROME_PUBLISHER` | The publisher number from the Chrome developer dashboard. Add the service account there under Account, and turn on the Chrome Web Store API in its Google Cloud project |
| Google Play reviews | `COMMAND_CENTER_PLAY_TRACKS` | `{"Wishfora":"package.name/track"}`. Invite the service account in Play Console with view-only access, and turn on the Google Play Android Developer API |
| Databases | `WISHFORA_SUPABASE_URL`, `WISHFORA_SUPABASE_KEY`, `PROMPTVAR_SUPABASE_URL`, `PROMPTVAR_SUPABASE_KEY` | The project address and its public (publishable) key, never the secret one |
| Vercel | `VERCEL_API_TOKEN`, `VERCEL_TEAM_ID` | A token limited to the team |
| Vercel | `COMMAND_CENTER_VERCEL_PROJECTS` | `{"Wishfora":"prj_…","All":"prj_…"}`, where "All" is this site |
| GitHub | `GITHUB_READ_TOKEN` | Fine-grained token with Actions: read |
| GitHub | `COMMAND_CENTER_GITHUB_REPOS` | `{"Wishfora":"owner/name@branch"}` |
| Brevo | `BREVO_API_KEY` | Shared with the contact form |
| Bing | `BING_WEBMASTER_KEY` | API key from Bing Webmaster Tools |
| Paddle | `PADDLE_READ_KEY` | API key with read access to transactions and subscriptions |
| Paddle | `COMMAND_CENTER_PADDLE_PRODUCTS` | `{"pro_…":"Wishfora"}` |
| Product Hunt | `PRODUCT_HUNT_TOKEN` | Developer token |
| Optional | `COMMAND_CENTER_TIME_ZONE` | The time zone that decides what "today" is, `Africa/Tunis` by default |
