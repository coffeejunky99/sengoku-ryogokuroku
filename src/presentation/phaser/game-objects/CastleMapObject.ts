import Phaser from 'phaser';

import type { MapRenderCastleDto } from '../../../application/dto/map-render-dto';
import type { MapPointerInput } from '../systems/MapCameraController';

const CASTLE_MARKER_RADIUS = 22;
const CASTLE_INTERACTIVE_SIZE = 48;
const CASTLE_MARKER_ALPHA = 1;
const CASTLE_SYMBOL_COLOR = '#ffffff';
const CASTLE_SYMBOL_FONT_SIZE = '12px';
const CASTLE_NAME_OFFSET_Y = CASTLE_MARKER_RADIUS + 6;
const CASTLE_NAME_FONT_SIZE = '20px';
const CASTLE_NAME_COLOR = '#f5eed8';
const CASTLE_NAME_OUTLINE = '#111812';
const CASTLE_NAME_OUTLINE_WIDTH = 4;

type CastleSelectedHandler = (
  castleId: MapRenderCastleDto['id'],
  pointer: MapPointerInput,
) => void;

function toPhaserColor(hexColor: string): number {
  return Number.parseInt(hexColor.slice(1), 16);
}

export class CastleMapObject extends Phaser.GameObjects.Container {
  private readonly castleId: MapRenderCastleDto['id'];
  private readonly marker: Phaser.GameObjects.Arc;
  private readonly symbol: Phaser.GameObjects.Text;
  private readonly nameLabel: Phaser.GameObjects.Text;

  public constructor(
    scene: Phaser.Scene,
    castle: MapRenderCastleDto,
    onCastleSelected: CastleSelectedHandler,
  ) {
    super(scene, castle.position.x, castle.position.y);

    this.castleId = castle.id;
    this.marker = new Phaser.GameObjects.Arc(
      scene,
      0,
      0,
      CASTLE_MARKER_RADIUS,
      0,
      360,
      false,
      toPhaserColor(castle.ownerColor),
      CASTLE_MARKER_ALPHA,
    );
    this.symbol = new Phaser.GameObjects.Text(scene, 0, 0, castle.ownerSymbol, {
      align: 'center',
      color: CASTLE_SYMBOL_COLOR,
      fontFamily: 'sans-serif',
      fontSize: CASTLE_SYMBOL_FONT_SIZE,
    }).setOrigin(0.5);

    // Names are presentation-only. Keep the existing interactive marker footprint.
    this.nameLabel = new Phaser.GameObjects.Text(scene, 0, CASTLE_NAME_OFFSET_Y, castle.name, {
      align: 'center',
      color: CASTLE_NAME_COLOR,
      fontFamily: 'sans-serif',
      fontSize: CASTLE_NAME_FONT_SIZE,
      stroke: CASTLE_NAME_OUTLINE,
      strokeThickness: CASTLE_NAME_OUTLINE_WIDTH,
    }).setOrigin(0.5, 0);

    this.add([this.marker, this.symbol, this.nameLabel]);
    this.setSize(CASTLE_INTERACTIVE_SIZE, CASTLE_INTERACTIVE_SIZE);
    this.setInteractive({ useHandCursor: true });
    this.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      onCastleSelected(this.castleId, pointer);
    });
    scene.add.existing(this);
  }

  public updateFromDto(castle: MapRenderCastleDto): void {
    if (castle.id !== this.castleId) {
      throw new Error(`CastleMapObject id mismatch: ${castle.id}`);
    }

    this.setPosition(castle.position.x, castle.position.y);
    this.marker.setFillStyle(toPhaserColor(castle.ownerColor), CASTLE_MARKER_ALPHA);
    this.symbol.setText(castle.ownerSymbol);
    this.nameLabel.setText(castle.name);
  }
}
