# REMEDIATION_PLAN.md — Smart Waste Sorting System

Repository: `https://github.com/Nikhil-4404/waste-sorting-system` (baseline snapshot `bc70077`, local commit `fea7734` on `main`)
Local workspace: `D:\wastesort` (active branch: `fix/stabilize-repo`)

## Role Split & Ownership Protocol
- **Lead Architect & Reviewer (Antigravity):** Repo mapping, root-cause diagnosis, `REMEDIATION_PLAN.md`, Codex task specs, diff reviews (`codex_review` + manual inspection), Phase 2 gate, final E2E verification.
- **Implementer & Test Writer (Codex via MCP `codex_run` / `codex_resume`):** Executes scoped code fixes and writes/updates tests for assigned batches only.
- **File Concurrency Rule:** Never edit the same file concurrently. Codex owns only the target files listed in its active batch; Antigravity owns `REMEDIATION_PLAN.md` and read-only reviews during a batch.

## Approved Design Decisions
1. **Lean runtime `backend/requirements.txt`:** Pin Python 3.13/3.14-compatible versions for packages actually imported (`Flask`, `Flask-CORS`, `Flask-SQLAlchemy`, `python-dotenv`, `Pillow`, `numpy`, `opencv-python`). Move unused legacy ML pins (`tensorflow`, `keras`, `scikit-learn`, `requests`) to optional `backend/requirements-ml.txt`.
2. **Empty-DB `GET /api/statistics`:** Return `200` with zeroed counts (`total_waste_processed: 0`, all category counts `0`) and update `API.md` to match.
3. **Deterministic classifier:** Remove unseeded `np.random.normal(0, 0.05)` noise from `ml_model/classifier.py`.
4. **Phase 3 flow:** Proceed straight through Phase 3 (5 approved low-risk P2 items) after passing the Phase 2 gate.
5. **Git workflow:** Local branch `fix/stabilize-repo` in `D:\wastesort` only — no `git push` or PR creation.

## Phase 1: Baseline Results (As-Is)

| Check | Command | Exit | Exact Failure Summary |
|---|---|---|---|
| Git clone | `gh repo clone Nikhil-4404/waste-sorting-system D:\wastesort` | 1 | `schannel: SEC_E_UNTRUSTED_ROOT (0x80090325)` — resolved by TLS-verified `gh api .../zipball/main` + local `git init`. |
| Backend pip install (Python 3.14) | `backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt` | 1 | `Pillow==10.1.0` falls back to sdist and fails during wheel metadata build: `KeyError: '__version__'` (in `get_version`). Also `numpy==1.24.3`, `opencv-python==4.8.1.78`, `scikit-learn==1.3.2`, `tensorflow==2.15.0`, `keras==2.15.0` lack Python 3.13/3.14 wheels. |
| Backend import (`backend/` cwd) | `python -c "import app"` | 1 | `ModuleNotFoundError: No module named 'flask'` (blocked by pip install failure); source inspection also shows `from ml_model.classifier import WasteClassifier` fails from `backend/` cwd without sys.path fix or repo-root invocation. |
| Frontend `npm ci` | `npm ci` (in `frontend/`) | 1 | `npm error code EUSAGE`: `The npm ci command can only install with an existing package-lock.json` — `frontend/Dockerfile:9` fails fatally. |
| Docker Compose config | `docker compose config` | 0 | Warning: `the attribute 'version' is obsolete`. Confirmed overlapping mounts (`./backend:/app`, `./ml_model:/app/ml_model`) and unreachable `REACT_APP_API_URL=http://backend:5000`. |
| Frontend build / test | `CI=true npm run build` & `CI=true npm test -- --watchAll=false` (after `npm install --no-package-lock`) | 1 / 1 | `npm install --no-package-lock` succeeded (1327 packages, 39 npm audit warnings noted as risk). `CI=true npm run build` failed on 5 ESLint warnings: `Header.js` (`AlertCircle`, `CheckCircle` unused), `Dashboard.js` (`Legend` unused), `Records.js:14` (`exhaustive-deps: fetchRecords`), `Statistics.js:12` (`exhaustive-deps: fetchStatistics`). `npm test` failed with `No tests found`. |

## Audit Findings

