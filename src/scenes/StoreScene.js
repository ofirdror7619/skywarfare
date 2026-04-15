import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import {
  STORE_COSTS,
  getProgression,
  patchProgression,
  spendCredits,
} from '../progression/ProgressionManager.js';

const CARD_CONFIG = [
  {
    key: 'cooldown',
    title: 'Cooldown Tuning',
    description: 'Reduces launcher cooldown between shots.',
    maxLevel: 5,
  },
  {
    key: 'speed',
    title: 'Interceptor Boost',
    description: 'Faster interceptor rockets to reach targets earlier.',
    maxLevel: 5,
  },
  {
    key: 'blast',
    title: 'Blast Radius',
    description: 'Larger interception blast can destroy clustered rockets.',
    maxLevel: 5,
  },
  {
    key: 'secondLauncher',
    title: 'Second Launcher',
    description: 'Unlocks an additional launcher for advanced levels.',
    maxLevel: 1,
  },
];

export default class StoreScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StoreScene' });
  }

  create() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const progression = getProgression(this);
    this.upgradePurchasedThisVisit = false;

    this.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x040b15, 1);
    this.headerPanel = this.add.rectangle(cx, 60, WIDTH - 80, 74, 0x0d2238, 0.95).setStrokeStyle(2, 0x64e9ff, 0.8);

    this.titleText = this.add.text(76, 48, 'TACTICAL UPGRADE STORE', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '34px',
      fontStyle: '700',
      color: '#c8f8ff',
      letterSpacing: 1.2,
      shadow: { offsetX: 0, offsetY: 0, color: '#52dfff', blur: 14, fill: true },
    });

    this.creditsText = this.add.text(WIDTH - 78, 54, `CREDITS: ${progression.credits}`, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '24px',
      fontStyle: '700',
      color: '#88ffd3',
      shadow: { offsetX: 0, offsetY: 0, color: '#39ffc1', blur: 10, fill: true },
    }).setOrigin(1, 0.5);

    this.levelText = this.add.text(WIDTH - 78, 84, `CURRENT WAVE: ${progression.level}`, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '15px',
      fontStyle: '600',
      color: '#9ec5db',
      shadow: { offsetX: 0, offsetY: 0, color: '#50c8ff', blur: 8, fill: true },
    }).setOrigin(1, 0.5);

    this.cardContainers = [];
    CARD_CONFIG.forEach((card, index) => {
      const x = 76 + (index % 2) * 442;
      const y = 136 + Math.floor(index / 2) * 232;
      this.cardContainers.push(this._buildCard(x, y, card));
    });

    this._buildStoreScanners(WIDTH);
    this._buildFooter();
    this._refresh();
  }

  _buildCard(x, y, card) {
    const container = this.add.container(x, y);
    const bg = this.add.rectangle(0, 0, 420, 210, 0x0a1a2b, 0.95).setOrigin(0, 0)
      .setStrokeStyle(2, 0x5fe6ff, 0.78);
    const top = this.add.rectangle(0, 0, 420, 44, 0x153452, 0.92).setOrigin(0, 0);
    const title = this.add.text(16, 10, card.title.toUpperCase(), {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '20px',
      fontStyle: '700',
      color: '#d3f6ff',
      shadow: { offsetX: 0, offsetY: 0, color: '#56dfff', blur: 10, fill: true },
    });
    const desc = this.add.text(16, 58, card.description, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '15px',
      fontStyle: '500',
      color: '#9ac0d7',
      wordWrap: { width: 388 },
    });
    const level = this.add.text(16, 128, '', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '16px',
      fontStyle: '700',
      color: '#8fe8ff',
      shadow: { offsetX: 0, offsetY: 0, color: '#56dfff', blur: 8, fill: true },
    });
    const price = this.add.text(16, 154, '', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '15px',
      fontStyle: '700',
      color: '#ffd59a',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb45e', blur: 8, fill: true },
    });

    const buyBg = this.add.rectangle(286, 148, 118, 44, 0x1d4060, 0.96)
      .setStrokeStyle(2, 0x66e8ff, 0.8)
      .setInteractive({ useHandCursor: true });
    const buyText = this.add.text(286, 148, 'BUY', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '22px',
      fontStyle: '700',
      color: '#d5f8ff',
      letterSpacing: 1,
      shadow: { offsetX: 0, offsetY: 0, color: '#59dcff', blur: 10, fill: true },
    }).setOrigin(0.5);

    buyBg.on('pointerover', () => buyBg.setFillStyle(0x255579, 1));
    buyBg.on('pointerout', () => buyBg.setFillStyle(0x1d4060, 0.96));
    buyBg.on('pointerdown', () => this._buyUpgrade(card.key));

    const scanner = this._createScannerLine(8, 44, 404, 158, 2300 + Math.random() * 450);
    container.add([bg, top, title, desc, level, price, buyBg, buyText, scanner.glow, scanner.line, scanner.head]);

    return { card, container, level, price, buyBg, buyText };
  }

  _buildFooter() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const footer = this.add.rectangle(WIDTH / 2, HEIGHT - 46, WIDTH - 90, 66, 0x0a1a2b, 0.95)
      .setStrokeStyle(2, 0x5ee8ff, 0.65);
    this.footerHint = this.add.text(84, HEIGHT - 58, 'Upgrade now, then continue to the next wave.', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '16px',
      fontStyle: '600',
      color: '#8fb4cb',
      shadow: { offsetX: 0, offsetY: 0, color: '#4cb8e8', blur: 7, fill: true },
    });

    const continueBg = this.add.rectangle(WIDTH - 164, HEIGHT - 46, 198, 44, 0x1c4063, 0.95)
      .setStrokeStyle(2, 0x66e8ff, 0.9)
      .setInteractive({ useHandCursor: true });
    const continueTxt = this.add.text(WIDTH - 164, HEIGHT - 46, 'CONTINUE', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '24px',
      fontStyle: '700',
      color: '#d4f8ff',
      shadow: { offsetX: 0, offsetY: 0, color: '#59dcff', blur: 10, fill: true },
    }).setOrigin(0.5);

    continueBg.on('pointerover', () => continueBg.setFillStyle(0x2a5d86, 1));
    continueBg.on('pointerout', () => continueBg.setFillStyle(0x1c4063, 0.95));
    continueBg.on('pointerdown', () => this.scene.start('GameScene'));

  }

  _buyUpgrade(key) {
    if (this.upgradePurchasedThisVisit) return;
    const progression = getProgression(this);
    const { upgrades, level } = progression;

    if (key === 'secondLauncher') {
      if (upgrades.secondLauncher) return;
      if (level < 3) return;
      if (!spendCredits(this, STORE_COSTS.secondLauncher)) return;
      patchProgression(this, {
        upgrades: { secondLauncher: true },
      });
      this.upgradePurchasedThisVisit = true;
      this._refresh();
      return;
    }

    const currentLevel = upgrades[key] || 0;
    const maxLevel = 5;
    if (currentLevel >= maxLevel) return;

    const cost = STORE_COSTS[key][currentLevel];
    if (!spendCredits(this, cost)) return;
    patchProgression(this, {
      upgrades: { [key]: currentLevel + 1 },
    });
    this.upgradePurchasedThisVisit = true;
    this._refresh();
  }

  _refresh() {
    const progression = getProgression(this);
    const { credits, upgrades, level } = progression;
    this.creditsText.setText(`CREDITS: ${credits}`);
    this.levelText.setText(`CURRENT WAVE: ${level}`);
    if (this.footerHint) {
      this.footerHint
        .setText(this.upgradePurchasedThisVisit
          ? 'ONE UPGRADE USED. Continue to the next wave to buy again.'
          : 'Upgrade now, then continue to the next wave.')
        .setColor(this.upgradePurchasedThisVisit ? '#ffd39a' : '#8fb4cb');
    }

    this.cardContainers.forEach((entry) => {
      const { card, level: levelText, price, buyBg, buyText } = entry;
      if (card.key === 'secondLauncher') {
        const owned = upgrades.secondLauncher;
        levelText.setText(`STATUS: ${owned ? 'UNLOCKED' : 'LOCKED'}`);
        if (owned) {
          price.setText('COST: -');
          buyText.setText('OWNED');
          buyBg.disableInteractive().setFillStyle(0x274b39, 0.95);
          buyText.setColor('#9cffcf');
          return;
        }
        if (level < 3) {
          price.setText('REQUIRES WAVE 3');
          buyText.setText('LOCKED');
          buyBg.disableInteractive().setFillStyle(0x3b2b2b, 0.95);
          buyText.setColor('#ffb3ba');
          return;
        }

        price.setText(`COST: ${STORE_COSTS.secondLauncher}`);
        if (this.upgradePurchasedThisVisit) {
          buyText.setText('LIMIT');
          buyBg.disableInteractive().setFillStyle(0x2d2c3f, 0.95);
          buyText.setColor('#ffcf9f');
          return;
        }
        buyText.setText(credits >= STORE_COSTS.secondLauncher ? 'BUY' : 'NO FUNDS');
        buyBg.setInteractive({ useHandCursor: true }).setFillStyle(0x1d4060, 0.96);
        buyText.setColor(credits >= STORE_COSTS.secondLauncher ? '#d5f8ff' : '#ffcf9f');
        return;
      }

      const lvl = upgrades[card.key] || 0;
      levelText.setText(`LEVEL: ${lvl}/5`);
      if (lvl >= 5) {
        price.setText('MAXED OUT');
        buyText.setText('MAX');
        buyBg.disableInteractive().setFillStyle(0x274b39, 0.95);
        buyText.setColor('#9cffcf');
        return;
      }

      const cost = STORE_COSTS[card.key][lvl];
      price.setText(`COST: ${cost}`);
      if (this.upgradePurchasedThisVisit) {
        buyText.setText('LIMIT');
        buyBg.disableInteractive().setFillStyle(0x2d2c3f, 0.95);
        buyText.setColor('#ffcf9f');
        return;
      }
      buyText.setText(credits >= cost ? 'BUY' : 'NO FUNDS');
      buyBg.setInteractive({ useHandCursor: true }).setFillStyle(0x1d4060, 0.96);
      buyText.setColor(credits >= cost ? '#d5f8ff' : '#ffcf9f');
    });
  }

  _buildStoreScanners(width) {
    const headerScan = this._createScannerLine(42, 28, width - 84, 64, 2600);
    headerScan.glow.setDepth(2);
    headerScan.line.setDepth(2);
    headerScan.head.setDepth(2);
  }

  _createScannerLine(x, y, scanWidth, scanHeight, durationMs) {
    const line = this.add.rectangle(x, y + scanHeight / 2, 2, scanHeight - 10, 0x9ff5ff, 0.2)
      .setOrigin(0, 0.5);
    const glow = this.add.rectangle(x - 6, y + scanHeight / 2, 12, scanHeight - 10, 0x7fe8ff, 0.07)
      .setOrigin(0, 0.5);
    const head = this.add.triangle(x + 2, y + scanHeight / 2, 0, 0, 9, 5, 9, -5, 0x9ff5ff, 0.24)
      .setOrigin(0, 0.5);

    this.tweens.add({
      targets: [glow, line, head],
      x: x + scanWidth - 6,
      duration: durationMs,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    return { line, glow, head };
  }
}
