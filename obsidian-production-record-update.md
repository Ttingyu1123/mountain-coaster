---
title: Voxel Valley 過山車 3D 小遊戲製作記錄
date: 2026-06-11
updated: 2026-07-06
status: prototype
tags:
  - project/design
  - threejs
  - react-three-fiber
  - vite
  - webgl
  - 3d-game
aliases:
  - Cloudtop Coaster 製作記錄
  - Mountain Coaster 製作記錄
---

# Voxel Valley 過山車 3D 小遊戲製作記錄

[[(參考) R3F Interactive 3D Scene 技術 Pattern]]

> [!abstract] 專案摘要
> 使用 **Vite、React、TypeScript、React Three Fiber、Drei 與 Three.js** 製作的瀏覽器 3D 過山車原型。所有地形、道路、車輛與裝飾皆以程序化幾何建立，沒有使用付費模型或外部 3D 資產。

## 專案資訊

| 項目 | 內容 |
|---|---|
| 專案名稱 | Voxel Valley / Cloudtop Coaster |
| 建立日期 | 2026-06-11 |
| 專案路徑 | `D:\VibeCoding\Designs\mountain-coaster` |
| 開發網址 | `http://127.0.0.1:5173/` |
| 技術形式 | 瀏覽器即時 WebGL 3D 小遊戲 |
| 目前階段 | 可操作的視覺原型 |
| 主要入口 | `src/App.tsx` |
| UI 樣式 | `src/styles.css` |

## 原始需求

最初的提示詞要求製作一個 Minecraft 風格的山地過山車場景：

1. 大型浮島地形，包含草地、山丘、樹木、岩石、水池與村莊。
2. 環繞島嶼的封閉式過山車軌道。
3. 礦車平順沿軌道移動。
4. 第三人稱鏡頭跟隨礦車。
5. 顯示速度、圈數及開始、暫停、重啟控制。
6. 使用明亮粉彩與低多邊形風格。
7. 不使用付費素材，場景完全以程序化幾何生成。
8. 可透過 `npm install` 和 `npm run dev` 執行。
9. 每個主要階段都要執行瀏覽器預覽與修正。
10. 優先完成精緻、可玩的原型，不追求複雜遊戲機制。

## 技術選型

```mermaid
flowchart LR
    V[Vite] --> R[React + TypeScript]
    R --> F[React Three Fiber]
    F --> T[Three.js WebGL]
    F --> D[Drei 輔助元件]
    T --> S[程序化 3D 場景]
    R --> U[HTML / CSS HUD]
```

### 使用套件

- `react`、`react-dom`：應用程式與 UI 狀態。
- `three`：曲線、幾何、材質、燈光與 WebGL 渲染。
- `@react-three/fiber`：以 React 元件管理 Three.js 場景。
- `@react-three/drei`：環境光與軌道相機控制。
- `vite`：開發伺服器與正式建置。
- `typescript`：場景資料與元件介面的型別檢查。

## 製作過程

### 第一階段：Cloudtop Coaster 浮島版本

第一版採用高空浮島與鐵軌式過山車：

- 使用低面數圓柱建立浮島土層與草地表面。
- 使用圓錐、方塊與十二面體建立樹木、房屋及岩石。
- 使用 `CatmullRomCurve3` 建立封閉且有高低落差的軌道路徑。
- 使用兩條 `TubeGeometry` 建立左右鋼軌。
- 沿曲線取樣放置枕木。
- 礦車依照曲線位置與切線更新位置及朝向。
- 第三人稱鏡頭以插值方式平順跟隨。
- UI 採遊樂園票券風格，包含速度滑桿、圈數與操作按鈕。

第一次瀏覽器截圖檢查發現鏡頭距離過近，礦車遮蔽大部分場景。因此將跟車鏡頭由軌道切線後方約 7 單位調整為 12 單位，並提高垂直位置。

### 第二階段：依參考圖改為 Voxel Valley 地圖

