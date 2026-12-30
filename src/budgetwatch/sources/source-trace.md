# Data source trace: BetterGov.ph links in the 2027 veto letter

> **What this is.** A letter to the President about the 2027 budget uses many numbers. This file shows where the numbers from BetterGov.ph and the People's Budget Coalition (PBC) come from, and how to check them yourself.
>
> **Who made it.** Sean Denzel Robenta, on 29 December 2026, from the links and mentions in the letter. Contact: [LinkedIn](https://linkedin.com/in/sdyr), [GitHub](https://github.com/zelkim), [sean@robenta.co](mailto:sean@robenta.co).
>
> **Please know this first.** BetterGov.ph and the People's Budget Coalition co-wrote the letter. They also produced much of the data behind it. Most of the checks here compare the letter with its own authors' data, so they are not independent proof. The official budget documents are listed in [section 7](#7-raw-document-register).
>
> **What the words mean.** The NEP is the President's budget proposal. "Bicam" is the committee that combined the House and Senate versions. An "insertion" is a project with no amount in the NEP. An insertion or a red flag is something to check, not proof of wrongdoing.
>
> **Revised on 30 December 2026.** Section 10 was added, with the sources for the two examples, the aid section and the regions. An earlier revision, on 29 December, followed a fact-check. Its changes: notes and corrections where the first version was incomplete, wrong or out of date; web addresses that are not public services and some internal details taken out; and the sections put in a new order.

- **Checked:** 29 December 2026, by loading each page and recording what it requested, calling the endpoints, and reading the public source repositories.
- **Scope:** the 10 distinct `bettergov.ph` URLs (19 links), the People's Budget Coalition (PBC) assessment on `ajamontesa.github.io` (9 distinct URLs, 15 links) because it feeds the same tables and reuses BetterGov data, and `budget.naga.gov.ph`. News and government links in the letter are not covered.

## Contents

1. [Short answer](#1-short-answer)
2. [Letter figures reproduced from the data](#2-letter-figures-reproduced-from-the-data)
3. [Gaps and cautions](#3-gaps-and-cautions)
4. [Every link and what it reads](#4-every-link-and-what-it-reads)
5. [Full source tree](#5-full-source-tree)
6. [Trace per link](#6-trace-per-link)
7. [Raw document register](#7-raw-document-register)
8. [API reference](#8-api-reference)
9. [Pull it yourself](#9-pull-it-yourself)
10. [Sources for the two examples and the aid section](#10-sources-for-the-two-examples-and-the-aid-section)

## 1. Short answer

Yes, most of the sources can be pulled, but **not all of them come from the documented API**. There are three routes:

| Route | Base | What it serves |
| --- | --- | --- |
| Public API, no key, CORS open | `https://budget.bettergov.ph/api/v1` | GAA 2020–2026, NEP 2027, House bill 2027, bicam 2027, hearings |
| Static files | `https://budget-assets.bettergov.ph` | Most of what the letter's links actually read: insertions, project lists, review data, maps, source PDFs |
| Data the site loads for its own pages; not a public API | No address given | Volunteer reviews, NEP national summary, hearings list |

Everything on the 2027 budget pages ends at four official document sets:

1. **NEP:** DBM's 2027 National Expenditure Program
2. **House bill:** HB 10858, second and third reading
3. **Senate version:** General Summary, Annex A to A-7, and Annex B
4. **Bicam report:** the reconciled bill, Volumes I-A, I-B, I-C and II, and its General Summary

The review report adds supporting documents from DPWH, the Senate and the House, plus volunteers' own judgments, which have no document beneath them.

## 2. Letter figures reproduced from the data

Recomputed from the files named in each row on 29 December 2026.

<!-- show as stacked cards on phones -->

| Letter says | Recomputed | Source | Result |
| --- | --- | --- | --- |
| 584 bicam-only projects, ₱19.48 billion | 584; ₱19,478,253,000 | `insertions.json` | Matches BetterGov's list. At least 8 of the 584 appeared in an earlier version; see the note below |
| 459 DPWH, 71 NIA, 50 roads, 4 health | 459, 71, 50, 4 | `insertions.json` | Matches BetterGov's list. At least 8 of the 584 appeared in an earlier version; see the note below |
| 6,610 House insertions, ₱180.5 billion | 6,610; ₱180,457,533,000 | `insertions.json` | Match |
| 1,398 Senate insertions, ₱60.2 billion | 1,398; ₱60,176,302,000 | `insertions.json` | Match |
| 3,267 projects cut by the Senate and restored, ₱86.9 billion | 3,267; ₱86,887,988,000 | `insertions.json` | Match |
| 6,000 access roads and multi-purpose buildings, ₱140.6 billion | 6,000; ₱140,609,317,000 | `insertions.json` | Match |
| Luzon outside NCR ₱141.2 billion, NCR ₱22.4 billion, Visayas ₱41.6 billion, Mindanao ₱54.9 billion | ₱141.22, ₱22.37, ₱41.58, ₱54.93 billion | `insertions.json` | Match |
| 7,898 projects flagged, ₱458 billion, 341 of them automatic | 7,898; ₱458,385,812,050; 341 | Saved copy of the live reviews, and `review.json` | Match, at House bill amounts. The bicam removed 176 of these projects. The 7,722 left are worth ₱412.2 billion in the final bill. See [section 6C](#c-dpwh-review-report-link-6) on who flagged them |
| 2,394 needing immediate attention, ₱146 billion | 2,394; ₱146,252,395,000 | Same | Match, at House bill amounts. 2,159 of the 2,394 were flagged by one and the same reviewer account |
| 9,117 with no development council endorsement on file | 9,117 | `review.json`, bicam count | Match |
| 1,425 possible repeats, 188 high cost per meter, 160 misplaced coordinates | 1,425, 188, 160 | `review.json`, bicam count | Match |
| 233 SCICOM projects, ₱14.6 billion | 233; ₱14,556,273,000 | `scicom.json` | Match |
| 3,851 multi-purpose titles repeated, 2015 to 2026, ₱142.7 billion | 3,851; ₱142,739,267,000 | `lines.json` | Match |
| 651 more in the 2027 enrolled bill, ₱11.7 billion | 651; ₱11,695,658,000 | `lines.json` and `bicam.json` | Matches BetterGov's map, but the letter's count is low; see below |

**The 651 leaves some out.** It counts only 2027 lines already on the map from the NEP or House bill. Applying the same title-and-place rule to the lines `bicam.json` adds separately, mostly Senate and bicam additions, finds 60 more, worth ₱1,049,600,000. That would make 711 items and about ₱12.75 billion. This is a recomputation for this file, not a BetterGov figure.

**The 584 is BetterGov's count.** The letter says these projects were in neither chamber's version nor the NEP. A check of the printed volumes found at least 8 of them (₱272.5 million) in an earlier version, at the same place and the same amount. Without those, there are at most 576 projects, worth ₱19.21 billion. The 8 are a minimum: the check could have missed others. These are the eight. Page numbers are PDF pages, the number your PDF reader shows, not the number printed on the page.

<!-- show as stacked cards on phones -->

| Project | Amount, the same in both | In the bicam report | In an earlier version |
| --- | ---: | --- | --- |
| Pangasinan-Zambales Road, K0307+188 to K0310+771 | ₱100 million | [Volume I-C, page 193](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ic.pdf#page=193) | [NEP Volume II-B, page 266](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-vol-iib.pdf#page=266) |
| Barangay Lidong to Barangay Bantugan farm-to-market road | ₱52 million | [Volume I-B, page 826](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=826) | [Senate Annex A-1, page 119](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a1.pdf#page=119) |
| Barangay Amontoc farm-to-market road, San Gabriel, La Union | ₱30 million | [Volume I-B, page 792](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=792) | [Senate Annex A-1, page 19](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a1.pdf#page=19) |
| Barangay Mainit farm-to-market road, Iligan City | ₱30 million | [Volume I-B, page 840](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=840) | [NEP roads list, page 41](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-fmr.pdf#page=41); [House bill Volume I-B, page 718](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ib.pdf#page=718); [Senate Annex A-1, page 153](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a1.pdf#page=153) |
| Ospital ng Maynila | ₱30 million | [Volume I-B, page 1188](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=1188) | [Senate Annex A-3, page 2](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a3.pdf#page=2) |
| Barangay Lungib farm-to-market road, Pilar, Sorsogon | ₱20 million | [Volume I-B, page 828](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=828) | [House bill Volume I-B, page 705](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ib.pdf#page=705) |
| TRIS Lower irrigation canal lining, Lateral B-3 | ₱5.5 million | [Volume I-B, page 1212](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=1212) | [House bill Volume I-B, page 900](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ib.pdf#page=900) |
| Dasay communal irrigation canal works | ₱5 million | [Volume I-B, page 1228](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=1228) | [House bill Volume I-B, page 910](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ib.pdf#page=910) |

A match shows the letter agrees with the dataset. It does not show the dataset agrees with the printed documents. For the 584, a check against the printed documents did find differences: the eight projects in the table above.

## 3. Gaps and cautions

1. **Reviews are live.** The 7,898 count will move as members add reviews. The figures here are from a copy saved on 29 December 2026. Readers cannot rebuild the 7,898 count from public files alone.
2. **Some raw sources cannot be checked publicly:** SCICOM's workbook (R14), PBC's flags workbook, PBC's Line Items of Interest workbook (used for TUPAD and confidential funds), and some of the DPWH files (R13).
3. **Official links are missing for some files.** BetterGov records none for R3, R4 and R5. R5's origin is unidentified.
4. **Matching is a judgment.** Whether a project is "new" depends on pairing titles across documents. BetterGov says some insertions may be renamed or moved projects, and it corrected 51 such lines on 23 December. 45 of the 71 irrigation projects added at the bicam share a system and an exact amount with a House project that was dropped. They may be rewritten versions; this is not proven. Some House and Senate insertions also closely match an NEP line; one check counted 74 (₱2.22 billion), an estimate.
5. **An insertion or red flag is a difference or a lead, not proof of wrongdoing.** BetterGov states this on the pages, and the letter repeats it.
6. **Document links do not name proponents.** None of the four official document sets says who asked for a change.
7. **Table 1, item 3.3 has no working link in the PDF.** Its text matches the DPWH review report, link 6, but the PDF has no URL there.
8. **Units differ.** BetterGov's `/api/v1` and static files use whole pesos. DBM's line-item table and the DPWH proposal listing use thousands.
9. **File versions differ.** `report.json`, `insertions.json` and the project lists are rebuilt separately. Note each file's `built_at` value when citing it.

## 4. Every link and what it reads

"Uses" is the number of times the link appears in the letter.

### BetterGov.ph

<!-- show as stacked cards on phones -->

| # | Link in the letter | Uses | Data the page loads | In `/api/v1`? | Trace |
| --- | --- | ---: | --- | --- | --- |
| 1 | <https://budget.bettergov.ph/bicam/2027/insertions> | 5 | `bicam/2027/insertions.json` | No, static only | [A](#a-insertions-links-1-to-4) |
| 2 | <https://budget.bettergov.ph/bicam/2027/insertions?from=bicam> | 1 | Same file, rows where `from = bicam` | No | [A](#a-insertions-links-1-to-4) |
| 3 | <https://budget.bettergov.ph/bicam/2027/insertions?from=house> | 1 | Same file, `from = house` | No | [A](#a-insertions-links-1-to-4) |
| 4 | <https://budget.bettergov.ph/bicam/2027/insertions?from=senate> | 1 | Same file, `from = senate` | No | [A](#a-insertions-links-1-to-4) |
| 5 | <https://budget.bettergov.ph/bicam/2027/overview> | 1 | `bicam/2027/report.json` | Partly: `/api/v1/bicam/2027` | [B](#b-bicam-overview-link-5) |
| 6 | <https://budget.bettergov.ph/hgab/2027/review/report> | 4 | Live volunteer reviews, and `review.json`, `scicom.json`, `late.json`, `bicam-update.json` under `hgab/2027/documents/` | No | [C](#c-dpwh-review-report-link-6) |
| 7 | <https://budget.bettergov.ph/hgab/2027/review/report/scicom> | 1 | `scicom.json` and `review.json` | No | [D](#d-scicom-flags-link-7) |
| 8 | <https://budget.bettergov.ph/gaa/multi-purpose/map> | 1 | `lines.json`, `summary.json`, `districts.geojson`, `senate.json`, `bicam.json` under `hgab/2027/mpb-years/`, and `hgab/2027/contractors/mpb-links.json` | Partly: GAA 2020–2026 lines only | [E](#e-multi-purpose-buildings-map-link-8) |
| 9 | <https://budget.bettergov.ph> | 3 | NEP totals (documented at `/api/v1/nep/2027`), hearings (`/api/v1/hearings`), and 5 static summaries | Partly | [F](#f-home-page-link-9) |
| 10 | <https://saln.bettergov.ph> | 1 | Server-rendered from a hosted database, no public API found | Separate site | [G](#g-saln-tracker-link-10) |

Static paths are relative to `https://budget-assets.bettergov.ph/`.

### Related, not on BetterGov.ph

<!-- show as stacked cards on phones -->

| # | Link in the letter | Uses | Section it points to | Trace |
| --- | --- | ---: | --- | --- |
| 11 | <https://ajamontesa.github.io/ph-budget-analysis/gaa-2027-assessment.html> | 5 | Whole assessment | [H](#h-pbc-assessment-links-11-to-19) |
| 12 | `…#412_Expense_classes_added_from_zero` | 1 | 4.1.2, stable anchor `#ins-class` | H |
| 13 | `…#413_Lines_raised_above_the_higher_chamber,_outside_the_project_lists` | 1 | 4.1.3, `#ins-above` | H |
| 14 | `…#45_Foreign-assisted_projects:_half_the_NEP%E2%80%99s_amount` | 1 | 4.5, `#fap` | H |
| 15 | `…#46_Unprogrammed_appropriations:_the_NEP%E2%80%99s_total,_the_Senate%E2%80%99s_structure,_less_cover` | 1 | 4.6, `#ua` | H |
| 16 | `…#49_The_flagged_basket:_red_again,_pending_review_of_the_enrolled_annexes` | 3 | 4.9, `#redflags` | H |
| 17 | `…#5_How_the_enrolled_bill_answers_the_People%E2%80%99s_Budget_Proposals` | 1 | 5, `#pbp` | H |
| 18 | `…#redflags` | 1 | 4.9 | H |
| 19 | `…#pbp` | 1 | 5 | H |
| 20 | <https://budget.naga.gov.ph> | 1 | Naga City's own portal | [I](#i-naga-city-portal-link-20) |

## 5. Full source tree

<!-- fold on phones: start -->

Read top to bottom: the page you click, the file it reads, how that file is built, and the raw document at the end. `R1` to `R17` refer to the [register](#7-raw-document-register).

```text
LETTER
│
├─ [1-4] /bicam/2027/insertions
│   └─ bicam/2027/insertions.json  (.csv, a row per insertion)
│       └─ scripts/bicam/build_insertions.py
│           ├─ bicam/2027/programs/{dpwh,fmr,hfep,nia}/projects.parquet + summary.json
│           ├─ bicam/2027/d/<department>.json      every other budget line
│           └─ bicam/2027/report.json              cross-check
│               └─ built from four versions of the same budget
│                   ├─ NEP    ─┬─ DBM line-item table ──────────────── R1
│                   │          └─ printed project lists ────────────── R2 R3 R4 R5
│                   ├─ HOUSE  ─── hgab/2027/... ────────────────────── R6 (3rd reading), R7 (2nd)
│                   ├─ SENATE ─── senate/2027/r3/... ───────────────── R8 (3rd reading)
│                   └─ BICAM  ─── text layer of the report's PDFs ──── R9
│
├─ [5] /bicam/2027/overview
│   └─ bicam/2027/report.json ──── same four versions ──────────────── R1-R9
│
├─ [6] /hgab/2027/review/report
│   ├─ live database of volunteer reviews
│   │   └─ volunteers' own answers ─────────────────────────────────── R17 (no document beneath)
│   ├─ hgab/2027/documents/review.json     16,275 DPWH lines, documents, red flags
│   │   ├─ House bill DPWH list ────────────────────────────────────── R6
│   │   ├─ NEP pairing (csiiiv workbench) ──────────────────────────── R2
│   │   ├─ BetterGov research site flags and document coverage
│   │   │   ├─ DPWH Transparency proposal files ────────────────────── R10
│   │   │   └─ Senate copies of DPWH's files ───────────────────────── R11
│   │   └─ House transparency portal files ─────────────────────────── R12
│   ├─ hgab/2027/documents/late.json       DPWH amendment workbooks ── R13
│   ├─ hgab/2027/documents/bicam-update.json ───────────────────────── R9 + R12
│   └─ hgab/2027/documents/scicom.json ─────────────────────────────── R14
│
├─ [7] /hgab/2027/review/report/scicom
│   └─ scicom.json ─── SCICOM workbook ─────────────────────────────── R14
│                  └── tied to House bill lines ────────────────────── R6
│
├─ [8] /gaa/multi-purpose/map
│   ├─ mpb-years/lines.json + summary.json  80,286 lines
│   │   ├─ FY2015-2018 ─ gaa-history release ───────────────────────── R15
│   │   ├─ FY2019 ────── technical GAA PDF for DPWH ────────────────── R15
│   │   ├─ FY2020-2026 ─ GAA extract, bettergovph/gaa ──────────────── R15
│   │   ├─ FY2027 ────── NEP and House bill ────────────────────────── R2 R6
│   │   └─ locations ─── PSGC names, 2023 PSA boundary shapefiles
│   ├─ mpb-years/senate.json ── first Senate build (committee report)─ R8a
│   ├─ mpb-years/bicam.json ─── bicam DPWH list ────────────────────── R9
│   └─ contractors/mpb-links.json
│       └─ BetterGov's copy of DPWH's contract list ────────────────── R16
│
├─ [9] budget.bettergov.ph (home)
│   ├─ NEP totals, /api/v1/nep/2027 ────────────────────────────────── R1
│   ├─ /api/v1/hearings ─── transcripts of House hearing videos (YouTube)
│   ├─ hgab/2027/explorer/summary.json ─────────────────────────────── R6 R1
│   ├─ senate/2027/versions.json, r3/overview.json ─────────────────── R8
│   ├─ bicam/2027/report.json ──────────────────────────────────────── R1-R9
│   └─ senate/2027/compare/redflags.json ─ PBC's basket of 23 lines ── R6 R8 + PBC
│
├─ [10] saln.bettergov.ph
│   └─ hosted database
│       └─ Senate SALN summaries, PCIJ MoneyPolitics transcriptions, news reports
│           └─ original sworn SALNs, held by the Ombudsman, Senate, Malacañang and others
│
├─ [11-19] PBC assessment (GitHub Pages)
│   ├─ Compiled_-_PAPs.xlsx, Compiled_-_DPWH.xlsx ── encoded by PBC ── R1 R6 R8 R9
│   ├─ bettergov-bicam-insertions.xlsx ───────────── link [1]'s data
│   ├─ pbc-bettergov-flags-20261212.xlsx ─────────── review of the Senate annexes
│   └─ PH-Econ-Data ──────────────────────────────── PSA, Treasury, World Bank
│
└─ [20] budget.naga.gov.ph
    └─ /api/v1/open-data (built, but no year opened yet)
        └─ Annual Budget 2026, Ordinance 2025-131, and offices' 2027 AIP entries
```

<!-- fold on phones: end -->

## 6. Trace per link

### A. Insertions (links 1 to 4)

**What it counts:** projects and lines with no NEP amount that a later version funds, assigned to the first version that has them.

| Level | What | Where |
| --- | --- | --- |
| Page | Filters by `from`, list, region | `/bicam/2027/insertions` |
| Data | 10,040 rows: list, first version, status, title, region, office, program line, department, House, Senate and bicam amounts, PDF and page | [insertions.json](https://budget-assets.bettergov.ph/bicam/2027/insertions.json), [insertions.csv](https://budget-assets.bettergov.ph/bicam/2027/insertions.csv) |
| Build | `scripts/bicam/build_insertions.py`; stops if totals disagree with the project lists or the report summary | [bettergovph/ai-budget](https://github.com/bettergovph/ai-budget) |
| Inputs | Project lists with all four amounts side by side | [dpwh](https://budget-assets.bettergov.ph/bicam/2027/programs/dpwh/projects.parquet), [fmr](https://budget-assets.bettergov.ph/bicam/2027/programs/fmr/projects.parquet), [hfep](https://budget-assets.bettergov.ph/bicam/2027/programs/hfep/projects.parquet), [nia](https://budget-assets.bettergov.ph/bicam/2027/programs/nia/projects.parquet) |
| Raw | NEP, House, Senate and bicam documents | R1 to R9 |

**How each version is read**

- **Bicam:** text layer of the PDFs, no OCR or AI. Each department adds up to the printed General Summary to the peso.
- **Senate:** text layer of the annex PDFs, checked against printed totals.
- **House:** text layer of the bill's PDFs, matched by the independent [csiiiv/DPWH-NEP-HB-2027-ANALYSIS](https://github.com/csiiiv/DPWH-NEP-HB-2027-ANALYSIS) workbench.
- **NEP, DPWH list:** a scan read by OCR, with a second check per amount. This is the least certain step.

**Closest documented API call:** `GET /api/v1/bicam/2027/departments/{id}?bicam_move=added` returns projects found only in the bicam report. There is no single API endpoint for the insertions list.

**Page total versus letter total:** the page's headline is 9,522 items (₱331.94 billion) because it includes 930 other budget lines. The letter uses only the four project lists: 8,592 projects, ₱260.11 billion.

### B. Bicam overview (link 5)

| Level | What | Where |
| --- | --- | --- |
| Data | Totals per version, 43 departments, foreign-assisted projects, largest changes | [report.json](https://budget-assets.bettergov.ph/bicam/2027/report.json) |
| API | Totals and departments | [/api/v1/bicam/2027](https://budget.bettergov.ph/api/v1/bicam/2027) |
| Checks | About 1,000 published checks against the PDFs | [checks.csv](https://budget-assets.bettergov.ph/bicam/2027/checks.csv) |
| Raw | Bicam report, against the other three versions | R9, and R1 to R8 |

The letter calls this page a "live bicam tracker". The amounts have been static since 23 December 2026, when they were set to the bicam report.

### C. DPWH review report (link 6)

Two different things are combined here. Keep them apart when citing.

**1. Volunteers' judgments**

- Live and changing. When checked, it held 7,815 volunteer reviews, plus 349 automatic flags. None of the reviews was marked complete. Of the 7,898 flagged projects, 7,007 were flagged by one and the same reviewer account, and 341 only by an automatic check.
- The only source is the reviewer's own answers. There is no raw document beneath the verdict itself.

**2. Documents and automatic red flags: [review.json](https://budget-assets.bettergov.ph/hgab/2027/documents/review.json)**

| Layer | Source | Rawest point |
| --- | --- | --- |
| 16,275 DPWH project lines | House bill, third reading | R6 |
| 39 detector flags, such as repeats, cost per meter, coordinates | BetterGov research site flags | Computed by BetterGov's research site from R2, R6, R10 and R15; the detector code was not traced |
| 5 missing-document flags, 2 NEP comparison flags | Computed in `ai-budget` | R2, R6, R10 to R13 |
| NEP documents | DPWH Transparency proposal files | R10 |
| House bill documents | Senate copies, House portal, DPWH amendments | R11, R12, R13 |

**Bulk download:** [full dataset, ZIP](https://budget-assets.bettergov.ph/hgab/2027/documents/downloads/house-bill-2027-dpwh-dataset.zip) and its [manifest](https://budget-assets.bettergov.ph/hgab/2027/documents/downloads/manifest.json).

### D. SCICOM flags (link 7)

| Level | What | Where |
| --- | --- | --- |
| Data | 267 entries, 243 tied to 233 House bill lines, 24 untied | [scicom.json](https://budget-assets.bettergov.ph/hgab/2027/documents/scicom.json) |
| Build | BetterGov matched entries by proposal code, title, amount, or by hand | `src/lib/hgab-scicom.ts` in `ai-budget` |
| Raw | SCICOM's workbook | R14, **not published** |

SCICOM's reasons, such as "zero population served", cannot be recomputed from public files. The JSON gives the reason but not the calculation.

### E. Multi-purpose buildings map (link 8)

| Years | Source file | Raw document |
| --- | --- | --- |
| 2015 to 2018 | [bettergovph/gaa-2000-2026](https://huggingface.co/datasets/bettergovph/gaa-2000-2026) | DBM technical GAA files: CSV for 2015, spreadsheets for 2016 to 2018 |
| 2019 | Text of one PDF | [DBM TechGAA2019, DPWH A.pdf](https://www.dbm.gov.ph/wp-content/uploads/GAA/GAA2019/TechGAA2019/DPWH/A.pdf) |
| 2020 to 2026 | [bettergovph/gaa](https://huggingface.co/datasets/bettergovph/gaa) extract, department 18 | DBM GAA data; the dataset card names no specific file |
| 2027 NEP and House | House bill comparison rows | R2, R6 |
| 2027 Senate | [senate.json](https://budget-assets.bettergov.ph/hgab/2027/mpb-years/senate.json), built 23 November, before the third reading | R8a |
| 2027 bicam | [bicam.json](https://budget-assets.bettergov.ph/hgab/2027/mpb-years/bicam.json) | R9 |
| Contractors, 2016 to 2026 | [mpb-links.json](https://budget-assets.bettergov.ph/hgab/2027/contractors/mpb-links.json), BetterGov's own match by title, office and amount | R16 |

**Files:** [lines.csv](https://budget-assets.bettergov.ph/hgab/2027/mpb-years/lines.csv), [lines.json](https://budget-assets.bettergov.ph/hgab/2027/mpb-years/lines.json), and [summary.json](https://budget-assets.bettergov.ph/hgab/2027/mpb-years/summary.json), which records the SHA-256 of the main input files.

"Same title and place" is a rule in `titleKey()` in `src/lib/hgab-mpb-years.ts`. It ignores case, punctuation, phase numbers and spelling variants. The repeat count is computed in the browser, so it is not stored in any file.

### F. Home page (link 9)

| Data | Holds | Raw |
| --- | --- | --- |
| NEP totals ([/api/v1/nep/2027](https://budget.bettergov.ph/api/v1/nep/2027)) | NEP totals, 532,313 line items | R1 |
| Hearings ([/api/v1/hearings](https://budget.bettergov.ph/api/v1/hearings)) | 40 House hearings, machine transcripts | House Appropriations Committee videos on YouTube |
| [hgab/2027/explorer/summary.json](https://budget-assets.bettergov.ph/hgab/2027/explorer/summary.json) | Whole House bill, line by line | R6, R1 |
| [senate/2027/versions.json](https://budget-assets.bettergov.ph/senate/2027/versions.json) and [r3/overview.json](https://budget-assets.bettergov.ph/senate/2027/r3/overview.json) | Senate versions | R8 |
| [bicam/2027/report.json](https://budget-assets.bettergov.ph/bicam/2027/report.json) | Bicam totals | R9 |
| [senate/2027/compare/redflags.json](https://budget-assets.bettergov.ph/senate/2027/compare/redflags.json) | PBC's flagged basket through each Senate version | R6, R8, PBC's own list |

### G. SALN tracker (link 10)

| Level | What | Where |
| --- | --- | --- |
| Page | 61 profiles, 251 entries, each with its own source links | `saln.bettergov.ph/official/<name>` |
| Data | Hosted database. [archive.json](https://saln.bettergov.ph/data/archive.json) is a separate reviewed snapshot; a copy of the default records is in the repository | [bettergovph/saln-tracker-ph](https://github.com/bettergovph/saln-tracker-ph), `data/preview/officials.json` |
| Secondary | Senate summaries, PCIJ MoneyPolitics transcriptions, news reports | Linked on each entry |
| Raw | The sworn SALN form | Offices that hold them, mostly by request |

Many entries stop at a news report or a transcription, not the SALN itself. Check each entry's source before citing it.

### H. PBC assessment (links 11 to 19)

| Input | Used for | Public? |
| --- | --- | --- |
| `Compiled_-_PAPs.xlsx` | Line items across versions | [In the repository](https://github.com/ajamontesa/ph-budget-analysis/tree/main/data), but the committed copy's 2027 columns are NEP only |
| `Compiled_-_DPWH.xlsx` | DPWH by operating unit | In the repository; same limit |
| `bettergov-bicam-insertions.xlsx` | Section 4.1.1, projects added at the bicam | Not in the repository; appears to be BetterGov's insertions data ([A](#a-insertions-links-1-to-4)) |
| Line Items of Interest workbook | TUPAD, confidential and intelligence funds | Not in the repository |
| `pbc-bettergov-flags-20261212.xlsx` | Red, orange and yellow ratings | Not in the repository |
| [PH-Econ-Data](https://github.com/ajamontesa/PH-Econ-Data) | Economic series | Public; original sources are PSA, Bureau of the Treasury and World Bank |

- **Raw documents:** R1, R6, R8 and R9, encoded by PBC and reconciled to the enrolled bill's General Summary.
- **Unprogrammed appropriations:** transcribed from Volume I-B, pages 726 to 730.
- **Report source:** `GAA_2027_Assessment.Rmd` is named in the README but is not in the repository. Much of its code is visible inside the published HTML.
- **Overlap with BetterGov:** section 4.1.1 depends on BetterGov's data, so it is not an independent confirmation of those figures.

### I. Naga City portal (link 20)

- **API:** `https://budget.naga.gov.ph/api/v1/open-data`, no key needed ([documentation](https://budget.naga.gov.ph/developers/open-data)).
- **Status when checked:** `/cycles` lists 2026 and 2027, both with `open: false`. `/cycles/2026` returned 404, so no budget data can be pulled yet. Reference lists such as `/reference/offices` work.
- **Raw:** the 2026 Annual Budget enacted by Ordinance 2025-131, and offices' entries for the 2027 Annual Investment Program. Budgets for 2011 to 2025 are [PDFs on the city website](https://www2.naga.gov.ph/annual-budgets-2/).

## 7. Raw document register

"Mirror" is BetterGov's copy, which is the one its page links open.

<!-- show as stacked cards on phones -->

| ID | Document | Official source | BetterGov mirror or derived file | Status |
| --- | --- | --- | --- | --- |
| R1 | NEP 2027 line-item table | DBM: [NEP-FY2027.xlsx](https://www.dbm.gov.ph/wp-content/uploads/NEP2027/NEP-FY2027.xlsx), on the [NEP 2027 page](https://www.dbm.gov.ph/index.php/2027/national-expenditure-program-fy-2027) | `NEP-FY2027.csv`, 756,629 rows, [bettergovph/nep-2027](https://huggingface.co/datasets/bettergovph/nep-2027) | BetterGov says only "one CSV from DBM". The match to the XLSX is inferred from the file name |
| R2 | NEP Volume II-B, DPWH projects | DBM: [DPWH.pdf](https://www.dbm.gov.ph/wp-content/uploads/NEP2027/DPWH/DPWH.pdf) | [nep2027-vol-iib.pdf](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-vol-iib.pdf) | Scan with OCR. Page numbers differ from DBM's file |
| R3 | NEP farm-to-market roads list | DBM: [Volume I](https://www.dbm.gov.ph/wp-content/uploads/NEP2027/NEP-2027-VOLUME-1.pdf), printed pages 1511–1557 | [nep2027-fmr.pdf](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-fmr.pdf) | BetterGov records no official URL; volume taken from its notes |
| R4 | NEP health facilities list | DBM: [Volume II-A](https://www.dbm.gov.ph/wp-content/uploads/NEP2027/NEP-2027-VOLUME-2A.pdf), PDF pages 727–739 | [nep2027-hfep.pdf](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-hfep.pdf) | Same |
| R5 | NEP irrigation list, NIA | Not identified | [nep2027-nia.pdf](https://budget-assets.bettergov.ph/hgab/2027/pdf/nep2027-nia.pdf) | 30-page scan with no recorded origin |
| R6 | HB 10858, third reading | [Senate Budget Transparency Portal](https://budget-transparency-portal.senate.gov.ph/public/Documents?gaa_year=2027), folder dated 13 October 2026 | [Vol. I-A](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ia.pdf), [I-B](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ib.pdf), [I-C](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ic.pdf) | BetterGov reports I-B and I-C are identical to the portal's |
| R7 | HB 10858, second reading | [congress.gov.ph/cso](https://www.congress.gov.ph/cso) | [Vol. I-B](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-2r-vol-ib.pdf), [I-C](https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-2r-vol-ic.pdf) | Official page not opened in this check |
| R8 | Senate version, third reading, 10 December 2026 | Same Senate portal, 12 files | [General Summary](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-general-summary.pdf), [Annex A](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a.pdf), [A-1 roads](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a1.pdf), [A-3 health](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a3.pdf), [A-4 NIA](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a4.pdf), [A-5 DPWH](https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a5.pdf); [all files](https://budget.bettergov.ph/senate/2027/sources) | Sizes of the six linked files match the portal's listing |
| R8a | Senate Committee Report No. 131, November 2026 | Same Senate portal | [All files](https://budget.bettergov.ph/senate/2027/sources) | Listed on the portal; not compared |
| R9 | Bicam report, 23 December 2026 | Same Senate portal, folder "Conference Committee Report on the Disagreeing Votes" | [General Summary](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-general-summary.pdf), [Vol. I-A](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ia.pdf), [I-B](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf), [I-C](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ic.pdf), [II](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ii.pdf) | BetterGov's copy did not come directly from the Senate portal. All five file sizes match the portal's listing; contents were not compared |
| R10 | DPWH's NEP proposals and supporting files | [transparency.dpwh.gov.ph](https://transparency.dpwh.gov.ph) | BetterGov's working copy, no public address given | Its amounts are in thousands of pesos |
| R11 | DPWH files given to the Senate for House bill projects | No public official URL found | [File index](https://budget-assets.bettergov.ph/hgab/2027/dpwh/supporting-documents-file-links.jsonl), 34,424 files | Signatures redacted by BetterGov before release |
| R12 | House transparency portal documents | [transparency.congress.gov.ph](https://transparency.congress.gov.ph/) | Linked, not copied | Not opened in this check |
| R13 | DPWH amendment workbooks OO1, OO2, OO2A and lump-sum request | No public official source found; given to BetterGov | [late.json](https://budget-assets.bettergov.ph/hgab/2027/documents/late.json), pinned in [csiiiv/budget_provenance_explorer_2027](https://github.com/csiiiv/budget_provenance_explorer_2027) | 530 of 704 files published; the rest are not public yet |
| R14 | SCICOM workbook | Sent to BetterGov, 28 December 2026 | [scicom.json](https://budget-assets.bettergov.ph/hgab/2027/documents/scicom.json) | Original not published |
| R15 | Enacted budgets (GAA) | [DBM GAA archive](https://www.dbm.gov.ph/index.php/budget-documents-archives#gaa) | [gaa](https://huggingface.co/datasets/bettergovph/gaa) and [gaa-2000-2026](https://huggingface.co/datasets/bettergovph/gaa-2000-2026) | The second lists every DBM file and its SHA-256 for 2000 to 2019 |
| R16 | DPWH contract list | [transparency.dpwh.gov.ph](https://transparency.dpwh.gov.ph) | BetterGov's working copy | BetterGov's copy is dated 3 November 2026 |
| R17 | Volunteer reviews | None; original to BetterGov | Shown on the review report page (link 6) | Live, changes daily |

### Fingerprints

<!-- fold on phones: start -->

SHA-256 values as published by BetterGov, for comparing against your own download of the official file.

| File | SHA-256 |
| --- | --- |
| Bicam General Summary | `f4c4169da999e835768a0cf0d8cc6e05e27e51e02f802478e6c606b4d0fff661` |
| Bicam Volume I-A | `9095622667ccebfe0ccea2b801c19087ed6e9a51cdc64b4066522f09210a0f2f` |
| Bicam Volume I-B | `2a64cf6b2fc4385e0b4471c3b4d3737d4c490fb759b5dee45119d3517dbb8b2e` |
| Bicam Volume I-C | `15789a4b85d7ecd76a740bc1acd94fb72cad5541b37617a836ab2848ff85853f` |
| Bicam Volume II | `29f8d4f6f9ec6561834900dc0c9044b6ca98da88784c3f0e31d2f033058dc41d` |
| HB 10858 third reading, Volume I-B | `4cc0f17e472d1af380ea6d3972561f6bb241137826fd85ed7e7e70bcd92986b9` |
| HB 10858 third reading, Volume I-C | `48cb7a11e391bd4da89d4f47cf39a2eba8fe9bfe636dba101c8284b224ac1b1b` |
| HB 10858 second reading, Volume I-B | `a82800c4cc2684566a37f7780d8f9131d2e7b2c97444d335d94df012dec065b6` |
| HB 10858 second reading, Volume I-C | `0b790d6018db59abab648486c5068108a42ff20a33facc8e21ace0bbedf2d15f` |
| NEP Volume II-B, OCR copy | `bfc8282de8e3603f347f82aa2be34c25a38147e30aa34c12b11413766b7e7523` |
| NEP farm-to-market roads | `07355c115f45a84771b8a8ac22711992ea695ea28f0c9c1b2c71879d4a6dc4ba` |
| NEP health facilities | `da27367228af63a68a3e26ef617cf538a9f31705403a559da756ce59046c267d` |
| NEP irrigation | `eadad324df8539fcc398650da81170b821f83ddb99342c4347f472169b09b632` |

<!-- fold on phones: end -->

## 8. API reference

<!-- fold on phones: start -->

Documentation: <https://budget.bettergov.ph/docs>. Specification: <https://budget.bettergov.ph/api/v1/openapi.json>. MCP server: `https://budget.bettergov.ph/mcp`. License: CC BY 4.0. All `/api/v1` routes are `GET`.

| Group | Endpoints, under `/api/v1` | Raw |
| --- | --- | --- |
| Bicam 2027 | `/bicam/2027`, `/bicam/2027/departments/{id}`, `/bicam/2027/changes` | R1 to R9 |
| House bill 2027 | `/hgab/2027`, `/hgab/2027/datasets`, `/hgab/2027/datasets/{key}`, `…/{key}/projects`, `…/{key}/projects/{id}`, `…/{key}/regions` | R2 to R7 |
| House bill, reference | `/hgab/2027/documents`, `/hgab/2027/reconciliation`, `/hgab/2027/districts`, `/hgab/2027/districts/{id}` | R2 to R7 |
| NEP 2027 | `/nep/2027`, `/nep/2027/departments`, `/nep/2027/departments/{id}`, `…/{id}/rollups/{dimension}`, `/nep/2027/rollups/{dimension}` | R1 |
| GAA 2020–2026 | `/gaa`, `/gaa/departments`, `/gaa/departments/{id}`, `…/{id}/expense-classes`, `…/{id}/programs`, `…/{id}/objects`, `/gaa/search`, `/gaa/years/{year}`, `/gaa/years/{year}/departments/{id}/children` | R15 |
| Budget cycle | `/budget-cycle`, `/budget-cycle/departments/{id}` | PBC workbook of DBM data |
| Hearings | `/hearings`, `/hearings/search`, `/hearings/{video_id}`, `…/topics`, `…/topics/{index}`, `…/timeline`, `…/transcript` | House hearing videos |

`{key}` is `dpwh`, `fmr`, `hfep` or `nia`.

**Not in `/api/v1`:** insertions, the Senate version, reviews, red flags, SCICOM flags, and the multi-purpose map. Use the static files, except for the live reviews, which have no public file.

<!-- fold on phones: end -->

## 9. Pull it yourself

<!-- fold on phones: start -->

```bash
A=https://budget-assets.bettergov.ph
V=https://budget.bettergov.ph/api/v1

# Links 1-4: every insertion, one row each
curl -fLO "$A/bicam/2027/insertions.csv"

# Link 5: bicam totals
curl -fL "$V/bicam/2027" -o bicam-2027.json

# DPWH projects found only in the bicam report (paged with next_cursor)
curl -fL "$V/bicam/2027/departments/department-of-public-works-and-highways?bicam_move=added&limit=500" -o dpwh-bicam-only.json

# Link 6: documents and red flags
curl -fLO "$A/hgab/2027/documents/review.json"

# Link 7: SCICOM flags
curl -fLO "$A/hgab/2027/documents/scicom.json"

# Link 8: multi-purpose building lines, 2015-2027
curl -fL "$A/hgab/2027/mpb-years/lines.csv" -o mpb-lines.csv

# Raw: the bicam report's DPWH volume, with its fingerprint
curl -fLO "$A/bicam/2027/pdf/gaa2027-vol-ic.pdf"
echo "15789a4b85d7ecd76a740bc1acd94fb72cad5541b37617a836ab2848ff85853f  gaa2027-vol-ic.pdf" | sha256sum -c

# Code behind the pages
git clone https://github.com/bettergovph/ai-budget
```

To trace one project by hand: find its row in `insertions.csv`, open the listed PDF at the listed page, then compare that page with the same volume on the [Senate portal](https://budget-transparency-portal.senate.gov.ph/public/Documents?gaa_year=2027).

<!-- fold on phones: end -->

## 10. Sources for the two examples and the aid section

These are the sources for the steps and rules on the page. Laws and memoranda say what should happen. They do not prove what happened in each case. "The letter" is the [letter to the President](https://civictech.ph/budgetwatch/veto-letter-2027-budget.pdf); page numbers are its PDF pages.

### Example 1: a hospital bill

<!-- show as stacked cards on phones -->

| What the page says | Source | Limit |
| --- | --- | --- |
| Every Filipino is covered by PhilHealth, and no one has to refer you | [Universal Health Care Act, Republic Act 11223](https://lawphil.net/statutes/repacts/ra2019/ra_11223_2019.html), sections 5 and 9 | The law gives coverage. It does not say PhilHealth pays every cost. |
| PhilHealth pays set benefits, with no co-payment in a basic or ward bed | The same law, section 9 | This is what the law says, not proof of what each patient is charged. |
| You can apply yourself | [Malasakit Centers Act, Republic Act 11463](https://lawphil.net/statutes/repacts/ra2019/ra_11463_2019.html), section 9 | The law lets patients ask directly. It does not promise approval. |
| A social worker assesses your need, and the agency decides | The same law, sections 8 and 9 | It covers Malasakit Centers, which are required in health department hospitals and the Philippine General Hospital. |
| The agency decides if it pays, and how much | Social welfare department (DSWD) pages of [3 January 2024](https://www.dswd.gov.ph/dswds-issuance-of-guarantee-letter-under-aics-is-back/) and [6 January 2026](https://www.dswd.gov.ph/dswd-resumes-issuance-of-guarantee-letters-for-pinoys-in-crisis-situation/) | These describe medical and burial help under one program, AICS. |
| House and Senate offices help people apply and follow up | 2027 bill, [Volume I-A, PDF page 1079](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ia.pdf#page=1079) (printed page 1069), Medical Assistance Program provision | The bill says these offices help. It does not say they decide. |
| Or someone, such as a politician’s office, refers you | The letter, page 11 | This is what the letter says happens. No official rule we read gives politicians this role. |

### Example 2: a road project

<!-- show as stacked cards on phones -->

| What the page says | Source | Limit |
| --- | --- | --- |
| An agency proposes the project. Budget rules ask for papers, such as studies and designs | Budget department (DBM) [Memorandum 157](https://www.dbm.gov.ph/wp-content/uploads/Issuances/2026/National-Budget-Memorandum/NATIONAL-BUDGET-MEMORANDUM-NO-157-dated-March-16-2026.pdf), PDF page 6 | This is a requirement for new proposals, not proof that every project met it. |
| A regional review, where one applies | [Memorandum 156](https://www.dbm.gov.ph/wp-content/uploads/Issuances/2026/National-Budget-Memorandum/NATIONAL-BUDGET-MEMORANDUM-NO-156.pdf), PDF page 5, and Memorandum 157, PDF page 8 | Some proposals do not need this review. |
| The House, the Senate or the bicam puts a project in | [1987 Constitution](https://lawphil.net/consti/cons1987.html), Article VI, sections 24 and 25; the letter, pages 6 and 7 | Congress may change the proposal, but may not raise its total. That the bicam may not add projects of its own is the letter’s argument. |
| The letter says added projects skip the planning and costing that agencies do | The letter, page 22 (Table 2) | This is the letter’s claim. We did not check it project by project. |

### Aid in the budget

<!-- show as stacked cards on phones -->

| What the page says | Source | Limit |
| --- | --- | --- |
| Who gets 4Ps is set by law | [4Ps Act, Republic Act 11310](https://lawphil.net/statutes/repacts/ra2019/ra_11310_2019.html), sections 5 and 6 | The law sets who qualifies. The budget still limits how many are reached. |
| Elected officials may not influence or take part in the actual distribution of aid | 2027 bill, [Volume I-B, PDF page 756](https://budget-assets.bettergov.ph/bicam/2027/pdf/gaa2027-vol-ib.pdf#page=756) (printed page 744), general provision 20 | The text does not mention referrals or guarantee letters. |
| The Senate finance chair said politicians may only refer patients, not sign guarantee letters | [Daily Tribune, 22 December 2026](https://tribune.net.ph/2026/12/22/2027-budget-seeks-to-bar-lawmakers-from-issuing-medical-guarantee-letters). The title is from the letter, page 3 | This is a news report of what was said, not official text. |
| No ban on guarantee letters found in the 2027 bill | Our text search of all four volumes: I-A, I-B, I-C and II | This shows the words are not there. How a court or agency would read general provision 20 is a legal question. |

### Regions

<!-- show as stacked cards on phones -->

| What the page says | Source | Limit |
| --- | --- | --- |
| People in each region, 2024 | Philippine Statistics Authority, 2024 census, [table 0191A6DTHP8](https://openstat.psa.gov.ph/PXWeb/pxweb/en/DB/DB__1A__PO_2024/0191A6DTHP8.px) | Read through BetterGov.ph’s copy, not on the agency’s own site. |
| People in poverty, 2023 | Philippine Statistics Authority, [table 0031F3DF020](https://openstat.psa.gov.ph/PXWeb/pxweb/en/DB/DB__1F__FY/0031F3DF020.px) | These are survey estimates and count people, not families. The rate for Zamboanga Peninsula is our own estimate, with Sulu included. |
| No whole budget is shown per region | Budget department tables [B.6.c](https://www.dbm.gov.ph/wp-content/uploads/BESF/BESF2027/B6c.pdf) and [B.4.c](https://www.dbm.gov.ph/wp-content/uploads/BESF/BESF2027/B4c.pdf) | These cover only the President’s proposal, and 36.1% of it has no region. We found no such table for the bill Congress passed. |
