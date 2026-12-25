// AK map standalone demo (12/27 playtest fallback). Not wired into the game UI;
// CJ integration replaces this entry. Map display only — no game rules/state.
import Phaser from "phaser";

import stage1 from "./assets/castle_stage_1.svg?url&no-inline";
import stage2 from "./assets/castle_stage_2.svg?url&no-inline";
import stage3 from "./assets/castle_stage_3.svg?url&no-inline";
import stage4 from "./assets/castle_stage_4.svg?url&no-inline";
import stage5 from "./assets/castle_stage_5.svg?url&no-inline";
import { centredCameraBounds } from "./camera-bounds";
import mapJson from "./data/tile-map.v3.json";
import { clanLegendEntries, terrainLegendEntries, validateTileMap, type LegendEntry, type TileMapData } from "./tile-map";
import { TileMapRenderer } from "./TileMapRenderer";

const data = mapJson as unknown as TileMapData;
const errors = validateTileMap(data);
const panel = document.getElementById("panel");
if (!panel) throw new Error("panel element missing");
const show = (html: string) => { panel.innerHTML = html; };
// Publish the panel's measured height so the legend's max-height always
// clears it (initial guidance vs castle info vs larger text / safe-area).
const publishPanelReserve = () => {
  const reserve = panel.offsetHeight + 12 + 8; // bottom margin + gap
  document.documentElement.style.setProperty("--panel-reserve", `${String(reserve)}px`);
};
publishPanelReserve();
if (typeof ResizeObserver !== "undefined") new ResizeObserver(publishPanelReserve).observe(panel);
// Surface boot failures in the panel so a playtester never faces a silent blank canvas.
window.addEventListener("error", (e) => {
  show(`<b>起動エラー</b><br>${e.message}<br>再読み込みしても直らない場合は、この文面をそのまま報告してください。`);
});
if (errors.length) show(`<b>マップデータ検証エラー</b><br>${errors.join("<br>")}`);
else show("<b>戦国領国録 マップ試遊デモ</b>（横画面基本）<br>ドラッグで移動、ホイール／ピンチ／右上ボタンで拡大縮小、城をタップで情報表示。左上「凡例」で地形・勢力の色を確認できます。");

// Legend (fallback parity with CJ integrated build): built from the same
// palette/DTO the renderer draws, closed by default so it never covers castles.
const legendEl = document.getElementById("legend");
const legendToggle = document.getElementById("legend-toggle");
if (legendEl && legendToggle) {
  const section = (title: string, entries: LegendEntry[]) => {
    const h = document.createElement("h2"); h.textContent = title; legendEl.append(h);
    const ul = document.createElement("ul");
    for (const e of entries) {
      const li = document.createElement("li");
      const sw = document.createElement("span");
      sw.className = "swatch"; sw.style.background = e.colorCss;
      li.append(sw, document.createTextNode(e.note ? `${e.label}（${e.note}）` : e.label));
      ul.append(li);
    }
    legendEl.append(ul);
  };
  section("地形", terrainLegendEntries());
  section("勢力（旗・領地色面）", clanLegendEntries(data));
  const foot = document.createElement("p");
  foot.className = "note";
  // Source links are optional reading (CJ 2026-12-24 18:15 provenance
  // check); nothing is fetched unless the playtester taps a link.
  const sourceLink = (label: string, href: string) => {
    const a = document.createElement("a");
    a.textContent = label;
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  };
  foot.append(
    "領地色面は最寄り城による試作表示です。海岸線：",
    sourceLink("Natural Earth", "https://www.naturalearthdata.com/about/terms-of-use/"),
    "（パブリックドメイン）、標高：",
    sourceLink("国土地理院 標高タイル", "https://maps.gsi.go.jp/development/ichiran.html"),
    "を編集・加工。城座標・生成由来は src/map/data/castles-real-coords.md。",
  );
  legendEl.append(foot);
  const setLegendOpen = (open: boolean) => {
    legendEl.classList.toggle("open", open);
    document.body.classList.toggle("legend-open", open);
    legendToggle.setAttribute("aria-expanded", String(open));
  };
  legendToggle.addEventListener("click", () => {
    setLegendOpen(!legendEl.classList.contains("open"));
  });
  // Keyboard parity with the CJ integrated build: Escape closes the legend
  // and returns focus to its toggle; map selection/camera are untouched.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.repeat || !legendEl.classList.contains("open")) return;
    setLegendOpen(false);
    legendToggle.focus();
  });
}

