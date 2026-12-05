# คู่มือส่งใบสมัคร LINE MAN Wongnai (Intern - Software Engineer) & โพยสัมภาษณ์ 3 นาที

---

## 1. วิธีเอาโค้ดชุดนี้ขึ้น GitHub (`Sunapat`) และ Deploy Live Demo บน Vercel ใน 5 นาที

### ขั้นตอนที่ 1: แตกไฟล์และทดสอบรันบนเครื่อง Mac ของคุณ
```bash
# 1. แตกไฟล์ leg-swelling-web-upgraded.zip แล้วเข้าไปในโฟลเดอร์
cd leg-swelling-web-upgraded

# 2. ติดตั้งแพ็กเกจทั้งหมด (จะสร้าง package-lock.json ให้อัตโนมัติ)
npm install

# 3. รันเช็กให้ครบ 3 ด่าน (Typecheck + Unit Tests + Production Build)
npm run typecheck
npm test
npm run build

# 4. เปิดลองเล่นบนเบราว์เซอร์
npm run dev
```

### ขั้นตอนที่ 2: Push ขึ้น GitHub Repo (`Sunapat`) ของคุณ
ในโฟลเดอร์ GitHub Repo เดิมที่คุณ clone ไว้บนเครื่อง (ที่มี `.gitignore` และ `README.md`):
1. คัดลอกไฟล์ทั้งหมดจาก `leg-swelling-web-upgraded/` (รวมถึงโฟลเดอร์ซ่อน `.github/workflows/ci.yml` และ `.env.example` — บน Mac กด `Cmd + Shift + .` ใน Finder เพื่อดูไฟล์ซ่อน) ไปวางแทนที่ในโฟลเดอร์ Repo ของคุณ
2. รันคำสั่ง:
```bash
git status
git add .
git commit -m "feat: production 3D viewer, interactive cutting planes, 3-pass compute client, tests & CI"
git push origin main
```
3. เข้าหน้า GitHub Repo → กดแท็บ **Actions** → คุณจะเห็น Workflow **Web CI (Typecheck, Test, Build)** รันอัตโนมัติและขึ้นติ๊กถูกสีเขียว!

