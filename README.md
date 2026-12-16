# Registrar monitoring and analytics

Node.js, Chart.js and one Vercel Function with read-only Sheets access.
Only the login screen and static assets are public. Dashboard HTML and records require authentication.
No database is required.

## Connect Google Sheets

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project.
2. Open the [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) in that project and click Enable.
3. Under IAM & Admin → Service Accounts, create a dedicated service account. Skip project roles and domain delegation.
4. Open the account → Keys → Add key → Create new key → JSON. Keep the downloaded file outside the repository. See [Google's credential guide](https://developers.google.com/workspace/guides/create-credentials).
5. Open [the supplied spreadsheet](https://docs.google.com/spreadsheets/d/1yLhzayXPcbaVMkD7oTdlzr_jQ04GGVk_8kZUjhjznFY/edit). Share it with the JSON client_email as Viewer. For personal data, set General access to Restricted and review existing viewers before use. Anyone with link access can bypass website login by opening the sheet directly.
6. Use one heading per field in row 1 in any order. Data starts on row 2. Only the 17 recognized fields are returned. Unavailable metrics are labeled or omitted from charts. Do not interpret zeros for unavailable fields as verified totals.

## Live worksheets

Use **Google Sheets worksheet** to switch tabs. The dashboard starts on Sheet1 when available, otherwise the first eligible tab. Switching resets filters. To add a batch, copy the header row into a new visible tab in the same spreadsheet and add its records. The next sync picks it up automatically. Renaming a tab preserves the selection during the session.

Each visible grid tab with an unambiguous ULI, Date Started or Training Results column is available to dashboard users. Header aliases also work. Keep unrelated or confidential records in a separate spreadsheet. The server reads the workbook in one request per sync, so large workbooks may take longer.

**All Sheets** combines eligible tabs, including repeat rows. Avoid duplicate copies of the same batch. Choose **Unique Trainees** to count distinct ULIs across tabs. Use matching headers for comparable totals. A warning identifies columns unavailable on some tabs. Exports follow the selected source.

## Worksheet headers

| Heading | Accepted alternatives or values |
|---|---|
| ULI | Unique Learner Identifier. Format as plain text before entry to preserve zeros. |
| Sex | Gender. Female or Male |
| Civil Status | |
| Highest Educational Attainment | |
| Employment Status Before the Training | Employment Status |
| Classification of Worker | |
| Qualification/Program Title | Course |
| Classification of Clients | |
| Delivery Mode | Institution-Based Training (IBT) or Community-Based Training (CBT). Codes alone also work. |
| Date Started | Use Sheets date cells. Text accepts YYYY-MM-DD or M/D/YYYY. |
| Training Results | Completed marks a graduate |
| Graduation Date | Date Graduated or Date of Graduation. If no graduation heading is present, Date Finished or Date Completed is accepted. |
| Scholarship Status | Training Status, Training Status/Scholarship Status or Scholar Type. Enter Scholar or Non Scholar. |
| Type of Scholarship | Type of Scholarships or Scholarship Type. STEP, TWSP, PESFA or another program name |
| Training Venue | Complete Address of Provider/Training Venue (For Mobile Training) |
| Type of Disability | Disability Type |
| Causes of Disability | Cause of Disability |

To restrict the source, first confirm the service account has individual Viewer access. In the sheet select Share → General access → Restricted → Done. Review remaining viewers and refresh the dashboard to check access.

## Counting and interpretation

- Each row with at least one populated recognized field is an applicant record. Unique counts use distinct trimmed nonempty ULIs, never names.
- A valid start marks enrollment. Completed counts as graduation even without a start. The rate includes only enrolled completions over enrollments, ignoring the population selector and retaining all other filters. Both conditions must hold on the same record.
- Scholarships use enrolled rows when enrollment dates are available. Otherwise the charts show selected applicants and omit enrolled beneficiary cards. The four scholarship cards always use distinct ULIs. A person may appear in multiple programs, modes or statuses. When a trainee has several categories, the chart counts each unique trainee once per category and uses total memberships for percentages. Overall totals are recomputed independently.
- Donuts exclude unclassified values. Legends show category counts and percentages. Delivery mode charts use recognized modes only. Record counts and unique counts can differ. The overview status chart includes all selected applicants.

## Dashboard

Choose a month, a year, or both under Date started and Graduation date. A month alone matches that month across all years. Selecting both date groups requires both conditions on the same training record. A graduation period includes Completed records with valid graduation dates only. Undated completions count toward unfiltered totals. When a graduation period is selected, the dashboard hides the graduation rate because the selection contains graduates only.

On Training, select a slice in Starts by month or Graduations by month to filter all views. The monthly charts use dated records. In unique mode, a trainee with records in several months counts once in each of those months. Current view exports follow the same filters.

Use Overview, Training, Scholarships and Trainee Profiles to see totals and charts. Choose any doughnut slice or its legend label to filter all views by that category. Click or tap any filter to pick an option, or type part of a value and press Enter to select the highlighted match. Use the arrow keys to navigate, Escape to cancel and Reset filters to clear the selection. Use the filters in chart headers to combine categories across views. Choose the population and counting method beside the summary. Remove an active filter with its cross or choose Reset filters to clear all selections. Use the sun and moon switch to toggle dark mode. The dashboard starts with the device preference and remembers your selection in this browser.

## Import Excel or CSV

Sign in and choose **Import Excel / CSV**. Select a .xlsx, .xls, .xlsm or .csv file. Use one heading per column and one training record per row. The first 50 rows are checked for headings. The Registrar form headings Date Started (mm-dd-yyyy) and Type of Scholarships are accepted. Format ULI as text to keep leading zeros. Use Excel date cells, YYYY-MM-DD or MM/DD/YYYY dates.

Choose a worksheet beside the filename if the workbook contains multiple visible sheets with recognized data. The dashboard displays one worksheet at a time. It ignores hidden sheets and does not execute macros. CSV supports comma, semicolon and tab delimiters.

Import runs in this browser tab. It pauses automatic Sheets updates and resets filters. A failed import keeps the previous view. Select **Back to Google Sheets** or reload to discard the local data and resume live updates. No spreadsheet file is uploaded or written to Google Sheets.

## Export Excel or CSV

Select **Export** beside **Import**. Choose the current view or every record in the active worksheet, then choose Excel or CSV and select **Download**. The counts show training rows, including repeat enrollments. The current view respects active filters and the Scholarships page's enrollment scope. Downloads include recognized columns only. Excel keeps identifiers as text. CSV readers may automatically convert numbers, so import ULI as text when opening a CSV in Excel. Formula-like CSV values are prefixed with an apostrophe. Files are created in the browser.

## Local setup

Install Node.js 24 LTS. From the project folder in PowerShell run

```powershell
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Edit .env locally. Keep the supplied SPREADSHEET_ID or use GOOGLE_SHEET_ID, which takes precedence. Set GOOGLE_CLIENT_EMAIL to client_email. Copy the entire quoted private_key value from the JSON into GOOGLE_PRIVATE_KEY, including its double quotes and escaped newlines, without the trailing comma. For new installations set DIRECTORY_PASSWORD to the random string you generated (minimum 8 characters, 20 or more recommended). Never commit or upload the JSON key or .env.

Run `npm.cmd test` for mocked API tests and `npm.cmd start` to serve [the directory](http://127.0.0.1:3000). Restart after changing .env. Enter the directory password. Add, edit and remove a fictional row in Sheet1 and check the display after each sync. Last synced uses the viewer's local time.

## VS Code shortcuts

Open the project folder in VS Code. Allow automatic tasks for this workspace when prompted. If necessary, use Ctrl+Shift+P and select Tasks: Manage Automatic Tasks in Folder, then allow and reopen the folder.

The server starts automatically and checks the sheet once. Open the printed URL and enter DIRECTORY_PASSWORD from .env to start five-second updates. Stop the automatic server before starting another on the same port.

- **F5** starts the server with debugging.
- **Ctrl+Shift+B** starts the server in the integrated terminal.
- **Ctrl+C** stops the server when the running terminal has focus and no text is selected. **Shift+F5** also stops debugging.

Both commands load .env if present. Restart after editing it. Open the URL printed in the terminal.

## Vercel

1. Push the project to a private Git repository without credentials. Import it via Vercel → Add New → Project.
2. Select Other as the framework and Node.js 24. Keep the vercel.json settings. The build runs npm run build to copy Chart.js into public. The protected dashboard.html is bundled with [the Node.js function](https://vercel.com/docs/functions/runtimes/node-js) in api/records.js.
3. Add all four environment variables in project settings for Production. Paste values without surrounding quotes. The private key accepts actual line breaks or literal backslash-n sequences. Keep secrets out of untrusted previews.
4. Deploy, open the HTTPS URL and repeat the local check. Redeploy after changing variables.

Share the password only with authorized viewers through a secure channel. Login exchanges it for an eight-hour signed HttpOnly session cookie. Lock clears displayed records and expires the browser cookie. Rotate the password when access changes. For individual revocation or auditing use an identity provider before deploying sensitive records.

Each active tab polls every five seconds. Requests in flight are skipped and nearby reads can share a result within one server instance. After a failed sync the previous table stays visible while polling retries. Check sharing, credentials, tab name and [Sheets quotas](https://developers.google.com/workspace/sheets/api/limits) if errors persist. This setup is intended for a small audience.