使用者提供的參考圖重點是「完整地圖模型」，而不是強調高空鐵軌。第二版因此重新設計場景：

- 浮島改為大型方形體素地圖。
- 鐵軌改為寬版灰色公路式軌道。
- 預設鏡頭改為高角度全景視圖。
- 新增約 150 棵程序化樹木，形成森林密度。
- 新增中央村莊、道路旁聚落、方塊農田及散落岩石。
- 新增兩座湖泊。
- 新增大型五色彩虹與低多邊形雲朵，作為視覺地標。
- 保留礦車沿封閉曲線行駛及圈數計算。
- 新增 `Map / Chase` 視角切換。
- HUD 改成參考圖中的深藍色遊戲介面。

> [!info] 視覺策略
> 場景使用柔和草綠、灰藍道路、粉彩房屋與高亮天空，讓大型地圖仍保持清楚的空間層級。彩虹置於地圖後方，負責建立第一眼辨識度。

## 關鍵實作

### 封閉式行駛路徑

軌道路徑由多個三維控制點組成：

```ts
const curve = new THREE.CatmullRomCurve3(
  points,
  true,
  'catmullrom',
  0.28,
)
```

`true` 代表曲線首尾相接。礦車以 0 到 1 的進度值沿曲線取樣，速度更新使用每幀的 `delta`，因此不依賴螢幕更新率。

### 公路幾何

道路不是貼圖或外部模型，而是沿曲線逐點計算左右邊界：

1. 取得曲線位置與切線。
2. 由切線計算道路側向向量。
3. 將左右頂點依序寫入 `BufferGeometry`。
4. 建立三角形索引形成連續路面。
5. 沿道路中央放置短線標記。

這種方式讓道路可以跟隨任意曲線及高度變化。

### 程序化場景

樹木位置使用固定公式產生的偽隨機值。每次重新整理時地圖配置保持一致，不會因真正隨機值造成畫面或測試結果漂移。

### 鏡頭模式

- **Map**：使用 `OrbitControls`，從高角度瀏覽完整地圖，可旋轉與縮放。
- **Chase**：鏡頭在礦車後方依照切線位置平滑跟隨。

## 操作方式

```bash
cd D:\VibeCoding\Designs\mountain-coaster
npm install
npm run dev
```

介面操作：

- `Start`：開始行駛。
- `Pause`：暫停行駛。
- `Restart`：回到起點並重設圈數。
- `Chase / Map`：切換跟車與全景視角。
- `Ride speed`：調整行駛速度。

正式建置：

```bash
npm run build
```

## 驗證紀錄

- [x] npm 依賴安裝完成。
- [x] `npm audit`：0 個漏洞。
- [x] TypeScript 編譯通過。
- [x] Vite 正式建置通過。
- [x] 本機開發伺服器回應 HTTP 200。
- [x] 使用 Microsoft Edge Headless 實際渲染 WebGL 場景。
- [x] 第一版截圖後修正跟車鏡頭距離。
- [x] 第二版截圖確認完整地圖、道路、村莊、森林、湖泊、彩虹與 HUD 均可見。

預覽圖：

- `D:\VibeCoding\Designs\mountain-coaster\preview.png`
- `D:\VibeCoding\Designs\mountain-coaster\preview-map.png`

## 已知限制

> [!warning] 目前限制
> 這是一個視覺與互動原型，不是完整物理模擬遊戲。

- 礦車速度為曲線進度速度，尚未模擬重力、坡度加速度與煞車區。
- 車體沒有懸吊、碰撞或脫軌判定。
- 道路高度目前只有輕微起伏。
- 進度條主要呈現 UI 狀態，尚未直接綁定單圈即時進度。
- Three.js 與 Drei 使正式 JavaScript bundle 超過 500 kB，Vite 會顯示 chunk size 警告，但不影響執行。
- 字型目前透過 Google Fonts 載入，離線環境會使用瀏覽器備援字型。

## 後續可擴充項目

