![SchemaCanvas — Oncilla Digital Archive, illustrative cover](docs/brand/cover.jpg)

**[Open the app online →](https://oncillaa.github.io/apps/schemacanvas/)** · [Downloads](https://github.com/Oncillaa/schemacanvas/releases) · [All 15 portable tools](https://github.com/Oncillaa/oncilla-offline-studio/releases/tag/v1.1.0)

# SchemaCanvas

**[Русская инструкция →](README.ru.md)**

Design a small SQLite database before you write a migration. Move the tables around, connect a foreign key, and see exactly what `CREATE TABLE` statements the diagram produces. Everything is editable locally; the app never connects to a database.

![Actual desktop workbench: Field Atlas with four synthetic tables and three relationships](docs/desktop.png)

## Open it

**From source:** download the repository, open a terminal in its folder and run:

```sh
npm start
```

Open **http://127.0.0.1:4173/**. Requires Node.js 20 or newer. No `npm install`, account, API key or database server. Ctrl+C stops the local server. The server binds to loopback, not your LAN.

**To share a copy that needs no tooling:** run `npm run portable`. Send the generated `dist/SchemaCanvas.html` to someone and have them open it in a current desktop browser. This single file includes the entire application; the recipient does not need Node. On phones, a hosted HTTPS page is usually more convenient than a file-preview app. Export JSON to move designs between devices.

## Try it in a minute

1. **Field Atlas** is a fictional field-survey schema. Select **visits** in the index. The inspector lists its incoming and outgoing links; each one jumps to the other table.
2. Select **＋ New table**, name it `samples`, then use **＋** beside **Columns** to add `visit_id`. Pick `INTEGER` and set **References → visits.id**.
3. Switch to **SQL preview**. The download includes a quoted `FOREIGN KEY ("visit_id") REFERENCES "visits" ("id")` constraint. It is plain text, never executed here.
4. **Save locally** stores the current draft in this browser. **Export JSON** makes a portable editable backup. **Import JSON** validates the whole document *before* asking to replace the diagram.
5. The pencil next to the workspace title opens **Workspace options**: rename, start empty, restore the example or enable offline mode.

## Workbench controls

| Task | Control |
|---|---|
| Move or align a table | Drag its header. With that header focused, arrows move 1 px, Shift+arrows move 10 px. The inspector also accepts exact X/Y. |
| Edit a field | Select its row in the diagram or inspector. Change its name, type, PK, nullability or reference. |
| Inspect a relation | Select either table. The other end is named in **Linked tables**; related curves are highlighted in the map. |
| Recover an edit | Undo/redo buttons; Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z. Up to 60 changes in the current session. |
| Work on a phone | Swipe the diagram to pan, tap a table in the horizontal index, use **Inspect ↓** and **Map ↑** to jump. **Fit** displays the whole graph. |
| Use it offline | In Workspace options, choose **Make available offline** while online. After confirmation the same URL can reload offline; save the schema separately. Requires HTTPS or localhost and service-worker support. |

<details><summary>Mobile view · Russian interface</summary>

<img src="docs/mobile.png" alt="Russian-language mobile workbench, including table index and properties" width="340">

</details>

## Supported SQLite subset

Up to 24 tables, 1–32 columns per table; `INTEGER`, `REAL`, `TEXT`, `BLOB` and `NUMERIC`. A table can have one single-column primary key, which this designer marks `NOT NULL`. A foreign key must point to a compatible, same-type primary key. Self and cyclic references are allowed. Names are case-insensitively unique in scope, double-quoted in SQL and restricted to 1–63 ASCII letters, digits and underscores (no leading digit). The reserved `sqlite_` table prefix is rejected. Workspace titles may use other languages.

Renaming a table or key preserves links because they use stable IDs. Deleting a referenced table/column asks for confirmation and removes the now-dangling links. Undo restores them. JSON imports are limited to 512 KiB, use strict versioned fields and reject invalid graphs as a whole.

**Not a migration tool:** no SQL execution, reverse engineering, SQL/SQLite-file import, row data, `ALTER`, defaults, composite keys, secondary indexes, diagrams of live databases or collaborative sync. The SQL is for a **new database**; review it in your own process. SQLite foreign-key enforcement is per connection, so the script includes the pragma explicitly.

## Privacy and portability

Edits stay in memory until you save or export. **Save locally** writes one design to the current browser profile/origin; a later save replaces it. JSON backup is the durable option: private/incognito mode, storage limits and clearing site data can remove browser data. The optional offline worker caches only a fixed list of this app's static files under its own path, never imported designs. No external fonts, CDNs, analytics or schema uploads. Normal navigation to a hosted site still makes ordinary HTTP requests to that host.

## Development

```sh
npm run check
npm test
npm run portable
```

The dependency-free Node suite covers schema limits, name/type validation, relation integrity, deletion semantics, DDL generation, JSON interchange, static serving at a nested path and the standalone build. To run the separate browser journeys, install Python 3 and Playwright in a virtual environment:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py --screenshots
```

The script hosts the **real entry point** under `/apps/schemacanvas/`, checks desktop and touch-emulated mobile, downloads, saves/reloads, offline reload and the standalone HTML. It refreshes the actual README screenshots with `--screenshots`; omit that option for a read-only check. Optionally select your compatible Chromium via `--chromium /path/to/chromium`. Mobile QA is browser emulation, not a physical-device certification. No SQLite queries are executed by these tests.

**Static hosting:** copy `index.html`, `sw.js`, `src/` and `docs/mark.svg` together, preserving their relative paths. `examples/field-atlas.json` is optional and available as a [sample document](examples/field-atlas.json). No root-path rewritten routes, bundling or server-side code necessary. When changing the cached **runtime** files, bump the cache suffix in `sw.js` in the same release.

[MIT license](LICENSE).
