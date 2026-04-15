import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * GameOverScene — shown when city HP reaches 0.
 */
export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data) {
    this.finalScore = data.score ?? 0;
    this.finalWave = data.wave ?? 1;
  }

  create() {
    const { WIDTH, HEIGHT, COLORS } = GAME_CONFIG;
    const cx = WIDTH / 2;

    // Darkened overlay
    const overlay = this.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0).setDepth(10);
    this.tweens.add({ targets: overlay, alpha: 0.7, duration: 600 });

    // Game Over heading
    this.time.delayedCall(400, () => {
      this.add.text(cx, HEIGHT / 2 - 120, 'GAME OVER', {
        font: 'bold 72px monospace',
        color: COLORS.DANGER_TEXT,
        stroke: '#440000',
        strokeThickness: 6,
      }).setOrigin(0.5).setDepth(11);

      this.add.text(cx, HEIGHT / 2 - 30, `Final Score:  ${String(this.finalScore).padStart(6, '0')}`, {
        font: '28px monospace',
        color: COLORS.HUD_TEXT,
      }).setOrigin(0.5).setDepth(11);

      this.add.text(cx, HEIGHT / 2 + 20, `Waves Survived:  ${this.finalWave - 1}`, {
        font: '24px monospace',
        color: '#888899',
      }).setOrigin(0.5).setDepth(11);

      // Play Again button
      const btnBg = this.add.rectangle(cx, HEIGHT / 2 + 110, 240, 55, 0x440000, 0.9)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(2, 0xff4444)
        .setDepth(11);

      const btnText = this.add.text(cx, HEIGHT / 2 + 110, '↺  PLAY AGAIN', {
        font: 'bold 22px monospace',
        color: '#ff4444',
      }).setOrigin(0.5).setDepth(11);

      btnBg.on('pointerover', () => {
        btnBg.setFillStyle(0x660000);
        btnText.setColor('#ff8888');
      });
      btnBg.on('pointerout', () => {
        btnBg.setFillStyle(0x440000);
        btnText.setColor('#ff4444');
      });
      btnBg.on('pointerdown', () => this.scene.start('GameScene'));

      // Main Menu button
      const menuBg = this.add.rectangle(cx, HEIGHT / 2 + 180, 240, 45, 0x001122, 0.9)
        .setInteractive({ useHandCursor: true })
        .setStrokeStyle(2, 0x44aaff)
        .setDepth(11);

      const menuText = this.add.text(cx, HEIGHT / 2 + 180, '⌂  MAIN MENU', {
        font: '20px monospace',
        color: '#44aaff',
      }).setOrigin(0.5).setDepth(11);

      menuBg.on('pointerover', () => menuBg.setFillStyle(0x002244));
      menuBg.on('pointerout', () => menuBg.setFillStyle(0x001122));
      menuBg.on('pointerdown', () => this.scene.start('MenuScene'));
    });
  }
}