- [ ] 增加明顯爬坡、俯衝與橋梁段落。
- [ ] 依坡度自動調整速度，加入重力感。
- [ ] 增加車站、發車倒數與終點動畫。
- [ ] 增加鍵盤加速、減速及煞車操作。
- [ ] 增加音效、環境音與輪軌聲。
- [ ] 以 `InstancedMesh` 優化大量樹木。
- [ ] 將場景與 UI 拆分為獨立元件檔案。
- [ ] 加入行動裝置效能等級與陰影開關。
- [ ] 將進度條改為礦車單圈的真實進度。
- [ ] 加入遊客、動物或其他移動物件提高場景生命力。

## 製作結論

本次製作證明，使用簡短需求搭配持續的瀏覽器視覺驗證，可以由 Codex 完成可執行的 Three.js 場景，而不只生成靜態畫面。最重要的調整是根據參考圖重新辨識視覺重點：從「高空浮島過山車」轉向「可以一眼看完整體配置的可愛體素地圖」。

目前版本已具備清楚的視覺主題、可操作的礦車、兩種鏡頭模式與完整啟動方式，可作為後續遊戲機制或展示影片的基礎。

## 應用方向分析

本原型的技術基底（React Three Fiber + 程序化場景 + CatmullRom 曲線路徑 + 雙鏡頭模式）本質上是一個**通用 3D 互動展示引擎**，換皮即可套用到多種場景。

### 1. 房地產 / 園區導覽

把村莊替換為真實建築模型，公路變成導覽路線，Chase 模式就是「虛擬看房車」。適用對象包含地產商、觀光園區、大學校園，瀏覽器直開無需安裝是最大賣點。

### 2. 兒童教育互動

體素風格天然適合兒童受眾。沿路線放置知識點（動物、地理、歷史），變成「邊坐車邊學」的互動教材。比平面繪本吸引力高，且互動性強。

### 3. 產品 Landing Page / 品牌展示

將地圖改造為品牌世界觀，沿路展示產品線。比傳統 scroll-based landing page 記憶度更高，參考 Apple、Nike 等品牌常做的 WebGL 展示頁。

### 4. 活動 / 婚禮邀請函

體素地圖改為婚禮場地或派對場景，路線串聯不同區域（迎賓 → 儀式 → 宴客），收到邀請的人可以互動「逛」一圈，差異化極強。

### 5. 遊戲原型 / Game Jam

加入碰撞偵測與道具系統即可成為 casual racing game。R3F 生態的 `@react-three/rapier` 可直接接入物理引擎。

### 商業價值評估

| 方向 | 開發成本 | 市場需求 | 推薦度 | 備註 |
|------|---------|---------|--------|------|
| 園區 / 地產導覽 | 中（需 3D 資產） | 高 | ⭐⭐⭐ 最有商業價值 | 地形 + 建築 + 路線配置化（JSON）即可重複出售 |
| 兒童教育 | 低（換內容即可） | 高 | ⭐⭐⭐ 最快出 MVP | 程序化場景降低素材門檻 |
| 品牌 Landing Page | 中 | 中高 | ⭐⭐ 接案最直接 | 單次交付，客製化程度高 |
| 互動邀請函 | 低 | 小眾但高單價 | ⭐⭐ 差異化最強 | 適合做模板化產品 |
| 完整遊戲 | 高（物理 / 碰撞 / 關卡） | 高但競爭激烈 | ⭐ 除非有獨特 gameplay | 需投入大量設計與測試 |

### 商業化前提條件

- **行動裝置效能**：150 棵樹 + 陰影在低端 Android 會掉幀，需加入 LOD 與 `InstancedMesh` 優化。
- **配置化引擎**：若走園區導覽方向，需將地形、建築、路線抽象為 JSON 配置，客戶提供建築模型與 POI 資料即可生成場景。
- **市場定位**：WebGL 方案目前要不太重（Unity WebGL），要不太簡陋（2D 地圖），R3F 的輕量級恰好填補這個空缺。

---