class MapDemoScene extends Phaser.Scene {
  private mapRenderer: TileMapRenderer | undefined;
  constructor() { super("map-demo"); }
  preload(): void {
    // Castle art is decoration over flags/names/selection: if an SVG fails
    // to load, say so in the panel and keep the map usable instead of
    // leaving a silent missing texture (parity with CJ integrated build).
    let warned = false;
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      if (warned || errors.length || !file.key.startsWith("castle_stage_")) return;
      warned = true;
      show("<b>城画像の一部を読み込めませんでした</b><br>旗・城名・城タップはそのまま使えます。再読み込みしても直らない場合は、この文面をそのまま報告してください。");
    });
    [stage1, stage2, stage3, stage4, stage5].forEach((url, i) =>
      this.load.svg(`castle_stage_${String(i + 1)}`, url, { width: 100, height: 100 }));
  }
  create(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, data.logicalWidth, data.logicalHeight);
    cam.setBackgroundColor("#1d4e6b");
    // Landscape-first (user instruction 2026-12-23): fit the whole map and
    // centre it. Re-fit on resize/rotation until the player zooms/drags, so
    // the initial view is never stuck in a corner at a stale canvas size.
    let interacted = false;
    const fitZoom = () => Math.min(this.scale.width / data.logicalWidth, this.scale.height / data.logicalHeight);
    // Centre the map when the view is larger than it (CJ prototype
    // 2026-12-25): pad camera bounds equally on the larger axis only,
    // so wide screens do not leave the map stuck to the left edge.
    const updateBounds = () => {
      const b = centredCameraBounds(
        data.logicalWidth, data.logicalHeight, this.scale.width, this.scale.height, cam.zoom);
      cam.setBounds(b.x, b.y, b.width, b.height);
    };
    const fitAndCentre = () => {
      cam.setZoom(fitZoom());
      updateBounds();
      cam.centerOn(data.logicalWidth / 2, data.logicalHeight / 2);
      this.mapRenderer?.setZoom(cam.zoom);
      (window as unknown as { __mapDemoZoom?: number }).__mapDemoZoom = cam.zoom;
    };

    this.mapRenderer = new TileMapRenderer(this, (id) => {
      const c = data.castles.find((x) => x.id === id);
      if (!c) return;
      (window as unknown as { __mapDemoSelected?: string }).__mapDemoSelected = id;
      const clan = data.clans.find((x) => x.id === c.initialOwnerClanId);
      show(`<b>${c.name}</b>（${c.region}）<br>勢力：${clan?.name ?? c.initialOwnerClanId}／城段階：${String(c.castleStage)}` +
        (c.lat && c.lon ? `<br>史実所在地：${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}` : ""));
    });
    this.mapRenderer.draw(data, { zoom: fitZoom(), territory: "prototype" });
    fitAndCentre();
    const w = window as unknown as {
      __mapDemoReady?: boolean; __mapDemoZoom?: number; __mapDemoSelected?: string;
      __mapDemoCastleClientPos?: (id: string) => { x: number; y: number } | undefined;
    };
    w.__mapDemoReady = true;
    // Test hook (e2e): client coords of a castle centre for real tap checks.
    w.__mapDemoCastleClientPos = (id) => {
      const c = data.castles.find((x) => x.id === id);
      if (!c) return undefined;
      return { x: (c.position.x - cam.worldView.x) * cam.zoom, y: (c.position.y - cam.worldView.y) * cam.zoom };
    };

    const applyZoom = (z: number, anchor?: Phaser.Input.Pointer) => {
      interacted = true;
      const clamped = Phaser.Math.Clamp(z, fitZoom() * 0.8, 3);
      if (anchor) {
        const before = cam.getWorldPoint(anchor.x, anchor.y);
        cam.setZoom(clamped);
        updateBounds();
        const after = cam.getWorldPoint(anchor.x, anchor.y);
        cam.scrollX += before.x - after.x;
        cam.scrollY += before.y - after.y;
      } else { cam.setZoom(clamped); updateBounds(); }
      this.mapRenderer?.setZoom(cam.zoom);
      (window as unknown as { __mapDemoZoom?: number }).__mapDemoZoom = cam.zoom;
    };
    // On-screen zoom buttons: playtest must work even without wheel/pinch.
    const bindZoom = (id: string, fn: () => void) =>
      document.getElementById(id)?.addEventListener("click", fn);
    bindZoom("zoom-in", () => { applyZoom(cam.zoom * 1.4); });
    bindZoom("zoom-out", () => { applyZoom(cam.zoom / 1.4); });
    bindZoom("zoom-reset", () => { interacted = false; fitAndCentre(); });

    let dragging: Phaser.Input.Pointer | undefined;
    let pinchDist = 0;
    this.input.addPointer(1);
    // Window-level Phaser input also hears HTML overlay controls; only
    // canvas gestures drag/zoom the map (legend scroll stays legend scroll).
    const onCanvas = (p: Phaser.Input.Pointer) => p.event.target === this.game.canvas;
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => { if (onCanvas(p)) dragging = p; });
    this.input.on("pointerup", () => { dragging = undefined; pinchDist = 0; });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      const pointers = [this.input.pointer1, this.input.pointer2].filter((q) => q.isDown);
      const [p0, p1] = pointers;
      if (p0 && p1) {
        const d = Phaser.Math.Distance.BetweenPoints(p0, p1);
        if (pinchDist > 0) applyZoom(cam.zoom * (d / pinchDist), p0);
        pinchDist = d;
        return;
      }
      if (dragging === p && p.isDown) {
        interacted = true;
        cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
        cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
      }
    });
    this.input.on("wheel", (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) =>
      { if (onCanvas(p)) applyZoom(cam.zoom * (dy > 0 ? 0.9 : 1.1), p); });
    this.scale.on("resize", () => { if (!interacted) fitAndCentre(); else { updateBounds(); this.mapRenderer?.setZoom(cam.zoom); } });
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#1d4e6b",
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene: [MapDemoScene],
});
