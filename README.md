# Registrar monitoring and analytics

Use the dashboard to review applicants, enrollments, graduations and scholarships. Make corrections in the original spreadsheet, then refresh or import it again. The dashboard reads data without updating the source.

## Open the dashboard

| If you have | How to start |
|---|---|
| A copy of `Registrar.html` and a spreadsheet | Open the HTML file in Edge or Chrome. Enter the dashboard password, select **Open dashboard**, then **Import**. No server or Google account is needed. |
| A configured live installation | Run `npm start` in the project folder. Open [Registrar Live](http://127.0.0.1:3187/) on the same computer and sign in with the dashboard password. Google Sheets loads automatically. |
| Only the project source | Follow [First-time setup](#first-time-setup) to generate the offline file or connect Google Sheets. |

Select **Lock dashboard** when finished. Locking or reloading returns you to sign-in and clears imported data. Keep original files and downloads private. The dashboard password does not protect separate spreadsheets or exports.

## First-time setup

Install Node.js 22.9 or later with npm. Open PowerShell in the folder containing `package.json` and run these commands. The second command preserves an existing configuration.

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Open `.env` in a text editor. Set `DIRECTORY_PASSWORD` to a private password of at least eight characters. Save the file. Keep the password, `.env` and service account key private.

### Build the offline dashboard

Only `DIRECTORY_PASSWORD` is required. Run `npm run build` to create or replace `Registrar.html` in the project folder. Open that file and sign in. Rebuild after changing the password or dashboard code. Older copies retain their original password.

### Connect Google Sheets

1. Use a Google Cloud project with the Google Sheets API enabled and a service account with a JSON key.
2. Share the spreadsheet with the service account's `client_email` as a **Viewer**. Confirm it has direct access before setting **General access** to **Restricted**.
3. Fill in the remaining settings in `.env` and save.

| Setting | Value |
|---|---|
| `SPREADSHEET_ID` | Copy the part between `/d/` and `/edit` in the spreadsheet URL. Omit the tab's `gid`. |
| `GOOGLE_CLIENT_EMAIL` | Copy `client_email` from the service account JSON. |
| `GOOGLE_PRIVATE_KEY` | Copy the entire quoted `private_key` value, including the BEGIN and END lines and literal `\n` sequences. Omit the trailing JSON comma. |

Run `npm start` and leave the terminal open. Visit [http://127.0.0.1:3187/](http://127.0.0.1:3187/) and sign in. Stop the server with **Ctrl+C**. In VS Code you can also press **F5** to launch **Registrar Live** and **Shift+F5** to stop it. Use one launch method at a time. Restart the server and reload the page after changing settings or code.

## Load records

Google Sheets refreshes every minute while live sync is active. Select **Refresh Sheets** for an immediate update. Importing a local file pauses sync. Select **Use Google Sheets** or sign in again to resume.

### Import Excel or CSV

Sign in and choose **Import**. Select a .xlsx, .xls, .xlsm or .csv file. Use one heading per column and one training record per row. The first 50 rows are checked for headings. The Registrar form headings Date Started (mm-dd-yyyy) and Type of Scholarships are accepted. Format ULI as text to keep leading zeros. Use Excel date cells, YYYY-MM-DD or MM/DD/YYYY dates.

Choose a worksheet beside the filename if the workbook contains multiple visible sheets with recognized data. The dashboard displays one worksheet at a time. It ignores hidden sheets and does not execute macros. CSV supports comma, semicolon and tab delimiters.

Import runs in this browser tab and resets filters. A failed import keeps the previous view. Choose Clear file to discard imported data.

### Add Google Sheets tabs

Create a visible tab in the connected Google spreadsheet. Copy the heading row into row 1 and put records below it. Keep ULI as plain text. Columns can be reordered. At least one of ULI, Date Started or Training Results must be recognized and unambiguous. Keep summaries and backup copies hidden to exclude them.

Choose Refresh Sheets or wait one minute. With multiple compatible tabs, use the worksheet selector to choose one or All worksheets. Refresh keeps your selection by tab ID even after renaming. If it disappears, the first available tab is shown. Combined totals and exports include repeat rows. Unique Trainees counts each nonempty ULI once across the selection. A warning identifies fields missing on some tabs.

## Filter the dashboard

- Choose **Overview**, **Training**, **Scholarships** or **Trainee Profiles**. Set the population and counting method beside the summary.
- Select a chart slice, legend label or chart header filter to narrow all views. Type to search, navigate with the arrow keys and press **Enter** to select or **Escape** to cancel.
- On **Training**, use **Starts by month** and **Graduations by month** to select a month, year or both. A month alone covers every year. When both periods are set, the same row must match both.
- Graduation periods include only completed records with valid graduation dates. The graduation rate is hidden for this selection. Undated completions still count in unfiltered totals. A unique trainee can count once in each applicable month.
- Remove one filter with its cross or choose **Reset filters** to clear all selections.
- Click the round theme button to switch modes. It shows a sun in light mode and a moon in dark mode. The dashboard starts with your device preference and remembers your choice in this browser.

## Export Excel or CSV

Select **Export** beside **Import**. Choose the current view or every record in the active worksheet, then choose Excel or CSV and select **Download**. The counts show training rows, including repeat enrollments. The current view respects active filters and the Scholarships page's enrollment scope. Downloads include recognized columns only. Excel keeps identifiers as text. CSV readers may automatically convert numbers, so import ULI as text when opening a CSV in Excel. Formula-like CSV values are prefixed with an apostrophe. Files are created in the browser.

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

## Counting and interpretation

- Each row with at least one populated recognized field is an applicant record. Unique counts use distinct trimmed nonempty ULIs, never names.
- A valid start marks enrollment. Completed counts as graduation even without a start. The rate includes only enrolled completions over enrollments, ignoring the population selector and retaining all other filters. Both conditions must hold on the same record.
- Scholarships use enrolled rows when enrollment dates are available. Otherwise the charts show selected applicants and omit enrolled beneficiary cards. The four scholarship cards always use distinct ULIs. A person may appear in multiple programs, modes or statuses. When a trainee has several categories, the chart counts each unique trainee once per category and uses total memberships for percentages. Overall totals are recomputed independently.
- Donuts exclude unclassified values. Legends show category counts and percentages. Delivery mode charts use recognized modes only. Record counts and unique counts can differ. The overview status chart includes all selected applicants.

## Troubleshooting

| Problem | What to check |
|---|---|
| Missing password or configuration | Check that the file is named `.env` in the project folder and the password has at least eight characters. Restart live mode or rebuild the offline copy. |
| Port 3187 is already in use | Check whether Registrar Live is already running in VS Code or another terminal. Use the existing session or stop it before restarting. |
| Sync failed | Previously loaded records may still be visible. Check the internet connection, spreadsheet ID, key and Viewer access. After a server restart, reload the page and sign in again. |
| No trainee data found | Check for a visible worksheet with recognized headings and at least one data row. Try an unprotected workbook or CSV. |
| Totals look wrong | Check the selected worksheet, active filters, repeated rows, missing ULIs and date formats. |

After changing the code, run `npm test` to check imports, worksheet handling and analytics.

## Programs

Open Programs to browse the 25 qualifications in Programs.xlsx, even before importing records. Search narrows the visible titles only. Use the Course menu to filter dashboard records and current-view exports. Counts use the selected counting method and filters.

A worksheet whose only recognized column is Qualification/Program Title (or Course, Program Title or Qualification) adds catalog entries without adding trainee records. Include ULI or another recognized roster field for training records. Additional program titles are preserved. Case and extra spaces are normalized for matching, and NC levels stay separate.