## 2026-06-11 後續迭代：Starlight Kingdom

在 Voxel Valley 地圖版本完成後，場景再度依照新需求改造成更夢幻的童話世界，專案展示名稱同步改為 **Starlight Kingdom**。

> [!success] 本階段完成項目
> 南瓜馬車、童話城堡、旋轉風車、巨型花朵、獨角獸、漂浮島、蘑菇、發光水晶及沿路星星收集系統均已完成，而且仍然沒有使用外部 3D 模型。

### 場景視覺改版

原本的灰色公路與體素村莊改為粉彩童話風格：

- 道路改為柔和紫色，兩側增加粉色發光邊線。
- 中央村莊改為粉色與薰衣草色城堡。
- 新增四座高塔、錐形屋頂、旗幟、城門及發光窗戶。
- 新增可持續旋轉的風車葉片。
- 新增三朵巨型花朵，使用球體花瓣與發光花心。
- 新增兩隻程序化獨角獸，包含身體、四肢、鬃毛、尾巴與金色角。
- 新增漂浮島、夢幻樹木、彩色蘑菇及發光水晶。
- 保留大型彩虹，並增加星光粒子。
- 專案名稱由 `Voxel Valley` 延伸為 `Starlight Kingdom`。

### 南瓜馬車

礦車模型改為程序化南瓜馬車：

- 主體使用多組球體建立南瓜分瓣。
- 車輪使用金色 `TorusGeometry`。
- 增加車窗、車軸、南瓜梗及車內暖色光源。
- 馬車仍沿 `CatmullRomCurve3` 道路行駛。
- 保留 `Map / Chase` 雙鏡頭模式。

### 星星收集系統

道路沿線配置 24 顆可收集星星：

1. 星星依照曲線進度平均分布。
2. 每幀比較星星與馬車的位置距離。
3. 距離低於門檻時，星星從場景消失。
4. React 狀態更新收集數量與進度條。
5. 收集 24 顆後顯示完成訊息。
6. `Restart` 會重設星星、圈數、馬車位置與鏡頭模式。

HUD 新增：

- 星星收集數量 `0 / 24`。
- 收集進度條。
- 馬車速度。
- 畫質等級。
- 全部收集完成提示。

## 馬車卡頓問題與除錯

童話版本完成後，實際操作發現馬車移動有斷續感。檢查曲線進度與 `delta` 更新後，確認馬車位置計算本身是連續的；問題來自 GPU 幀率不穩，而不是路徑資料錯誤。

### 根因

- 每顆星星原本各自配置一盞 `PointLight`，最多同時有 24 盞即時燈光。
- 場景包含大量獨立樹木，每棵樹由三個 mesh 組成。
- 大量小型物件參與陰影貼圖計算。
- 裝置像素倍率最高設為 1.6。
- 陰影貼圖解析度為 2048。
- 馬車與鏡頭動畫每幀建立數個臨時 `Vector3`，增加垃圾回收壓力。

### 第一輪效能修正

- 星星由 `MeshStandardMaterial + PointLight` 改為高亮 `MeshBasicMaterial`。
- 移除 24 盞星星即時燈光。
- 小型樹木、蘑菇與水晶停止投射陰影。
- 陰影貼圖由 2048 降為 1024。
- DPR 上限由 1.6 降為 1.25。
- WebGL 設定加入 `powerPreference: high-performance`。
- 馬車及鏡頭改為重用向量物件，避免每幀建立暫存物件。

瀏覽器重新渲染後，星星亮度與整體畫面維持正常，馬車移動穩定度明顯改善。

## 面向 Vercel 的自適應效能工程

Vercel 只負責傳送靜態檔案，實際 WebGL 運算仍發生在訪客裝置。因此後續加入裝置自適應策略，避免低階手機或整合顯卡承受與高階桌機相同的渲染負擔。

### 自動畫質分級

首次載入會參考以下資訊：

- `navigator.deviceMemory`
- `navigator.hardwareConcurrency`
- 是否為粗略指標裝置 `(pointer: coarse)`
- 瀏覽器視窗寬度

