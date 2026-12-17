# Registrar monitoring and analytics

Open this folder in VS Code and press F5 to launch Registrar Live in your browser. Shift+F5 stops the debug session. Alternatively run `node --env-file=.env server.js` and open http://127.0.0.1:3187/. Use one launch method at a time. Google Sheets refreshes every minute. Importing a file pauses sync until you select Use Google Sheets or sign in again.

For offline use, open **Registrar.html** directly in Edge or Chrome and enter your dashboard password. Import a workbook or CSV. Locking or reloading clears the current data. Keep the original files and exports private. The password protects the generated dashboard, not separate spreadsheets.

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

On Training, use the month and year menus in Starts by month and Graduations by month to filter all views. A month alone matches that month across all years. Selecting both date groups requires both conditions on the same training record. A graduation period includes Completed records with valid graduation dates only. Undated completions count toward unfiltered totals. When a graduation period is selected, the dashboard hides the graduation rate because the selection contains graduates only.

On Training, select a slice in Starts by month or Graduations by month to filter all views. The monthly charts use dated records. In unique mode, a trainee with records in several months counts once in each of those months. Current view exports follow the same filters.

Use Overview, Training, Scholarships and Trainee Profiles to see totals and charts. Choose any doughnut slice or its legend label to filter all views by that category. Click or tap any filter to pick an option, or type part of a value and press Enter to select the highlighted match. Use the arrow keys to navigate, Escape to cancel and Reset filters to clear the selection. Use the filters in chart headers to combine categories across views. Choose the population and counting method beside the summary. Remove an active filter with its cross or choose Reset filters to clear all selections. Use the sun and moon switch to toggle dark mode. The dashboard starts with the device preference and remembers your selection in this browser.

## Import Excel or CSV

Sign in and choose **Import Excel / CSV**. Select a .xlsx, .xls, .xlsm or .csv file. Use one heading per column and one training record per row. The first 50 rows are checked for headings. The Registrar form headings Date Started (mm-dd-yyyy) and Type of Scholarships are accepted. Format ULI as text to keep leading zeros. Use Excel date cells, YYYY-MM-DD or MM/DD/YYYY dates.

Choose a worksheet beside the filename if the workbook contains multiple visible sheets with recognized data. The dashboard displays one worksheet at a time. It ignores hidden sheets and does not execute macros. CSV supports comma, semicolon and tab delimiters.

Import runs in this browser tab and resets filters. A failed import keeps the previous view. Choose Clear file to discard imported data.

## Export Excel or CSV

Select **Export** beside **Import**. Choose the current view or every record in the active worksheet, then choose Excel or CSV and select **Download**. The counts show training rows, including repeat enrollments. The current view respects active filters and the Scholarships page's enrollment scope. Downloads include recognized columns only. Excel keeps identifiers as text. CSV readers may automatically convert numbers, so import ULI as text when opening a CSV in Excel. Formula-like CSV values are prefixed with an apostrophe. Files are created in the browser.

## Rebuilding after changes

Use Node.js 22.9 or later and npm ci. Set DIRECTORY_PASSWORD in .env (at least 8 characters). Run npm run build to generate Registrar.html, then npm test. Rebuild after password changes. Older copies still use their original password. Keep .env private.

## Adding worksheet tabs

Create a visible tab in the connected Google spreadsheet. Copy the heading row into row 1 and put records below it. Keep ULI as plain text. Columns can be reordered. At least one of ULI, Date Started or Training Results must be recognized and unambiguous. Keep summaries and backup copies hidden to exclude them.

Choose Refresh Sheets or wait one minute. With multiple compatible tabs, use the worksheet selector to choose one or All worksheets. Refresh keeps your selection by tab ID even after renaming. If it disappears, the first available tab is shown. Combined totals and exports include repeat rows. Unique Trainees counts each nonempty ULI once across the selection. A warning identifies fields missing on some tabs.