### ขั้นตอนที่ 3: Deploy ฟรีขึ้น Vercel (ให้ HR/กรรมการกดเล่นได้ใน 5 วินาที)
1. เข้า [vercel.com](https://vercel.com) → ล็อกอินด้วย GitHub → กด **Add New Project** → เลือก Repo นี้
2. ไม่ต้องตั้ง Environment Variable อะไรเลย (ปล่อยว่างไว้เพื่อให้รันใน **Demo Mode** ที่มี 1-Click Login และ 3D Cutting Plane ครบทุกขั้นตอน)
3. กด **Deploy** → รอ ~40 วินาที จะได้ลิงก์ `https://<your-project>.vercel.app` เอาไปแปะบนหัว `README.md` และในใบสมัครได้เลย!

---

## 2. ข้อความพร้อมใช้สำหรับหัวข้อ "Show Us What You've Built" ในใบสมัคร LINE MAN Wongnai

> *(ปรับแก้ลิงก์ GitHub และ Live Demo ของคุณก่อนส่ง)*

**Project:** Leg Swelling Monitor — 3D Clinical Volume Measurement Web App (SCG × MUICT)
**Live Demo:** `https://<your-vercel-link>.vercel.app` (includes 1-Click Demo Login & interactive 3D cutting-plane demo with synthetic data)
**GitHub:** `https://github.com/<your-username>/<your-repo>`

* **What problem it solves & who it is for:**
  Built under a joint SCG × MUICT clinical research project for hospital physicians (field validation planned at Ubon Ratchathani hospital). Hospitals lack practical tools to measure lower-limb volume directly — visual observation and tape measures miss subtle edema changes, while CT scans are not routine. This web app turns 6–12 smartphone photos taken around a 10 cm ArUco cube into a calibrated 3D watertight leg mesh, volume (cm³), circumference (cm), longitudinal trend charts, and A4 clinical PDF reports.
* **What I built myself & tech used:**
  Within our 3-person junior squad (led by an SCG supervisor) integrating with the senior CV/ML team's FastAPI GPU pipeline (`VGGT-1B` + `PyMeshFix`), I owned the **Frontend Architecture, Interactive 3D WebGL Viewer, and Compute Integration Layer** using **React, TypeScript (strict), Vite, Three.js, Web Workers, and Vitest**:
  * Implemented the exact 3-pass compute state machine (`POST /jobs` Stage 0 framing gate → `POST /jobs/{id}/run` `--no-cut` calibration → `POST /jobs/{id}/recut` confirmed cut) with `AbortController` cancellation, exponential backoff retry, and `no-store` cache invalidation.
  * Engineered a responsive Three.js viewer (`ResizeObserver`, camera presets, GPU disposal, snapshot capture) with **real-time 3D triangle-plane intersection & mesh clipping** so doctors see live cross-section rings, circumference (cm), and estimated volume as they drag 1 or 2 cutting planes before confirming `/recut`.
  * Offloaded `.ply`/`.stl` parsing and signed-tetrahedra volume calculation to a **Web Worker**, added **Vitest** unit tests (verifying geometry math against analytical cube/cylinder formulas and CSV/API contracts), and set up **GitHub Actions CI**.
* **What I learned & would do differently next time:**
  I learned how deeply ML/CV pipeline constraints shape product UX — for example, never showing an unconfirmed volume before clinician plane approval, and keeping the browser main thread responsive when handling large 3D meshes. At multi-hospital production scale, I would place a dedicated backend orchestrator (e.g., Go + PostgreSQL + Kafka/Redis queue + SSE) between the browser and GPU workers so long-running jobs survive tab closures, enforce server-side JWT/RBAC, and serve 3D assets via short-lived encrypted pre-signed URLs.

**Strongest Stack & Areas I'd Like to Try:**
* **Strongest Stack:** Web / Product Engineering (**TypeScript, React, Three.js / WebGL**, frontend architecture, API integration, and UI/UX design).
* **Areas I'd Like to Try:** **Full-stack Product Engineering (Go + Web)** and **ML / Platform Engineering** — building scalable backend services, async job queues, and serving pipelines that connect ML models reliably to millions of users.

---

## 3. โพยเตรียมตอบสัมภาษณ์ 3 นาที (อธิบายโค้ดทุกส่วนได้เหมือนเขียนเองทุกบรรทัด)

1. **ทำไมต้องแบ่งการคุยกับ AI Compute เป็น 3 รอบ (`POST /jobs` -> `/run` -> `/recut`)?**
   * *คำตอบ:* เพราะฝั่ง GPU Pipeline ของทีมรุ่นพี่ออกแบบเป็น 2 ด่านความปลอดภัย (Safety Gates) ด่านแรกคือ **Stage 0 Framing Gate** เช็กว่าลูกบาศก์อ้างอิง ArUco 10 ซม. ไม่หลุดเฟรม (ถ้าหลุด สเกลปริมาตรจะเพี้ยนทั้งระบบ) แพทย์ต้องเห็นรายงาน `framing` ก่อนว่าจะถ่ายใหม่หรือกดฝืน (`strict: false`) ด่านสองคือรอบ `/run` จะรันด้วย `--no-cut` เพื่อสร้างโมเดลเต็ม (`leg_no_cut.ply`) และหาสเกล `linear_scale` จากกล่อง ArUco ก่อน โดยจงใจยังไม่คำนวณปริมาตรขาจนกว่าแพทย์จะปรับและยืนยันระนาบตัดผ่าน `/recut` (รันเฉพาะ Stages 5–6 ใช้เวลา ~7 วินาที แทนการรัน VGGT ใหม่ทั้ง 50 วินาที)
2. **คำนวณเส้นรอบวง (Circumference) กับปริมาตรตอนลากระนาบตัดแบบเรียลไทม์บนเว็บได้ยังไง?**
   * *คำตอบ:* ใน `src/lib/geometry.ts` เราวนลูปทุกสามเหลี่ยมของเมชเพื่อหาระยะมีเครื่องหมาย (signed distance) จากจุดยอดถึงระนาบ `(v - centroid) · normal` พร้อมใช้เทคนิค Simulation of Simplicity (`eps = 1e-9`) ป้องกันกรณีจุดยอดทับระนาบพอดี จากนั้น interpolate จุดตัดบนขอบทั้งสองจะได้เส้นคอร์ดของหน้าตัด นำมาวาดเป็น `THREE.LineSegments` และรวมความยาวคูณ `linearScaleCmPerUnit` เป็นเส้นรอบวงจริง ส่วนปริมาตรใช้การตัดสามเหลี่ยม (triangle clipping) แล้วปิดฝาหน้าตัด (cap triangulation) จากนั้นรวมปริมาตรทรงสี่หน้ามีเครื่องหมาย (signed tetrahedra: $\frac{1}{6} v_0 \cdot (v_1 	imes v_2)$)
3. **ทำไมต้องใช้ Web Worker (`src/workers/meshWorker.ts`)?**
   * *คำตอบ:* ไฟล์ `.ply` จากเครื่องสแกน 3 มิติอาจใหญ่หลายสิบ MB ถ้า Parse บน Main Thread ของเบราว์เซอร์ หน้าเว็บและ Animation บนมือถือ/iPad ของแพทย์จะค้างทันที การโยน `ArrayBuffer` แบบ Transferable ไปให้ Web Worker แยก thread ประมวลผลช่วยให้ UI ลื่นตลอดเวลา
4. **ทำไมไม่ใช้ `jsPDF` สร้างรายงาน PDF?**
   * *คำตอบ:* `jsPDF` ไม่รองรับการจัดวางสระลอย/วรรณยุกต์ภาษาไทย (HarfBuzz text shaping) ได้ดีเท่าเบราว์เซอร์และต้องฝังไฟล์ฟอนต์ base64 ขนาดใหญ่ เราเลยออกแบบ Print-to-PDF template แบบ A4 ที่ใช้ฟอนต์ Noto Sans Thai จริง กราฟ SVG แบบ Vector และฝังรูป 3D Snapshot จาก Three.js (`canvas.toDataURL`) ทำให้ไฟล์คมชัด 100% และภาษาไทยไม่เพี้ยน
5. **ถ้าต้อง Scale ระบบนี้ไปใช้จริงใน 100 โรงพยาบาลพร้อมกัน คุณจะแก้ Architecture ตรงไหน?**
   * *คำตอบ:* ปัจจุบัน Frontend คุยกับ FastAPI Compute Service ตรงๆ ซึ่งมี GPU คิวเดียวและถ้าแพทย์ปิดเบราว์เซอร์กลางคันจะไม่ได้บันทึกผล ถ้า Scale จริงต้องมี Backend API (เช่น Go) คั่นกลางเพื่อทำ Server-side JWT/RBAC ป้องกัน IDOR, เก็บไฟล์รูป/โมเดลบน S3/GCS แบบเข้ารหัสพร้อม Pre-signed URL, และเปลี่ยนการสั่งงาน GPU จาก Polling ตรงเป็น Async Job Queue (Kafka/RabbitMQ) + Autoscaling GPU Workers + SSE/WebSocket แจ้งความคืบหน้ากลับหน้าเว็บ