依裝置能力選擇：

| 等級 | DPR | 陰影 | 星光粒子 |
|---|---:|---|---:|
| High | 1–1.35 | 開啟，1024 陰影貼圖 | 100 |
| Medium | 1–1.15 | 開啟，512 陰影貼圖 | 60 |
| Low | 0.75–1 | 關閉 | 28 |

目前畫質會顯示在速度控制器右上方。

### 低 FPS 自動降級

`PerformanceGuard` 會在三秒暖機後量測幀率：

- 每四秒計算一次平均 FPS。
- 持續低於約 42 FPS 才降低一級畫質。
- High 依序降為 Medium，再降為 Low。
- Low 不再重複觸發降級。
- 畫質改變後重新暖機，避免連續誤判。

### 背景分頁暫停

監聽 `visibilitychange`：

- 前景使用 `frameloop="always"`。
- 背景使用 `frameloop="demand"`，停止連續動畫但保留可繪製的第一幀。
- 馬車在背景期間停止累積遊戲進度。
- 回到頁面後依原本的播放狀態繼續。

最初曾使用 `frameloop="never"`，結果 Headless Edge、網站預覽機器人及背景分頁無法產生第一幀，只剩 HUD。後來改為 `demand` 解決。

## InstancedMesh 森林優化

先前待辦中的森林優化已完成：

- 原本 105 棵樹，每棵包含樹幹、主樹冠與頂部樹冠。
- 約 315 個獨立 mesh / draw calls。
- 改用三個 `InstancedMesh`：
  - 一個樹幹實例集合。
  - 一個主樹冠實例集合。
  - 一個頂部樹冠實例集合。
- 每個實例保存自己的位置、大小與主樹冠顏色。

==森林渲染由約 315 次 draw call 降為 3 次。==

## 首次載入與 Bundle 優化

### Lazy loading

`App` 改為透過 `React.lazy` 載入，並加入 `Suspense` 載入畫面：

```tsx
const App = lazy(() => import('./App'))
```

### Vite bundle 拆分

正式建置分為：

- 應用程式入口。
- 場景 App 程式碼。
- Three.js 核心。
- React Three Fiber / Drei。

最終建置大小約為：

| Chunk | 未壓縮 | Gzip |
|---|---:|---:|
| App | 19.85 kB | 6.15 kB |
| R3F / Drei | 373.48 kB | 117.29 kB |
| Three.js Core | 695.31 kB | 178.72 kB |

App 自身曾經與整個 3D 生態一起打包，大小約 950 kB；拆分後 App chunk 降至約 20 kB，而且 Three.js 與 R3F 可以由瀏覽器長期快取。

### Vite 舊設定檔問題

除錯時發現專案根目錄同時存在：

- `vite.config.ts`
- 舊的 `vite.config.js`
- 舊的 `vite.config.d.ts`

Vite 優先載入較舊的 `vite.config.js`，導致新的 bundle 分組設定完全沒有生效。移除舊的 JavaScript 與型別輸出後，Vite 才正確載入 TypeScript 設定。

> [!warning] 維護注意事項
> `tsconfig.node.json` 必須保持 `noEmit: true`，避免日後再次產生會覆蓋 `vite.config.ts` 的舊設定檔。

## 同步首幀與 HDR 問題

Drei 的 `Environment preset="sunset"` 會非同步取得 HDR 環境資源。瀏覽器截圖驗證時曾出現：

- Canvas 背景色存在。
- HUD 正常。
- 3D 幾何物件全部未出現。
- JavaScript console 沒有例外。

根因是整個 R3F 場景正在等待 `Environment` 的非同步資源。由於現有半球光與方向光已足夠，最後移除此環境依賴：

- 首幀改為完全同步。
- 離線與網路不穩時不會等待外部 HDR。
- R3F vendor gzip 由約 137 kB 降至約 117 kB。
- 更適合 Vercel、Open Graph 截圖工具與網站預覽機器人。

