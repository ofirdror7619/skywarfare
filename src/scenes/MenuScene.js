import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * MenuScene — title screen with start button.
 */
export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;
    const startGame = () => this.scene.start('GameScene');

    this.cameras.main.setBackgroundColor('#000000');
    this.add.rectangle(cx, cy, WIDTH, HEIGHT, 0x000000);

    const clickZone = this.add
      .zone(cx, cy, WIDTH, HEIGHT)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const logo = this.add.image(cx, cy, 'opening-logo').setOrigin(0.5);
    const maxWidth = WIDTH * 0.72;
    const maxHeight = HEIGHT * 0.52;
    const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height, 1);

    logo
      .setScale(scale)
      .setInteractive({ useHandCursor: true });

    this.add.text(cx, cy + (logo.displayHeight / 2) + 32, 'CLICK TO START', {
      font: '18px monospace',
      color: '#8aa6ff',
    }).setOrigin(0.5);

    logo.on('pointerover', () => logo.setScale(scale * 1.02));
    logo.on('pointerout', () => logo.setScale(scale));
    logo.on('pointerdown', startGame);
    clickZone.on('pointerdown', startGame);

    this.tweens.add({
      targets: logo,
      alpha: { from: 0.92, to: 1 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
