## Required Improvements & Fixes

### 1. Delete Functionality (Critical)

* When a file is deleted:

  * It **must be removed from the database**
  * It **must be removed from the UI**
* Currently, delete is **not working at all**.
  This needs to be fixed so deletion works correctly on **both backend and frontend**.

---

### 2. Date Format Error (Excel → DB → UI)

* Error received: **`column "yyyy" does not exist`**
* Root cause seems to be **Excel date format mismatch**
* Fix required:

  * Properly parse Excel date formats (including Excel serial dates)
  * Store dates correctly in DB
  * Display dates in a **consistent, accurate UI format** (e.g. `DD-MM-YYYY`)
* UI must always show a **valid date**, no parsing errors.

---

### 3. Tags UI Improvements

* If there are **too many tags**:

  * Add a **“Hide / Show” button**
* All tag filters must be shown in **sorted order (A–Z)**

---

### 4. Tag Search Bar (Fuzzy Search Required)

* Add a **search bar above the tags section**
* Search behavior must be **fuzzy / partial matching**, not exact:

  * Typing `app` → should show `Apple`
  * Typing `ple` → should still show `Apple`
* Only **matching tags should be displayed** while searching

---

### 5. Remove Old Search & Add Better Filters

* Remove: **“Search Particulars Keyword Search”**
* Instead, add **multiple meaningful filter options** (better UX-focused filters)

---

### 6. Tag-Specific Analysis (Very Important)

* Analysis must be **strictly based only on selected tags**
* No mixed or global data should appear

#### Required Change:

* Above the **Analysis section**, add a **dropdown**
* This dropdown should contain **only the selected tags**
* User should be able to:

  * Select **one tag at a time**
  * View **complete analysis only for that specific tag**

---

### 7. Make All Sections Tag-Specific

The following sections must be **100% tag-specific**:

* Summary
* Trends
* Transactions

---

### 8. Add Graphical Analysis Section

* Add a **new Graph Section** after summary trends transations
* Show **visual / graphical analysis**
* Graphs must be **specific to the selected tag**
* also add **more analytical stats or insights**

---

### 9. Auto Tag Extraction (If Tags Column Is Missing)

If the uploaded Excel file **does not contain a Tags column**:

* Extract tags automatically from the **Particulars** column
* Each row **must have exactly one tag**
* Example mapping:

**Particulars**

```
NEFT/SRCB0000001/ABC TRAINERS AND CONSULTANTS
Normal Kharcha
NEFT/UNBA000BHPE/Bharat Pe
Normal Kharcha
Normal Kharcha
MPAY/UPI/TRTR/422105535815/TAUFIK SHAFIK /UCBA/XX
MPAY/UPI/TRTR/422105703705/SANDESH SHIVAJ/SBIN/XX
MPAY/UPI/TRTR/422106584373/TAUFIK SHAFIK /UCBA/XX
MPAY/UPI/TRTR/422113836426/N M SERVICE MA/YESB/XX
```

**Generated Tags**

```
ABC TRAINERS AND CONSULTANTS
Normal Kharcha
Bharat Pe
Normal Kharcha
Normal Kharcha
TAUFIK SHAFIK
SANDESH SHIVAJ
TAUFIK SHAFIK
N M SERVICE MA
```

---

### 10. Tag Editing (Before Analysis)

* Provide an option to **edit tags manually**
* Tag editing must happen **before analysis starts**
* User should be able to:

  * Edit
  * Correct
  * Customize tags easily

---

### 11. Uploaded Data Preview Section

* Create a section next to **📊 Transaction Analysis**
* Name it something like: **Uploaded Data**
* As soon as an Excel file is uploaded:

  * Show the **entire uploaded data in a table**
  * Display **all columns**

---

### 12. Mandatory Columns (Fixed Structure)

The UI **must always show these columns**, even if Excel does not include them:

```
Bank | Date | Particulars | Tags | Debit | Credit | Balance
```

* These columns are **mandatory and fixed**

---

### 13. Handling Missing Tags Column in Excel

* If Excel does **not** contain a `Tags` column:

  * Still show the `Tags` column in UI
  * Keep it **empty initially**
  * Provide **edit option for each row**
* After user adds tags:

  * Update the Excel data internally
  * Use the updated data for **complete analysis**