## 錯誤替代畫面

新增 React Error Boundary：

- 捕捉 Canvas 或場景初始化錯誤。
- console 記錄完整錯誤資訊。
- WebGL 初始化失敗時顯示替代訊息，而不是空白頁面。

這對不支援 WebGL、GPU 驅動異常或企業瀏覽器停用硬體加速的環境特別重要。

## 最終驗證

- [x] TypeScript 編譯通過。
- [x] Vite 正式建置通過。
- [x] 建置不再顯示大型 chunk 警告。
- [x] 本機頁面回應 HTTP 200。
- [x] Headless Edge 可產生完整第一幀。
- [x] `InstancedMesh` 森林正常顯示。
- [x] 城堡、風車、巨型花朵、獨角獸與南瓜馬車正常顯示。
- [x] 星星沿道路排列並可收集。
- [x] 背景分頁停止連續渲染。
- [x] 自動畫質等級顯示正常。
- [x] README 已更新為 Starlight Kingdom 與 Adaptive Performance 說明。

新增預覽圖：

- `D:\VibeCoding\Designs\mountain-coaster\preview-fairytale.png`
- `D:\VibeCoding\Designs\mountain-coaster\preview-fairytale-optimized.png`
- `D:\VibeCoding\Designs\mountain-coaster\preview-adaptive-performance.png`

## 待辦狀態更新

- [x] 以 `InstancedMesh` 優化大量樹木。
- [x] 加入行動裝置效能等級與陰影開關。
- [x] 頁面切到背景時暫停連續動畫。
- [x] FPS 過低時自動降低畫質。
- [x] 拆分 JavaScript bundle，改善首次載入與快取。
- [x] 加入童話角色及移動／旋轉元件提高場景生命力。
- [x] 加入沿路星星收集玩法。
- [ ] 增加音效、環境音與馬車輪聲。
- [ ] 將場景與 UI 從單一 `App.tsx` 拆分為獨立模組。
- [ ] 增加明顯爬坡、俯衝、橋梁或空中道路。
- [ ] 加入鍵盤與觸控煞車操作。
- [ ] 進一步讓蘑菇、水晶及道路標線使用實例化渲染。

## 更新後結論

這個專案已由「可愛體素地圖原型」演進成具備完整世界觀、收集玩法與公開部署效能策略的瀏覽器 3D 作品。後續優化的重點不只是降低畫質，而是依裝置能力分配成本、減少 draw calls、避免不必要的即時燈光與陰影，以及確保背景分頁、Headless 瀏覽器和 Vercel 預覽環境都能得到可靠結果。

目前版本已適合推送至 GitHub，並以 Vercel 作為公開作品展示。

---

## 2026-07-06 場景視覺與動效改造

使用者反映場景「有點醜、動效不夠」，本階段針對光照、地面層次與全場景動效做一輪改造（commit `1fc63c5`）。

> [!success] 本階段完成項目
> 光照對比重做、草地層次、遠景山丘、8 種新動效、星星收集爆裂特效、UI 微動效，全部通過 Playwright 渲染驗證。

### 視覺改進

- 光照重做：半球光強度由 2.3 降為 1.8 拉出對比，主方向光改暖色 `#fff0d0` 並升為 3.1，新增一盞冷色補光 `#b7d8ff` 由反方向打入，物件立體感明顯提升。
- 地面由單一素色改為草綠 `#ddedbd`，疊加 12 塊深淺草叢色塊與 46 朵 `InstancedMesh` 小花。
- 地圖外圍新增 8 座壓扁的低多邊形遠景山丘，落在霧區內自然柔化，地平線不再空蕩。
- 星星加半透明光暈外殼；道路兩側發光邊線改為共用材質，`emissiveIntensity` 隨時間呼吸脈動。

### 新增動效

