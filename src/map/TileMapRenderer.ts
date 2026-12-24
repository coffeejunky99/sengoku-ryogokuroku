import Phaser from "phaser";

import { ROAD_COLOR, TERRAIN_COLORS, castleLabelSide, computeTerritoryPrototype, computePostTownDecor, computeTownDecor, lodForZoom, pickCastleAt, selectionRingScale, SELECTION_RING_RADIUS, TapTracker, territoryStyleForLod, type CastleStage, type ClanView, type LodLevel, type TerrainCode, type TerritoryTile, type TileMapData } from "./tile-map";
export { lodForZoom, territoryStyleForLod, type LodLevel };

/** Rendering only. No game state/rules. Castle tap emits via callback; drag/pinch handled by caller camera.
 *  Tap-vs-drag guard: pointerup only selects if moved < TAP_SLOP_PX (mobile mis-tap prevention).
 *  LOD by camera zoom (call setZoom on camera change):
 *    wide  (<0.45): flat terrain, road band, flag+kamon, all castle labels (counter-scaled,
 *                  close neighbours split above/below), no castle image
 *    mid   (0.45-0.9): terrain decor, castle image small, all labels
 *    close (>0.9): full decor, castle image large (stage), label + clan name, bridge marks on river roads,
 *                  castle-town houses around each castle (count follows stage; visual only)
 *  Post-town inns beside roads show at mid+close (visual only, not historical stations).
 *  Redraw-safe: draw() destroys the previous root; destroy() releases everything. */
export const TAP_SLOP_PX = 12;
/** Hit size in logical px so the on-screen target stays >=48px at any zoom. */
export const hitSizeForZoom = (zoom: number): number => Math.max(84, Math.ceil(48 / Math.max(zoom, 0.05)));

interface CastleNode {
  id: string; container: Phaser.GameObjects.Container; marker: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image; flag: Phaser.GameObjects.Graphics; ring: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text; clanLabel: Phaser.GameObjects.Text; isCapital: boolean;
}
export interface DrawOptions {
  debugRoutes?: boolean; zoom?: number;
  /** Clan territory tint (view DTO from CJ), or "prototype" for the nearest-castle visual
   *  prototype in tile-map.ts. Omit for no tint. Prototype is NOT game territory rules. */
  territory?: TerritoryTile[] | "prototype";
  /** Castle-town houses at close LOD (default true). Visual only, not game state. */
  townDecor?: boolean;
  /** Post-town inns beside roads at mid/close LOD (default true). Visual only. */
  postTownDecor?: boolean;
}

