---
title: 'PH Data Commons'
summary: 'A query layer that makes existing Philippine public data usable: ask in plain language, get SQL, a table and the source documents behind each number. Internal pilot at Ateneo.'
status: 'alpha'
sectors: ['Transparency & Procurement']
website: 'https://youtu.be/BcX0QEt7p3I'
repoUrl: 'https://github.com/jilagan/phdatacommons-scripts'
license: 'MIT'
owner: 'jilagan'
maintainers: ['Joben Ilagan', 'Ateneo BUILD']
tags: ['open-data', 'budget', 'data-quality', 'query-engine', 'lgu-data']
dateAdded: '2026-12-19'
---

PH Data Commons does not produce new data. It loads data that is already public (BetterGov.PH budget and COA audit files, DBM GAA tables, PSA census, labor force and permits data, BSP series, BLGF LGU finances) into one database with sources, known problems and checks recorded for each table.

Users ask questions in plain language or SQL and get an answer with the query and source links. It is built for budget reporters, data desks, researchers and volunteer groups who need to compare figures across agencies and years.

Every table runs through checks against the publisher's own totals. Problems found in upstream data are reported back to the publisher with evidence (for example, issues filed on bettergovph/audits and bettergovph/open-budget-data).

Status: internal pilot at Ateneo de Manila University. Queries currently need an Ateneo sign-in through Render Studio (https://github.com/Ateneo-BUILD/render-studio, AGPL-3.0). Build scripts are public (MIT). A community edition is planned. Demo: https://youtu.be/BcX0QEt7p3I.

Disclosure: submitted by its maintainer, Joben Ilagan, Technical Resource Lab c/o Ateneo BUILD (joben.ilagan@gmail.com).