### P0 — Blockers
- **P0-1 (`D:\wastesort`)**: Workspace was empty (resolved: snapshot extracted & initialized locally on `fix/stabilize-repo`).
- **P0-2 (`backend/app.py:105`, `start.bat:83,116`, `start.sh:94,99`)**: `from ml_model.classifier import WasteClassifier` fails when run from `backend/`.
- **P0-3 (`backend/app.py:83-88,347-371`)**: `update_statistics()` increments `None` on first `SystemStats()` before flush (`TypeError` HTTP 500 on first `POST /api/classify` after `WasteRecord` already committed).
- **P0-4 (`backend/app.py:265-276`, `Dashboard.js:17-22`)**: Empty-DB `GET /api/statistics` returns `404`, causing Dashboard error banner on initial load.
- **P0-5 (`backend/requirements.txt:1-11`)**: Un-installable legacy pins on Python 3.13/3.14; unused ML packages.
- **P0-6 (`frontend/Dockerfile:9`)**: `npm ci` fails because `frontend/package-lock.json` is missing.
- **P0-7 (`docker-compose.yml:35`, `App.js:20`, all 5 pages)**: `REACT_APP_API_URL=http://backend:5000` is unused and unreachable from host browser.
- **P0-8 (`start.bat:113,142`, `start.sh`)**: Broken `if "%1%"==""`, unconditional `mkdir uploads`, missing error checks, wrong backend cwd launch, missing `set -euo pipefail`.

### P1 — Bugs & Risks
- **P1-1 (`ml_model/classifier.py:100,171`)**: `edge_density = np.sum(edges) / edges.size` ranges `0..255` instead of `0..1`.
- **P1-2 (`ml_model/classifier.py:84-91,185-195`)**: HSV Hue histogram uses `[256], [0, 256]` instead of `[180], [0, 180]`; unseeded Gaussian noise breaks determinism.
- **P1-3 (`ml_model/classifier.py:56-73`)**: Corrupt/non-image files return `('other', 0.5, {'error': ...})` with HTTP 200.
- **P1-4 (`backend/app.py:130-166`)**: Missing upload extension/MIME/content checks, empty `secure_filename` risk, 1s timestamp collision, unvalidated `weight` & `location`, non-atomic commit, missing `db.session.rollback()`.
- **P1-5 (`backend/app.py:175-296`)**: Raw `str(e)` leaked, bare `except Exception` in `get_record`, missing JSON body -> 500, no status enum validation, duplicate category `IntegrityError` -> 500 instead of 409, missing category field validation, unclamped `page`/`per_page` (`error_out=False` unset), unclamped `days`.
- **P1-6 (`backend/app.py:343-371,271-280`)**: `update_statistics()` always mutates a single row, breaking multi-day `/api/statistics/history`.
- **P1-7 (`backend/app.py:39,81,117,138,204,214,393`)**: Hardcoded `debug=True` on `0.0.0.0`; deprecated `datetime.utcnow()` and `Model.query.get_or_404()`.
- **P1-8 (`frontend/src/pages/Classifier.js:45,88-124`)**: Dead dropzone click/drag-drop, nested `<label>`, file input not reset, backend JSON error ignored, no client-side validation.
- **P1-9 (`Header.js:2`, `Dashboard.js:2`, `Records.js:14`, `Statistics.js:12`)**: ESLint unused imports & `react-hooks/exhaustive-deps` warnings (fail `CI=true npm run build`).
- **P1-10 (`Records.js:132,134`, `Statistics.js:65-155`, `Categories.js:46-88,162`, `App.css`)**: `weight === 0` renders `'-'`, `'sorted'` badge wrong, blank empty `Statistics`, `Categories` error state sticky, unreadable glass color `#E0FFFF`, underlined sidebar links, missing `position: relative` on `.app-container`.
- **P1-11 (`docker-compose.yml:1,10-13`)**: Obsolete `version`, overlapping bind mounts, unseparated SQLite DB persistence.
- **P1-12 (Repo root)**: Zero automated tests, no `.gitignore`, no `.env.example`.

### P2 — Targeted Improvements (Max 5)
1. Centralized frontend API helper (`frontend/src/config/api.js`) honoring `REACT_APP_API_URL`, unified error extraction, `AbortController`.
2. `.env.example` & `.gitignore`.
3. Unicode-safe image decoding (`np.fromfile` + `cv2.imdecode`) & guaranteed cleanup of failed/invalid upload files.
4. Optional `?waste_type=` and `?status=` filters + deterministic ordering on `GET /api/records`, wired into `Records.js`.
5. Docs accuracy sync (`README.md`, `API.md`).