export class TileMapRenderer {
  private root: Phaser.GameObjects.Container | undefined;
  private territoryG: Phaser.GameObjects.Graphics | undefined;
  private townG: Phaser.GameObjects.Graphics | undefined;
  private postG: Phaser.GameObjects.Graphics | undefined;
  private stages = new Map<string, CastleStage>();
  private territoryTiles: TerritoryTile[] | undefined;
  private paintedLod: LodLevel | undefined;
  private data: TileMapData | undefined;
  private nodes: CastleNode[] = [];
  private clans = new Map<string, ClanView>();
  private owners = new Map<string, string>();
  private zoom = 1;
  private selectedId: string | undefined;
  /** Scene-level tap tracking (see TapTracker): container hit delivery
   *  drops the second touch tap at small fit zoom (CJ 2026-12-25 07:15),
   *  so selection resolves from scene pointer events + nearest castle. */
  private tapTracker = new TapTracker();
  private sceneTapDown: ((p: Phaser.Input.Pointer) => void) | undefined;
  private sceneTapUp: ((p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => void) | undefined;
  /** Hit size last applied via setInteractive; re-applying on every
   *  selection/LOD pass recreates Phaser input state for all castles. */
  private appliedHit: number | undefined;
  constructor(private scene: Phaser.Scene, private onCastle: (id: string) => void) {}

  draw(data: TileMapData, opts: DrawOptions = {}): void {
    this.destroy();
    if (opts.zoom) this.zoom = opts.zoom;
    const lod = lodForZoom(this.zoom);
    this.data = data;
    this.clans = new Map(data.clans.map(c => [c.id, c]));
    this.owners = new Map(data.castles.map(c => [c.id, c.initialOwnerClanId]));
    this.stages = new Map(data.castles.map(c => [c.id, c.castleStage]));
    const root = this.scene.add.container(0, 0).setDepth(0);
    this.root = root;

    const g = this.scene.add.graphics();
    data.terrainRows.forEach((row, y) => { Array.from(row).forEach((code, x) => {
      g.fillStyle(TERRAIN_COLORS[code as TerrainCode], 1);
      g.fillRect(x * data.tileSize, y * data.tileSize, data.tileSize, data.tileSize);
      if (lod !== "wide") this.decorate(g, code as TerrainCode, x * data.tileSize, y * data.tileSize, data.tileSize);
    }); });
    root.add(g);

    // Territory tint above terrain, below roads/castles so flags and roads stay readable.
    this.territoryG = this.scene.add.graphics();
    root.add(this.territoryG);
    if (opts.territory) this.setTerritory(opts.territory);

    // Road as a full-tile rounded band (v1 preview look), centred on the tile — not dots.
    const road = this.scene.add.graphics();
    const s = data.tileSize, inset = Math.max(1, s * 0.08);
    road.fillStyle(ROAD_COLOR, 0.95);
    for (const [x, y] of data.roadTiles)
      road.fillRoundedRect(x * s + inset, y * s + inset, s - inset * 2, s - inset * 2, s * 0.3);
    if (lod === "close") { // bridge planks where the road crosses a river tile
      road.lineStyle(2, 0x8a6a3b, 0.9);
      for (const [x, y] of data.roadTiles)
        if (data.terrainRows[y]?.[x] === "R") road.lineBetween(x * s + 2, y * s + s / 2, (x + 1) * s - 2, y * s + s / 2);
    }
    root.add(road);

    // Castle-town houses above roads, below castle markers; close LOD only (applyLod toggles).
    this.townG = this.scene.add.graphics();
    root.add(this.townG);
    if (opts.townDecor !== false) this.paintTown();
    // Post-town inns above roads, below castle markers; mid/close only (applyLod toggles).
    this.postG = this.scene.add.graphics();
    root.add(this.postG);
    if (opts.postTownDecor !== false) this.paintPostTowns();

    if (opts.debugRoutes) { // straight castle-to-castle lines are debug-only; they cross sea/mountains
      const byId = new Map(data.castles.map(c => [c.id, c]));
      const routes = this.scene.add.graphics();
      routes.lineStyle(3, 0xff00ff, 0.7);
      for (const r of data.routes) {
        const a = byId.get(r.fromCastleId), b = byId.get(r.toCastleId);
        if (a && b) routes.lineBetween(a.position.x, a.position.y, b.position.x, b.position.y);
      }
      root.add(routes);
    }

    const capitals = new Set(data.clans.map(c => c.capitalCastleId));
    for (const c of data.castles) {
      const cont = this.scene.add.container(c.position.x, c.position.y);
      const marker = this.scene.add.container(0, 0);
      const ring = this.scene.add.graphics();
      // Gold double ring + corner ticks: selection must read by shape, not colour alone.
      ring.lineStyle(5, 0xffd23f, 1).strokeCircle(0, 0, SELECTION_RING_RADIUS);
      ring.lineStyle(2, 0x5a3a00, 0.9).strokeCircle(0, 0, SELECTION_RING_RADIUS + 4);
      ring.setVisible(false);
      const image = this.scene.add.image(0, 0, `castle_stage_${String(c.castleStage)}`);
      const flag = this.scene.add.graphics();
      // Close neighbours split labels above/below so names stay readable wide.
      const side = castleLabelSide(data.castles, c.id);
      const label = this.scene.add.text(0, side === "above" ? -34 : 34, c.name,
        { fontSize: "22px", color: "#ffffff", fontStyle: capitals.has(c.id) ? "bold" : "normal",
          backgroundColor: "rgba(0,0,0,0.78)", padding: { x: 5, y: 2 } })
        .setOrigin(0.5, side === "above" ? 1 : 0);
      const clanLabel = this.scene.add.text(0, side === "above" ? -62 : 62, "", { fontSize: "16px", color: "#ffffff",
        backgroundColor: "rgba(0,0,0,0.55)", padding: { x: 4, y: 1 } })
        .setOrigin(0.5, side === "above" ? 1 : 0);
      marker.add([ring, image, flag, label, clanLabel]);
      cont.add(marker);
      root.add(cont);
      const node: CastleNode = { id: c.id, container: cont, marker, image, flag, ring, label, clanLabel,
        isCapital: capitals.has(c.id) };
      this.nodes.push(node);
      this.paintFlag(node);
    }
    // Castle selection from scene-level pointer events, NOT container hit
    // squares: CJ 2026-12-25 07:15 diagnostics showed scene down/up arrive
    // with correct coordinates while the castle container's own down/up
    // never fire for the second touch tap at 568x320 fit zoom (mouse OK).
    // Phaser hears window-level events, so HTML overlay controls are
    // excluded by the canvas-target check (CJ repro 2026-12-24: legend
    // click re-selected Kasugayama). If Phaser UI objects (not castles)
    // are under the release point, the tap belongs to them, not the map.
    const onCanvas = (p: Phaser.Input.Pointer) => p.event.target === this.scene.game.canvas;
    const castleContainers = new Set<Phaser.GameObjects.GameObject>(this.nodes.map(n => n.container));
    this.sceneTapDown = (p) => { this.tapTracker.pointerDown(p.id, p.x, p.y, onCanvas(p)); };
    this.sceneTapUp = (p, over) => {
      if (!this.tapTracker.pointerUp(p.id, p.x, p.y, onCanvas(p), TAP_SLOP_PX)) return;
      if (over.length > 0 && !over.some(o => castleContainers.has(o))) return;
      // Nearest castle to the tap wins (wide-zoom targets overlap:
      // Kaizu vs Katsurao centres are ~14 screen px apart at 568x320).
      const world = this.scene.cameras.main.getWorldPoint(p.x, p.y);
      const picked = pickCastleAt(data.castles, world.x, world.y, hitSizeForZoom(this.zoom) / 2);
      if (picked) { this.setSelected(picked); this.onCastle(picked); }
    };
    this.scene.input.on("pointerdown", this.sceneTapDown);
    this.scene.input.on("pointerup", this.sceneTapUp);
    this.applyLod();
  }

  /** Call when the camera zoom changes; adjusts LOD, marker scale and hit areas. */
  setZoom(zoom: number): void { this.zoom = zoom; this.applyLod(); }

  /** Highlight one castle (gold ring) or clear with undefined. Presentation
   *  only; authoritative selection state stays with the caller (CJ/Zustand).
   *  Tapping a castle selects it visually before onCastle fires. */
  setSelected(castleId: string | undefined): void {
    this.selectedId = castleId;
    this.applyLod();
  }
  getSelected(): string | undefined { return this.selectedId; }

  /** Owner change without full redraw: repaint flag/kamon only. Territory tint is NOT
   *  auto-updated; call setTerritory() with CJ's DTO (or "prototype") after owner changes. */
  setOwner(castleId: string, clanId: string): void {
    this.owners.set(castleId, clanId);
    const node = this.nodes.find(n => n.id === castleId);
    if (node) { this.paintFlag(node); this.applyLod(); }
  }

  /** Replace the territory tint layer only (e.g. after ownership changes). */
  setTerritory(tiles: TerritoryTile[] | "prototype"): void {
    if (!this.data) return;
    this.territoryTiles = tiles === "prototype" ? computeTerritoryPrototype(this.data, this.owners) : tiles;
    this.paintTerritory(this.territoryTiles);
  }

  /** Castle upgrade/downgrade without full redraw: swap that castle's stage texture only. */
  setStage(castleId: string, stage: CastleStage): void {
    const node = this.nodes.find(n => n.id === castleId);
    if (node && stage >= 1 && stage <= 5) {
      node.image.setTexture(`castle_stage_${String(stage)}`);
      this.stages.set(castleId, stage);
      this.paintTown(); // town size follows stage
      this.applyLod();
    }
  }

  destroy(): void {
    if (this.sceneTapDown) this.scene.input.off("pointerdown", this.sceneTapDown);
    if (this.sceneTapUp) this.scene.input.off("pointerup", this.sceneTapUp);
    this.sceneTapDown = undefined;
    this.sceneTapUp = undefined;
    this.tapTracker.reset();
    this.appliedHit = undefined;
    this.root?.destroy(true);
    this.root = undefined;
    this.territoryG = undefined;
    this.townG = undefined;
    this.postG = undefined;
    this.stages = new Map();
    this.territoryTiles = undefined;
    this.paintedLod = undefined;
    this.data = undefined;
    this.nodes = [];
    this.selectedId = undefined;
  }

  private applyLod(): void {
    const lod = lodForZoom(this.zoom);
    this.townG?.setVisible(lod === "close");
    this.postG?.setVisible(lod !== "wide");
    // Repaint territory only when the LOD band changes, not on every zoom tick.
    if (this.territoryTiles && this.paintedLod !== lod) this.paintTerritory(this.territoryTiles);
    const hit = hitSizeForZoom(this.zoom);
    // Keep flags/labels readable when zoomed out, capped so neighbours don't collide.
    const markerScale = lod === "wide" ? Phaser.Math.Clamp(0.5 / this.zoom, 1, 2.2) : 1;
    for (const n of this.nodes) {
      n.marker.setScale(markerScale);
      n.ring.setVisible(n.id === this.selectedId);
      n.ring.setScale(selectionRingScale(this.zoom, markerScale));
      n.image.setVisible(lod !== "wide").setDisplaySize(lod === "close" ? 72 : 48, lod === "close" ? 72 : 48);
      // All castle names stay visible wide (12/27 acceptance: grasp all 10
      // castles + names on one screen); counter-scale so the on-screen font
      // stays ~13px instead of shrinking with the camera.
      n.label.setVisible(true);
      n.label.setScale(lod === "wide"
        ? Phaser.Math.Clamp(13 / (22 * markerScale * Math.max(this.zoom, 0.05)), 1, 2.5) : 1);
      n.clanLabel.setVisible(lod === "close");
      n.clanLabel.setText(this.clans.get(this.owners.get(n.id) ?? "")?.name ?? "");
    }
    // Containers stay interactive only for the hand cursor and the
    // scene-tap UI exclusion check; selection itself is scene-level.
    // Re-apply only when the hit size actually changes: setSelected()
    // runs applyLod() after every tap, and recreating every castle's
    // Phaser input state there is the suspected trigger for the dropped
    // second touch tap (CJ 2026-12-25 07:15, root cause unproven).
    if (this.appliedHit !== hit) {
      this.appliedHit = hit;
      for (const n of this.nodes) {
        n.container.setSize(hit, hit);
        n.container.setInteractive({
          hitArea: new Phaser.Geom.Rectangle(-hit / 2, -hit / 2, hit, hit),
          hitAreaCallback: (hitArea: Phaser.Geom.Rectangle, x: number, y: number) => Phaser.Geom.Rectangle.Contains(hitArea, x, y), useHandCursor: true,
        });
      }
    }
  }

  /** Post-town inn: wider dark roof + noren sign, distinct from castle-town houses. */
  private paintPostTowns(): void {
    const g = this.postG, d = this.data;
    if (!g || !d) return;
    g.clear();
    const s = d.tileSize, roofs = [0x4a3a5a, 0x6b3a2a, 0x2f4a4a];
    for (const h of computePostTownDecor(d)) {
      const x = h.x * s, y = h.y * s, w = s * 0.86, hx = x + (s - w) / 2, hy = y + s * 0.46;
      g.fillStyle(0xf7ecd2, 1).fillRect(hx, hy, w, s * 0.38);
      g.fillStyle(roofs[h.variant] ?? 0x8a5a2b, 1)
        .fillTriangle(x + s / 2, y + s * 0.08, hx - s * 0.10, hy + s * 0.05, hx + w + s * 0.10, hy + s * 0.05);
      g.fillStyle(0x8a2a2a, 1).fillRect(x + s / 2 - s * 0.14, hy + s * 0.06, s * 0.28, s * 0.20); // noren
      g.lineStyle(1.5, 0x5a4028, 1).lineBetween(x + s * 0.88, y + s * 0.30, x + s * 0.88, y + s * 0.84); // sign post
    }
  }

  /** Small houses (cream wall + roof) on the tiles computeTownDecor picked. */
  private paintTown(): void {
    const g = this.townG, d = this.data;
    if (!g || !d) return;
    g.clear();
    const s = d.tileSize, roofs = [0x8a5a2b, 0x5b6b7a, 0xa03c2a];
    for (const h of computeTownDecor(d, this.stages)) {
      const x = h.x * s, y = h.y * s, w = s * 0.72, hx = x + (s - w) / 2, hy = y + s * 0.42;
      g.fillStyle(0xf3e5c3, 1).fillRect(hx, hy, w, s * 0.42);
      g.fillStyle(roofs[h.variant] ?? 0x8a5a2b, 1)
        .fillTriangle(x + s / 2, y + s * 0.10, hx - s * 0.08, hy + s * 0.04, hx + w + s * 0.08, hy + s * 0.04);
      g.fillStyle(0x5a4028, 1).fillRect(x + s / 2 - 1.5, hy + s * 0.18, 3, s * 0.24);
    }
  }

  /** Translucent clan-colour fill + stronger border where a neighbour tile differs. */
  private paintTerritory(tiles: TerritoryTile[]): void {
    const g = this.territoryG, d = this.data;
    if (!g || !d) return;
    g.clear();
    this.paintedLod = lodForZoom(this.zoom);
    const style = territoryStyleForLod(this.paintedLod);
    const s = d.tileSize;
    const byKey = new Map(tiles.map(t => [`${String(t.x)},${String(t.y)}`, t.clanId]));
    for (const t of tiles) {
      const clan = this.clans.get(t.clanId);
      if (!clan) continue;
      const color = Phaser.Display.Color.HexStringToColor(clan.color).color;
      g.fillStyle(color, style.fillAlpha).fillRect(t.x * s, t.y * s, s, s);
    }
    for (const t of tiles) {
      const clan = this.clans.get(t.clanId);
      if (!clan) continue;
      const color = Phaser.Display.Color.HexStringToColor(clan.color).color;
      g.lineStyle(style.borderWidth, color, style.borderAlpha);
      const x = t.x * s, y = t.y * s;
      if (byKey.get(`${String(t.x)},${String(t.y - 1)}`) !== t.clanId) g.lineBetween(x, y, x + s, y);
      if (byKey.get(`${String(t.x)},${String(t.y + 1)}`) !== t.clanId) g.lineBetween(x, y + s, x + s, y + s);
      if (byKey.get(`${String(t.x - 1)},${String(t.y)}`) !== t.clanId) g.lineBetween(x, y, x, y + s);
      if (byKey.get(`${String(t.x + 1)},${String(t.y)}`) !== t.clanId) g.lineBetween(x + s, y, x + s, y + s);
    }
  }

  /** Flag pole + clan-colour flag + simplified original kamon glyph (white). */
  private paintFlag(n: CastleNode): void {
    const clan = this.clans.get(this.owners.get(n.id) ?? "");
    const color = Phaser.Display.Color.HexStringToColor(clan?.color ?? "#666666").color;
    const g = n.flag;
    g.clear();
    g.lineStyle(2, 0x282828, 1).lineBetween(14, -30, 14, 12); // pole
    g.fillStyle(color, 1).fillRect(15, -30, 26, 17);
    g.lineStyle(1.5, 0x222222, 1).strokeRect(15, -30, 26, 17);
    const cx = 28, cy = -21.5, r = 6; // kamon centre/radius inside flag
    g.lineStyle(1.6, 0xffffff, 1);
    switch (clan?.identificationSymbol) {
      case "武田菱": // four lozenges
        for (const [dx, dy] of [[0, -r / 2], [-r / 2, 0], [r / 2, 0], [0, r / 2]] as const)
          g.strokePoints([
            new Phaser.Math.Vector2(cx + dx, cy + dy - r / 2), new Phaser.Math.Vector2(cx + dx + r / 2, cy + dy),
            new Phaser.Math.Vector2(cx + dx, cy + dy + r / 2), new Phaser.Math.Vector2(cx + dx - r / 2, cy + dy)], true);
        break;
      case "竹に雀": // bamboo stalks + sparrow dot
        for (const dx of [-r / 2, 0, r / 2]) g.lineBetween(cx + dx, cy - r, cx + dx, cy + r);
        g.fillStyle(0xffffff, 1).fillCircle(cx, cy, 2);
        break;
      case "三つ鱗": // three triangles
        for (const [dx, dy] of [[0, -r / 2], [-r / 2, r / 2], [r / 2, r / 2]] as const)
          g.strokeTriangle(cx + dx, cy + dy - r / 2, cx + dx - r / 2, cy + dy + r / 2, cx + dx + r / 2, cy + dy + r / 2);
        break;
      default: // 丸印 / unknown clan symbol: plain circle (kokujin assignment unconfirmed, CJ to decide)
        g.strokeCircle(cx, cy, r * 0.8);
    }
  }

  private decorate(g: Phaser.GameObjects.Graphics, code: TerrainCode, x: number, y: number, s: number): void {
    const cx = x + s / 2, cy = y + s / 2;
    if (code === "M") { // tree-covered ridge, v1 preview style
      g.fillStyle(0x44551e, 1); g.fillTriangle(cx, y + 2, x + 2, y + s - 2, x + s - 2, y + s - 2);
      g.fillStyle(0x7fae3f, 1); g.fillTriangle(cx, y + 5, cx - 4, y + s - 4, cx + 4, y + s - 4);
    }
    if (code === "F") { g.fillStyle(0x2f6b1e, 1); g.fillCircle(cx, cy - 2, s * 0.32); g.fillRect(cx - 1, cy + 2, 2, 5); }
    if (code === "S" || code === "L" || code === "R") { // wave arcs
      g.lineStyle(1.5, 0x8ccdf0, 0.85);
      g.beginPath(); g.arc(cx, cy + 2, s * 0.3, Math.PI, 0, false); g.strokePath();
    }
  }
}
