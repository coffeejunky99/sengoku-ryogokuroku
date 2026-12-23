// AK map standalone demo (12/27 playtest fallback). Not wired into the game UI;
// CJ integration replaces this entry. Map display only — no game rules/state.
import Phaser from "phaser";

import stage1 from "./assets/castle_stage_1.svg?url";
import stage2 from "./assets/castle_stage_2.svg?url";
import stage3 from "./assets/castle_stage_3.svg?url";
import stage4 from "./assets/castle_stage_4.svg?url";
import stage5 from "./assets/castle_stage_5.svg?url";
import mapJson from "./data/tile-map.v3.json";
import { validateTileMap, type TileMapData } from "./tile-map";
import { TileMapRenderer } from "./TileMapRenderer";

const data = mapJson as unknown as TileMapData;
const errors = validateTileMap(data);
const panel = document.getElementById("panel");
if (!panel) throw new Error("panel element missing");
const show = (html: string) => { panel.innerHTML = html; };
// Surface boot failures in the panel so a playtester never faces a silent blank canvas.
window.addEventListener("error", (e) => {
  show(`<b>起動エラー</b><br>${e.message}<br>再読み込みしても直らない場合は、この文面をそのまま報告してください。`);
});
if (errors.length) show(`<b>マップデータ検証エラー</b><br>${errors.join("<br>")}`);
else show("<b>戦国領国録 マップ試遊デモ</b><br>ドラッグで移動、ホイール／ピンチ／右上ボタンで拡大縮小、城をタップで情報表示。");

class MapDemoScene extends Phaser.Scene {
  private mapRenderer: TileMapRenderer | undefined;
  constructor() { super("map-demo"); }
  preload(): void {
    [stage1, stage2, stage3, stage4, stage5].forEach((url, i) =>
      this.load.svg(`castle_stage_${String(i + 1)}`, url, { width: 100, height: 100 }));
  }
  create(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, data.logicalWidth, data.logicalHeight);
    cam.setBackgroundColor("#1d4e6b");
    const fit = Math.min(this.scale.width / data.logicalWidth, this.scale.height / data.logicalHeight);
    cam.setZoom(fit);
    cam.centerOn(data.logicalWidth / 2, data.logicalHeight / 2);

    this.mapRenderer = new TileMapRenderer(this, (id) => {
      const c = data.castles.find((x) => x.id === id);
      if (!c) return;
      const clan = data.clans.find((x) => x.id === c.initialOwnerClanId);
      show(`<b>${c.name}</b>（${c.region}）<br>勢力：${clan?.name ?? c.initialOwnerClanId}／城段階：${String(c.castleStage)}` +
        (c.lat && c.lon ? `<br>史実所在地：${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}` : ""));
    });
    this.mapRenderer.draw(data, { zoom: fit, territory: "prototype" });
    const w = window as unknown as { __mapDemoReady?: boolean; __mapDemoZoom?: number };
    w.__mapDemoReady = true;
    w.__mapDemoZoom = cam.zoom;

    const applyZoom = (z: number, anchor?: Phaser.Input.Pointer) => {
      const clamped = Phaser.Math.Clamp(z, fit * 0.8, 3);
      if (anchor) {
        const before = cam.getWorldPoint(anchor.x, anchor.y);
        cam.setZoom(clamped);
        const after = cam.getWorldPoint(anchor.x, anchor.y);
        cam.scrollX += before.x - after.x;
        cam.scrollY += before.y - after.y;
      } else cam.setZoom(clamped);
      this.mapRenderer?.setZoom(cam.zoom);
      (window as unknown as { __mapDemoZoom?: number }).__mapDemoZoom = cam.zoom;
    };
    // On-screen zoom buttons: playtest must work even without wheel/pinch.
    const bindZoom = (id: string, fn: () => void) =>
      document.getElementById(id)?.addEventListener("click", fn);
    bindZoom("zoom-in", () => { applyZoom(cam.zoom * 1.4); });
    bindZoom("zoom-out", () => { applyZoom(cam.zoom / 1.4); });
    bindZoom("zoom-reset", () => {
      applyZoom(fit);
      cam.centerOn(data.logicalWidth / 2, data.logicalHeight / 2);
    });

    let dragging: Phaser.Input.Pointer | undefined;
    let pinchDist = 0;
    this.input.addPointer(1);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => { dragging = p; });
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
        cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
        cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
      }
    });
    this.input.on("wheel", (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) =>
      { applyZoom(cam.zoom * (dy > 0 ? 0.9 : 1.1), p); });
    this.scale.on("resize", () => { this.mapRenderer?.setZoom(cam.zoom); });
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#1d4e6b",
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene: [MapDemoScene],
});
