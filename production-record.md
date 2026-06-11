---
title: Voxel Valley 過山車 3D 小遊戲製作記錄
date: 2026-06-11
updated: 2026-06-11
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