## Batch Tracker

| Batch | Phase | Owner | Status | Target Files |
|---|---|---|---|---|
| Batch 1 | P0 | Codex (`tsk_mxywfqqe_a8c8c8c6`) | Reviewed (note for Batch 3: pass `origins=app.config['CORS_ORIGINS']` to `CORS()`, recompute `total_waste_processed` from sum of counts, load repo-root `.env` explicitly) | `backend/requirements.txt`, `backend/requirements-ml.txt`, `backend/app.py` |
| Batch 2 | P0/P1 | Codex (`tsk_mxywmtvv_bd1466c5`) | Done & Verified (`CI=true npm run build` exit 0, `docker compose config` 0 warnings, `bash -n start.sh` exit 0) | `Dockerfile`, `docker-compose.yml`, `frontend/Dockerfile`, `frontend/package-lock.json`, `start.bat`, `start.sh`, `Header.js`, `Dashboard.js`, `Records.js`, `Statistics.js` |
| Batch 3 | P1 | Codex (`tsk_mxywuekn_5dd83450`) | Done & Reviewed (minor notes for P2-3: strip `weight` whitespace, clamp stem length) | `ml_model/classifier.py`, `backend/app.py` |
| Batch 4 | P1 | Codex (`tsk_mxyx0tpz_741cc5e7` + `tsk_mxyxa2gn_7b700eab`) | Done & Verified (**Phase 2 Gate PASSED**: 20/20 Python tests, 10/10 Jest tests, `CI=true npm run build` exit 0, both import modes ok, `docker compose config` exit 0) | `Classifier.js`, `Records.js`, `Statistics.js`, `Categories.js`, `Dashboard.js`, `App.css`, `tests/test_classifier.py`, `tests/test_backend_api.py`, `frontend/src/App.test.js` |
| P2-1 | P2 | Codex (`tsk_mxyxfu7l_d7325068`) | Done & Verified (11/11 Jest, CI build pass, only 1 fallback URL in `config/api.js`) | `frontend/src/config/api.js`, `App.js`, `Dashboard.js`, `Classifier.js`, `Records.js`, `Statistics.js`, `Categories.js`, `App.test.js` |
| P2-2 | P2 | Antigravity | Done | `.env.example`, `.gitignore` |
| P2-3 | P2 | Codex (`tsk_mxyxid4j_cb87ff4f`) | Done & Verified (23/23 Python tests, 0 OpenCV warnings) | `ml_model/classifier.py`, `backend/app.py`, `tests/test_classifier.py`, `tests/test_backend_api.py` |
| P2-4 | P2 | Codex (`tsk_mxyxjljz_1b64b4bb`) | Done & Verified (26/26 Python, 12/12 Jest, CI build pass) | `backend/app.py`, `frontend/src/pages/Records.js`, `tests/test_backend_api.py`, `frontend/src/App.test.js` |
| P2-5 | P2 | Codex (`tsk_mxyxm90z_5a40be37`) | Done & Verified (`git diff --check` exit 0, 14 JSON examples parsed) | `README.md`, `API.md` |
| Review Fixes | P1/P2 | Antigravity + Codex (`tsk_mxyxp6k0_e6b45cce` review -> `tsk_mxyxqsid_4014d6c3` fix) | Done & Verified (41/41 tests, live HTTP E2E smoke PASS, `.dockerignore` added) | `.dockerignore`, `ml_model/classifier.py`, `backend/app.py`, `Records.js`, `tests/`, `App.test.js` |

## Final Status
- **Branch:** `fix/stabilize-repo` (local only, uncommitted working tree ready for review/commit; no push to GitHub).
- **Tests:** 28/28 Python (`unittest`) + 13/13 Frontend (`Jest`) = **41/41 passing**.
- **Build & Config:** `CI=true npm run build` exit 0 (zero warnings), `docker compose config` exit 0 (zero warnings), `bash -n start.sh` exit 0, `git diff --check` exit 0.
- **Live HTTP E2E Smoke:** `LIVE_E2E_SMOKE=PASS` against isolated temp SQLite DB and temp upload folder (covering health, empty stats, seeded/created/duplicate categories, deterministic + Unicode PNG classify, corrupt file 400 + cleanup, record filtering & status update, history, waste-by-type, JSON 404/405).
