# Leg Swelling Monitoring App

A web-based application that helps doctors monitor leg swelling: a patient list, leg photos, and an interactive 3D visualization, cross-sectional volume measurement, long-term trend tracking, and A4 size PDF reports. program displaying leg models and volume. This project is developed by a collaborative undergraduate project between **MUICT** and **SCG**. 

**Live Demonstration:** [Open the live web application](https://sunapat.github.io/SCGxMUICT/#/login)

*(Log in to the demo in one click or use `doctor1` / `admin` password `demo1234` — all data is 100% synthetic)*

---

## Problem
Hospitals often lack practical and non-invasive tools for direct leg volume measurement. Physicians typically rely on visual observation or circumference measurements with a tape measure, which cannot reliably detect subtle volume changes. CT scans can accurately measure volume, but are only performed when medically indicated for other reasons. This project explores standard web-based tools that create and measure 3D leg volume from common mobile phone photographs.

---

## Scope and Ownership

| Components | Owner | Status |

| :--- | :--- | :--- |

| **Frontline Clinical Web Application** (`src/pages/*`): Authentication, role-based patient list with trend labels, uploading bilateral leg examination images (6–12 images/side), visit history and SVG trend charts, admin console + audit logs, A4 size Thai PDF report with 3D images | I (Frontline Team Leader / 3D) | Completed (Demo mode with synthetic data) |
| **Interactive WebGL 3D Viewer and Geometry Calculator** (`Viewer3D.tsx`, `geometry.ts`, `meshWorker.ts`): Parsing `.ply`/`.stl` files in Web Worker, camera presets, 1-2 real-time cropping planes with live cross-sectional circumference. And the preview of the cropped volume | I | is complete and unit tested (Vitest) |

**3 AI processing rounds** (`computeClient.ts`, `csv.ts`): Fully integrated with FastAPI GPU services (`POST /jobs`, step 0 frame check → `/run`, calibration, `--no-cut` → `/recut`, cropping confirmation), `AbortController`, retry after pause. And 3 rounds of simulation/demonstration | I | Completed (tested according to the Terms of Service) |

**Automated Testing and CI** (`src/__tests__/*`, `.github/workflows/ci.yml`): Geometry/CSV/API testing with Vitest + GitHub Actions (`typecheck` → `test` → `build`) | I | Completed |

**3D AI Processing Pipeline and FastAPI GPU Services** (`compute/` — separate repository): 7-stage GPU pipeline | Senior AI Team | Built by Senior AI Team |

**Backend and Database for Production**: Server-side JWT/RBAC, persistent database, encrypted object repository | Teammates / Next Steps | In progress (API adapters are available in `src/services/api.ts`) |

---

## System Architecture and Pipelines
* **Administrator:** Manages central patient registry Physician Assignment, Member Account, and Audit Records

* **Physicians:** Access is restricted to assigned patients. Upload 6-12 images per leg. Check for image overlap at 0 distance. Adjust/confirm 3D cropping plane. Track the last 10 visits and export an A4 size PDF report for the patient. Patients do not need to log in.
* **AI Processing Steps (7 steps, GPU — Senior Team):**
1. **Step 0 — Frame Inspection:** Inspect the reference cube and frames (`ArUco DICT_5X5_250` + Grounding DINO + SAM)
2. **Step 1 — VGGT Inference:** Generate a 3D point map using VGGT-1B (~50 seconds)
3. **Step 2 — Point Cloud Export:** Filter out noise and export `.ply`
4. **Step 3 — Segmentation and Detection:** Segment the legs and reference cube (DBSCAN) and detect marker strips.
5. **Step 4 — Texture Regeneration:** Generate a new mesh (Poisson / Alpha Shape)
6. **Step 5 — Waterproof Repair:** Seal the mesh texture with `PyMeshFix` and apply a verified cutting plane (`/recut`, (~7 seconds))

7. **Step 6 — **Volume Calibration:** Volume scaled ($cm^3$/L) relative to a 10 cm ArUco reference cube.
* **Clinical Validation Status:** The AI ​​team is targeting a volumetric error of ~3% (preliminary results from a small sample size are around 3–5% and are not yet formally validated). Field testing with physicians at a hospital in Ubon Ratchathani province is planned, pending approval from the Integrity Board (IRB). No actual patient data is stored in this repository.

---

## Technologies Used
* **Web and 3D (Repository):** React 18, TypeScript (strict), Vite 6, Three.js, Web Workers, React Router, Vitest, GitHub Actions
* **AI Processing Services (integrated via REST):** Python, PyTorch, VGGT-1B, FastAPI

---

## Local Execution

```bash
npm install
npm run dev