| 元素 | 動效 |
|---|---|
| 天空 | 6 朵程序化雲以不同速度飄移，越界循環 |
| 蝴蝶 | 5 隻繞圈飛行、翅膀 13Hz 拍動、高度波浪起伏 |
| 城堡 | 四面旗幟以 sine 波飄動（旗桿為軸心） |
| 獨角獸 | 身體呼吸縮放 + 輕微點頭 |
| 巨型花朵 | 花頭隨風搖曳 |
| 池塘 | 兩圈白色漣漪由內向外擴散淡出 |
| 南瓜馬車 | 過彎傾斜（前瞻切線叉積算轉向 + lerp 平滑）、行駛彈跳、`Sparkles` 魔法粒子尾跡 |
| 星星收集 | 線框八面體爆裂 + 水平擴散光環，0.55 秒生命週期 |
| 鏡頭 | 行駛中地圖視角以 `autoRotate` 緩慢環繞 |
| HUD | 分數彈跳（key 觸發 CSS 動畫）、星星徽章呼吸光暈，均支援 `prefers-reduced-motion` |

### 關鍵實作備忘

- 馬車傾斜用 `rotation.order = 'YXZ'`，讓 roll 疊加在 yaw 之後成為「相對行進方向」的側傾。
- 轉向量由目前切線與前方 1.5% 進度處切線的叉積 y 分量計算，clamp ±0.3 rad。
- 收集爆裂特效由 `StarTrail` 內部 state 管理生成與回收，不污染全域遊戲狀態。

### 踩坑記錄

#### [2026-07-06] 遠景山丘比例失控變成巨大灰球
- **問題**：第一版遠景山丘（半徑 6–9 的球體）放在地圖邊緣 z≈-36，從預設地圖視角看變成佔滿畫面上緣的巨大灰球，比改造前更醜。
- **根因**：只憑座標數字推斷比例，沒有先從實際鏡頭視角驗證；球體未壓扁，讀起來是「球」不是「丘」。
- **解法**：`scale=[1.25, .55, 1]` 壓扁、整組推遠到 z≈-50 / x≈±55、下沉到 y=-3.5，讓霧（72–128）自然柔化。
- **預防**：新增遠景/大型物件後，一律先截圖再調參，不要盲改兩輪以上。

#### [2026-07-06] Node ESM 腳本吃不到全域 playwright
- **問題**：驗證腳本 `import 'playwright'` 找不到模組，設 `NODE_PATH` 也無效。
- **根因**：Node 的 ESM resolver 不理會 `NODE_PATH`（只有 CJS 認）。
- **解法**：直接用絕對路徑 import：`import { chromium } from 'file:///C:/Users/tingy/AppData/Roaming/npm/node_modules/playwright/index.mjs'`。

#### [2026-07-06] Headless 驗證時畫質自動降到 LOW
- **問題**：Playwright headless 截圖過程中 `PerformanceGuard` 由 HIGH 一路降到 LOW。
- **根因**：headless Chromium 用 SwiftShader 軟體渲染，FPS 天生低於 42 門檻，是自適應機制的預期行為，不是效能回歸。
- **注意**：實機 GPU 的效能結論不能從 headless 推斷；若實機也降級，候選方案是把雲朵/蝴蝶數量納入 quality 分級。

### 驗證紀錄

- [x] `tsc -b --noEmit` 通過。
- [x] `vite build` 通過（App chunk 26.5 kB）。
- [x] Playwright 截圖：地圖視角、行駛中、Chase 視角三張，場景元素齊全。
- [x] 行駛中相隔 1.2 秒兩幀 pixel diff 顯著非零，證實動畫實際在動。
- [x] Console 零錯誤。

新增預覽圖：

- `D:\VibeCoding\mountain-coaster\preview-improved-map.png`
- `D:\VibeCoding\mountain-coaster\preview-improved-chase.png`

### 待辦狀態更新

- [x] 加入雲朵、蝴蝶等環境動效提高場景生命力。
- [x] 星星收集回饋特效。
- [ ] 雲朵/蝴蝶數量納入 quality 分級（若實機出現降級再做）。
