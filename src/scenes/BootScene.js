import * as Phaser from 'phaser';

/**
 * BootScene — sets renderer scale mode and transitions immediately to Preload.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Load any ultra-tiny assets needed before the loading bar can be shown.
    // For now there are none — all assets are procedurally generated.
  }

  create() {
    this.scale.scaleMode = Phaser.Scale.FIT;
    this.scale.autoCenter = Phaser.Scale.CENTER_BOTH;
    this.scene.start('PreloadScene');
  }
}
