import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import {
  getAudioSettings,
  initializeAudioSettings,
  updateAudioSettings,
} from '../audio/AudioManager.js';
import {
  getProgression,
  initializeProgression,
} from '../progression/ProgressionManager.js';

const HUD_THEME = {
  PANEL_BG: 0x09101a,
  PANEL_BG_ALPHA: 0.86,
  PANEL_EDGE: 0x6be7ff,
  PANEL_EDGE_ALPHA: 0.75,
  PANEL_INNER: 0x101f30,
  PANEL_INNER_ALPHA: 0.72,
  GRID_LINE: 0x355069,
  GRID_ALPHA: 0.32,
  TEXT_PRIMARY: '#e8f4ff',
  TEXT_MUTED: '#88a8c2',
  TEXT_ACCENT: '#7fe8ff',
  SCORE_VALUE: '#b9f7ff',
  INTEGRITY_HIGH: 0x66ffd6,
  INTEGRITY_MID: 0xffd36a,
  INTEGRITY_LOW: 0xff6b7d,
  INTEGRITY_OFF: 0x2a3848,
};

/**
 * UIScene - runs in parallel on top of GameScene.
 * Renders a high-tech HUD: integrity instrument, tactical score module,
 * wave badge, reload status, and transient alerts.
 */
export default class UIScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UIScene' });
  }

  init(data) {
    this.gameScene = data.gameScene;
  }

  create() {
    const { WIDTH, HEIGHT, COLORS } = GAME_CONFIG;
    initializeAudioSettings(this);
    initializeProgression(this);
    const healthPanelX = 20;
    const healthPanelWidth = 448;
    const scorePanelX = WIDTH - 368;
    const scorePanelWidth = 360;
    const scorePanelY = 10;
    const scorePanelHeight = 116;
    const centerGapX = (healthPanelX + healthPanelWidth + scorePanelX) / 2;

    this.healthPanel = this._createInstrumentPanel(healthPanelX, 16, healthPanelWidth, 104, false);
    this.scorePanel = this._createInstrumentPanel(scorePanelX, scorePanelY, scorePanelWidth, scorePanelHeight, true);
    this.wavePanel = this.add.container(centerGapX, 54).setScrollFactor(0).setScale(0.9);

    this._buildHealthHud();
    this._buildScoreHud();
    this._buildWaveBadge();
    this._buildReloadHud();
    this._buildUpgradesPanel();
    this._buildChallengesHud(WIDTH);
    this._buildBottomRadar(WIDTH, HEIGHT);
    this._buildAudioSettingsUI(WIDTH, HEIGHT);
    this._buildImpactFeedback();
    this._enhanceHudMotion();

    this.msgText = this.add.text(WIDTH / 2, 168, '', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '28px',
      fontStyle: '700',
      color: COLORS.SUCCESS_TEXT,
      stroke: '#020a12',
      strokeThickness: 4,
      shadow: { offsetX: 0, offsetY: 0, color: '#6deaff', blur: 12, fill: true },
    }).setOrigin(0.5).setAlpha(0).setScrollFactor(0);

    const gs = this.gameScene;
    this._onInterceptMessage = this._onInterceptMessage
      || (() => this._flashMessage('INTERCEPT CONFIRMED', COLORS.SUCCESS_TEXT));
    this._onImpactMessage = this._onImpactMessage
      || (() => this._flashMessage('CITY IMPACT DETECTED', COLORS.DANGER_TEXT));
    this._onWaveStartMessage = this._onWaveStartMessage
      || ((w) => this._flashMessage(`WAVE ${w} ENGAGED`, '#85eeff'));
    this._onThreatAlertMessage = this._onThreatAlertMessage
      || ((msg) => this._flashMessage(msg, COLORS.DANGER_TEXT));

    gs.events.on('stats', this._onStats, this);
    gs.events.on('intercept', this._onInterceptMessage, this);
    gs.events.on('impact', this._onImpactMessage, this);
    gs.events.on('waveStart', this._onWaveStartMessage, this);
    gs.events.on('threatAlert', this._onThreatAlertMessage, this);
    gs.events.on('impact', this._impactFeedback, this);
    gs.events.on('combo', this._onCombo, this);
    gs.events.on('comboState', this._onComboState, this);
    gs.events.on('comboReset', this._onComboReset, this);
    gs.events.on('skillShot', this._onSkillShot, this);
    gs.events.on('dailyChallenges', this._onDailyChallenges, this);
    gs.events.on('dailyChallengeCompleted', this._onDailyChallengeCompleted, this);
    gs.events.on('launcherFired', this._onLauncherFired, this);

    this._updateReloadIndicator();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gs.events.off('stats', this._onStats, this);
      gs.events.off('intercept', this._onInterceptMessage, this);
      gs.events.off('impact', this._onImpactMessage, this);
      gs.events.off('waveStart', this._onWaveStartMessage, this);
      gs.events.off('threatAlert', this._onThreatAlertMessage, this);
      gs.events.off('launcherFired', this._onLauncherFired, this);
      gs.events.off('impact', this._impactFeedback, this);
      gs.events.off('combo', this._onCombo, this);
      gs.events.off('comboState', this._onComboState, this);
      gs.events.off('comboReset', this._onComboReset, this);
      gs.events.off('skillShot', this._onSkillShot, this);
      gs.events.off('dailyChallenges', this._onDailyChallenges, this);
      gs.events.off('dailyChallengeCompleted', this._onDailyChallengeCompleted, this);
    });
  }

  update(_time, delta) {
    this._updateReloadIndicator();
    this._updateRadar(delta);
  }

  _onStats({ score, hp, wave, destroyed, target, level }) {
    this.scoreValue.setText(String(score).padStart(6, '0'));
    this.scoreGrade.setText(this._gradeForScore(score));
    this.waveLabel.setText(`WAVE ${level ?? wave}`);
    if (this.objectiveLabel) {
      const destroyedCount = destroyed ?? 0;
      const targetCount = target ?? 0;
      this.objectiveLabel.setText(`${destroyedCount}/${targetCount} DESTROYED`);
    }
    this._updateHP(hp);
    this._updateThreatLevel(wave, hp);
  }

  _onLauncherFired(shotInfo) {
    if (shotInfo?.cooldownMs) {
      this.reloadTotalCooldownMs = shotInfo.cooldownMs;
    }
    this._updateReloadIndicator(true);
  }

  _onCombo({ count, bonus, perfect }) {
    const tag = perfect ? `PERFECT INTERCEPT x${count}` : `DEFENSE STREAK x${count}`;
    const bonusTag = bonus > 0 ? `  +${bonus}` : '';
    this._flashMessage(`${tag}${bonusTag}`, '#9ef9ff');
  }

  _onSkillShot({ label, bonus, color }) {
    const bonusTag = bonus > 0 ? `  +${bonus}` : '';
    this._flashMessage(`${label}${bonusTag}`, color || '#9ef9ff');
  }

  _onComboState({ count, scoreMultiplier, creditBonusPerHit, reloadBonusPct }) {
    if (!this.comboInfoText) return;
    this.comboInfoText.setText(
      `COMBO x${count}  SCORE x${scoreMultiplier.toFixed(1)}  +${creditBonusPerHit} CR  -${reloadBonusPct}% CD`,
    );
    this.comboInfoText.setColor(count > 0 ? '#9efcff' : '#7d99b3');
  }

  _onComboReset() {
    this._flashMessage('COMBO LOST', '#ffb0ba');
  }

  _onDailyChallenges(challenges) {
    if (!this.challengeLines?.length) return;
    this.challengeLines.forEach((line, index) => {
      const challenge = challenges?.[index];
      if (!challenge) {
        line.setText('');
        return;
      }
      const status = challenge.completed
        ? `DONE  +${challenge.rewardCredits}C`
        : `${challenge.progress}/${challenge.target}`;
      line
        .setText(`${challenge.description.toUpperCase()}  [${status}]`)
        .setColor(challenge.completed ? '#8fffcf' : '#9ed1e8');
    });
  }

  _onDailyChallengeCompleted(challenge) {
    this._flashMessage(`MISSION COMPLETE: ${challenge.description}  +${challenge.rewardCredits}C`, '#8fffcf');
  }

  _createInstrumentPanel(x, y, width, height, mirror = false) {
    const container = this.add.container(x, y).setScrollFactor(0);
    const g = this.add.graphics();
    const slant = 26;
    const pts = mirror
      ? [
          { x: slant, y: 0 },
          { x: width, y: 0 },
          { x: width - slant, y: height },
          { x: 0, y: height },
        ]
      : [
          { x: 0, y: 0 },
          { x: width - slant, y: 0 },
          { x: width, y: height / 2 },
          { x: width - slant, y: height },
          { x: 0, y: height },
          { x: 14, y: height / 2 },
        ];

    g.fillStyle(HUD_THEME.PANEL_BG, HUD_THEME.PANEL_BG_ALPHA);
    g.fillPoints(pts, true);

    g.lineStyle(2, HUD_THEME.PANEL_EDGE, HUD_THEME.PANEL_EDGE_ALPHA);
    g.strokePoints(pts, true, true);

    g.lineStyle(1, 0xb6f6ff, 0.2);
    g.strokePoints(pts.map((p) => ({ x: p.x + 4, y: p.y + 4 })), true, true);

    g.fillStyle(HUD_THEME.PANEL_INNER, HUD_THEME.PANEL_INNER_ALPHA);
    g.fillRoundedRect(14, 10, width - 28, height - 20, 10);

    g.lineStyle(1, HUD_THEME.GRID_LINE, HUD_THEME.GRID_ALPHA);
    for (let gx = 20; gx < width - 16; gx += 28) g.lineBetween(gx, 12, gx, height - 12);
    for (let gy = 18; gy < height - 12; gy += 20) g.lineBetween(18, gy, width - 18, gy);

    container.add(g);
    return container;
  }

  _buildHealthHud() {
    const ring = this.add.circle(38, 52, 20, 0x12253a, 0.92).setStrokeStyle(2, 0x79ecff, 0.9);
    const inner = this.add.circle(38, 52, 12, 0x1b3d59, 1).setStrokeStyle(1, 0xc6fbff, 0.9);
    const crossH = this.add.rectangle(38, 52, 12, 2, 0x9cf7ff, 1);
    const crossV = this.add.rectangle(38, 52, 2, 12, 0x9cf7ff, 1);

    const label = this.add.text(72, 27, 'CITY INTEGRITY', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '15px',
      fontStyle: '700',
      color: HUD_THEME.TEXT_MUTED,
      letterSpacing: 2,
    });

    this.hpPercent = this.add.text(72, 56, '100%', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '26px',
      fontStyle: '700',
      color: '#b6fff0',
      shadow: { offsetX: 0, offsetY: 0, color: '#2fd1be', blur: 10, fill: true },
    }).setOrigin(0, 0.5);

    this.healthStatus = this.add.text(72, 76, 'STATUS: STABLE', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '600',
      color: '#8ec6dd',
      letterSpacing: 1,
    });

    this.integrityBarBase = this.add.rectangle(218, 52, 198, 12, 0x1a2d41, 0.9)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x4f6b84, 0.9);

    this.integrityBarFill = this.add.rectangle(218, 52, 198, 12, HUD_THEME.INTEGRITY_HIGH, 0.95)
      .setOrigin(0, 0.5);

    this.hpContainer = this.add.container(218, 71);
    this._buildHPCells(GAME_CONFIG.CITY_HP);

    this.healthSweep = this.add.rectangle(218, 52, 34, 12, 0xb7faff, 0.2).setOrigin(0, 0.5);
    this.tweens.add({
      targets: this.healthSweep,
      x: 218 + 198,
      duration: 1400,
      ease: 'Sine.easeInOut',
      repeat: -1,
      yoyo: false,
      onRepeat: () => this.healthSweep.setX(218),
    });

    this.healthPanel.add([
      ring,
      inner,
      crossH,
      crossV,
      label,
      this.hpPercent,
      this.healthStatus,
      this.integrityBarBase,
      this.integrityBarFill,
      this.hpContainer,
      this.healthSweep,
    ]);

    this._addPanelScanner(this.healthPanel, 14, 10, 420, 84, 1800);
  }

  _buildScoreHud() {
    this.scoreReticle = this.add.container(38, 52);
    const arc1 = this.add.circle(0, 0, 20, 0x0f2438, 0.95).setStrokeStyle(2, 0x64e9ff, 0.8);
    const arc2 = this.add.circle(0, 0, 12, 0x1a3550, 1).setStrokeStyle(1, 0xc3f6ff, 0.9);
    const dot = this.add.circle(0, 0, 2, 0xcaf8ff, 1);
    this.scoreReticle.add([arc1, arc2, dot]);

    this.tweens.add({
      targets: this.scoreReticle,
      angle: 360,
      duration: 4500,
      repeat: -1,
      ease: 'Linear',
    });

    const label = this.add.text(66, 26, 'TACTICAL SCORE', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '15px',
      fontStyle: '700',
      color: HUD_THEME.TEXT_MUTED,
      letterSpacing: 2,
    });

    this.scoreValue = this.add.text(66, 58, '000000', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '30px',
      fontStyle: '700',
      color: HUD_THEME.SCORE_VALUE,
      shadow: { offsetX: 0, offsetY: 0, color: '#59dcff', blur: 12, fill: true },
    }).setOrigin(0, 0.5);

    this.scoreGrade = this.add.text(66, 78, 'RANK: RECRUIT', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '600',
      color: '#90c8df',
      letterSpacing: 1,
    });

    this.threatLevel = this.add.text(196, 78, 'THREAT: LOW', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '600',
      color: '#9de8ff',
      letterSpacing: 1,
    });

    this.comboInfoText = this.add.text(66, 96, 'COMBO x0  SCORE x1.0  +0 CR  -0% CD', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '10px',
      fontStyle: '700',
      color: '#7d99b3',
      letterSpacing: 0.7,
    });

    this.scorePanel.add([this.scoreReticle, label, this.scoreValue, this.scoreGrade, this.threatLevel, this.comboInfoText]);

    this._addPanelScanner(this.scorePanel, 14, 10, 332, 96, 2100);
  }

  _buildChallengesHud(_width) {
    this.challengePanel = this.add.container(20, 304).setScrollFactor(0);
    const panel = this.add.rectangle(0, 0, 280, 72, 0x0a1a2a, 0.9).setOrigin(0, 0)
      .setStrokeStyle(2, 0x66e8ff, 0.65);
    const title = this.add.text(12, 8, 'DAILY MISSIONS', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '700',
      color: '#bff6ff',
      letterSpacing: 1,
    });
    const line1 = this.add.text(12, 30, '', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '10px',
      fontStyle: '600',
      color: '#9ed1e8',
      letterSpacing: 0.5,
    });
    const line2 = this.add.text(12, 48, '', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '10px',
      fontStyle: '600',
      color: '#9ed1e8',
      letterSpacing: 0.5,
    });
    this.challengeLines = [line1, line2];
    this.challengePanel.add([panel, title, line1, line2]);
  }

  _buildReloadHud() {
    this.reloadContainer = this.add.container(20, 124).setScrollFactor(0);
    this.reloadTotalCooldownMs = GAME_CONFIG.IRON_DOME.COOLDOWN;

    const shellWidth = 280;
    const shell = this.add.rectangle(0, 0, shellWidth, 48, 0x0c1724, 0.84).setOrigin(0, 0)
      .setStrokeStyle(2, 0x58e6ff, 0.6);
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x34516d, 0.35);
    for (let x = 12; x < shellWidth - 10; x += 24) grid.lineBetween(x, 8, x, 40);

    this.reloadStateIcon = this.add.container(30, 24);
    const stateRing = this.add.circle(0, 0, 15, 0x0d2232, 0.96).setStrokeStyle(2, 0x68ecff, 0.78);
    const check = this.add.graphics();
    check.lineStyle(3, 0x8fffd8, 1);
    check.beginPath();
    check.moveTo(-7, 0);
    check.lineTo(-2, 6);
    check.lineTo(8, -6);
    check.strokePath();

    const cross = this.add.graphics().setVisible(false);
    cross.lineStyle(3, 0xff94a4, 1);
    cross.lineBetween(-6, -6, 6, 6);
    cross.lineBetween(6, -6, -6, 6);

    this.reloadStateRing = stateRing;
    this.reloadCheck = check;
    this.reloadCross = cross;
    this.reloadStateIcon.add([stateRing, check, cross]);
    this.reloadRadial = this.add.graphics();

    this.reloadLabel = this.add.text(118, 14, 'LAUNCH SYSTEM', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#84a9c4',
      letterSpacing: 1,
    });

    this.reloadTimeText = this.add.text(118, 28, 'READY', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '17px',
      fontStyle: '700',
      color: '#96ffd8',
    });

    this.reloadContainer.add([shell, grid, this.reloadRadial, this.reloadStateIcon, this.reloadLabel, this.reloadTimeText]);
  }

  _buildUpgradesPanel() {
    const progression = getProgression(this);
    const upgrades = progression.upgrades || {};

    this.upgradesPanel = this.add.container(20, 178).setScrollFactor(0);

    const width = 280;
    const height = 114;

    const bg = this.add.rectangle(0, 0, width, height, 0x091824, 0.9).setOrigin(0, 0)
      .setStrokeStyle(2, 0x67e9ff, 0.74);
    const top = this.add.rectangle(0, 0, width, 24, 0x11314a, 0.84).setOrigin(0, 0);
    const title = this.add.text(12, 5, 'UPGRADES', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '700',
      color: '#c9f6ff',
      letterSpacing: 1.1,
    });
    const level = this.add.text(width - 10, 5, `L${progression.level}`, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#95cbde',
    }).setOrigin(1, 0);

    const rowY = [34, 53, 72, 91];
    const labels = ['COOLDOWN', 'ROCKET SPD', 'BLAST RAD', '2ND LAUNCH'];
    const values = [
      `${upgrades.cooldown || 0}/5`,
      `${upgrades.speed || 0}/5`,
      `${upgrades.blast || 0}/5`,
      upgrades.secondLauncher ? 'ON' : 'LOCKED',
    ];
    const valueColors = ['#8eefff', '#8eefff', '#8eefff', upgrades.secondLauncher ? '#9affcd' : '#ffb6c1'];

    const rows = [];
    for (let i = 0; i < labels.length; i++) {
      const label = this.add.text(12, rowY[i], labels[i], {
        fontFamily: '"Exo 2", "Segoe UI", sans-serif',
        fontSize: '11px',
        fontStyle: '600',
        color: '#86a8c0',
        letterSpacing: 0.8,
      });
      const value = this.add.text(width - 12, rowY[i], values[i], {
        fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
        fontSize: '12px',
        fontStyle: '700',
        color: valueColors[i],
        letterSpacing: 0.9,
      }).setOrigin(1, 0);
      rows.push(label, value);
    }

    this.upgradesPanel.add([bg, top, title, level, ...rows]);
  }

  _buildWaveBadge() {
    const g = this.add.graphics();
    g.fillStyle(0x0a1726, 0.92);
    g.fillRoundedRect(-96, -28, 192, 60, 12);
    g.lineStyle(2, 0x6be7ff, 0.75);
    g.strokeRoundedRect(-96, -28, 192, 60, 12);

    g.fillStyle(0x69e7ff, 0.18);
    g.fillRoundedRect(-86, -20, 172, 12, 6);

    this.waveDot = this.add.circle(-74, -2, 5, 0x7cfbdd, 0.95);
    this.tweens.add({
      targets: this.waveDot,
      alpha: 0.3,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.waveLabel = this.add.text(14, -2, 'WAVE 1', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '22px',
      fontStyle: '700',
      color: HUD_THEME.TEXT_PRIMARY,
      letterSpacing: 2,
    }).setOrigin(0.5);

    this.objectiveLabel = this.add.text(0, 18, '0/5 DESTROYED', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#93d3e9',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.wavePanel.add([g, this.waveDot, this.waveLabel, this.objectiveLabel]);
  }

  _buildBottomRadar(width, height) {
    const radarRadius = 54;
    this.radarContainer = this.add.container(width - 94, height - 88).setScrollFactor(0);
    this.radarRadius = radarRadius;

    const bg = this.add.circle(0, 0, radarRadius, 0x08131f, 0.82).setStrokeStyle(2, 0x63e7ff, 0.72);
    const mid = this.add.circle(0, 0, 38, 0x0d2232, 0.35).setStrokeStyle(1, 0x4fcce6, 0.45);
    const inner = this.add.circle(0, 0, 22, 0x143247, 0.25).setStrokeStyle(1, 0x4fcce6, 0.35);

    const grid = this.add.graphics();
    grid.lineStyle(1, 0x3d6b85, 0.35);
    grid.lineBetween(-radarRadius + 6, 0, radarRadius - 6, 0);
    grid.lineBetween(0, -radarRadius + 6, 0, radarRadius - 6);
    grid.strokeCircle(0, 0, radarRadius - 10);

    this.sweepLine = this.add.rectangle(0, 0, radarRadius - 10, 2, 0x8ef5ff, 0.85).setOrigin(0, 0.5);
    this.sweepGlow = this.add.triangle(0, 0, 0, 0, radarRadius - 4, 5, radarRadius - 4, -5, 0x8ef5ff, 0.18)
      .setOrigin(0, 0.5);
    this.radarBlips = this.add.graphics();
    this.radarTrailPoints = [];

    this.radarContainer.add([bg, mid, inner, grid, this.sweepGlow, this.sweepLine, this.radarBlips]);

    this.tweens.add({
      targets: [this.sweepLine, this.sweepGlow],
      angle: 360,
      duration: 2200,
      repeat: -1,
      ease: 'Linear',
    });
  }

  _buildThreatIndicators() {
    this.threatGraphics = this.add.graphics().setScrollFactor(0).setDepth(44);
  }

  _buildCrosshairLock() {
    this.crosshairGraphics = this.add.graphics().setScrollFactor(0).setDepth(45);
    this.lockIndicator = this.add.circle(0, 0, 22, 0x000000, 0).setScrollFactor(0)
      .setStrokeStyle(2, 0x9ef8ff, 0.9)
      .setDepth(46)
      .setVisible(false);
    this.lockedTarget = null;
  }

  _buildImpactFeedback() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    this.impactEdges = [
      this.add.rectangle(WIDTH / 2, 0, WIDTH, 48, 0xff335f, 0).setOrigin(0.5, 0).setScrollFactor(0).setDepth(55),
      this.add.rectangle(WIDTH / 2, HEIGHT, WIDTH, 48, 0xff335f, 0).setOrigin(0.5, 1).setScrollFactor(0).setDepth(55),
      this.add.rectangle(0, HEIGHT / 2, 56, HEIGHT, 0xff335f, 0).setOrigin(0, 0.5).setScrollFactor(0).setDepth(55),
      this.add.rectangle(WIDTH, HEIGHT / 2, 56, HEIGHT, 0xff335f, 0).setOrigin(1, 0.5).setScrollFactor(0).setDepth(55),
    ];
    this.impactFrame = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 6, HEIGHT - 6, 0x000000, 0)
      .setStrokeStyle(4, 0xff476d, 0)
      .setScrollFactor(0)
      .setDepth(56);
  }

  _enhanceHudMotion() {
    const targets = [this.healthPanel, this.scorePanel, this.wavePanel, this.reloadContainer, this.upgradesPanel];
    this.tweens.add({
      targets,
      alpha: { from: 0.97, to: 1 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.time.addEvent({
      delay: 6200,
      loop: true,
      callback: () => {
        const g = Phaser.Math.Between(0, 100);
        if (g > 25) return;
        this.tweens.add({
          targets,
          alpha: 0.88,
          duration: 60,
          yoyo: true,
          repeat: 1,
        });
      },
    });
  }

  _buildAudioSettingsUI(width, height) {
    this.settingsButton = this.add.container(72, height - 88).setScrollFactor(0).setDepth(40);

    const btnBg = this.add.rectangle(0, 0, 98, 40, 0x0a1726, 0.9).setStrokeStyle(2, 0x67e9ff, 0.75);
    const btnIcon = this.add.text(0, 1, 'Settings', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '14px',
      fontStyle: '700',
      color: '#9fefff',
      letterSpacing: 0.8,
    }).setOrigin(0.5);
    const btnHit = this.add.rectangle(0, 0, 98, 40, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });

    btnHit.on('pointerdown', () => this._toggleAudioPanel());
    btnHit.on('pointerover', () => btnBg.setFillStyle(0x112338, 0.95));
    btnHit.on('pointerout', () => btnBg.setFillStyle(0x0a1726, 0.9));

    this.settingsButton.add([btnBg, btnIcon, btnHit]);

    this.audioPanel = this.add.container(20, height - 286).setScrollFactor(0).setDepth(42).setVisible(false);

    const panelBg = this.add.rectangle(0, 0, 230, 154, 0x081422, 0.92)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x67e9ff, 0.75);
    const panelTop = this.add.rectangle(0, 0, 230, 28, 0x11304a, 0.8).setOrigin(0, 0);
    const panelTitle = this.add.text(14, 6, 'AUDIO CONTROL', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '700',
      color: '#d9f7ff',
      letterSpacing: 1.2,
    });
    const closeBg = this.add.rectangle(214, 14, 20, 18, 0x1a3247, 1)
      .setStrokeStyle(1, 0x70eaff, 0.75)
      .setInteractive({ useHandCursor: true });
    const closeText = this.add.text(214, 14, 'X', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#c7f6ff',
    }).setOrigin(0.5);
    closeBg.on('pointerdown', () => this.audioPanel.setVisible(false));
    closeBg.on('pointerover', () => closeBg.setFillStyle(0x2b4a63, 1));
    closeBg.on('pointerout', () => closeBg.setFillStyle(0x1a3247, 1));

    this.mutePill = this.add.rectangle(144, 6, 54, 18, 0x1e3751, 1).setOrigin(0, 0)
      .setStrokeStyle(1, 0x69e7ff, 0.7)
      .setInteractive({ useHandCursor: true });
    this.mutePillText = this.add.text(171, 15, 'MUTE', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '11px',
      fontStyle: '700',
      color: '#bcefff',
    }).setOrigin(0.5);

    this.mutePill.on('pointerdown', () => {
      const settings = getAudioSettings(this);
      updateAudioSettings(this, { muted: !settings.muted });
      this._updateAudioPanelFromSettings();
    });

    this.musicLabel = this.add.text(14, 42, 'MUSIC', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '600',
      color: '#88a8c2',
      letterSpacing: 1,
    });
    this.sfxLabel = this.add.text(14, 92, 'SFX', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '600',
      color: '#88a8c2',
      letterSpacing: 1,
    });

    this.musicSlider = this._createVolumeSlider(64, 48, (v) => {
      updateAudioSettings(this, { musicVolume: v });
      this._updateAudioPanelFromSettings();
    });
    this.sfxSlider = this._createVolumeSlider(64, 98, (v) => {
      updateAudioSettings(this, { sfxVolume: v });
      this._updateAudioPanelFromSettings();
    });

    this.musicValueText = this.add.text(197, 48, '70%', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#aff7ff',
    }).setOrigin(0.5);
    this.sfxValueText = this.add.text(197, 98, '35%', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '12px',
      fontStyle: '700',
      color: '#aff7ff',
    }).setOrigin(0.5);

    this.audioPanel.add([
      panelBg,
      panelTop,
      panelTitle,
      closeBg,
      closeText,
      this.mutePill,
      this.mutePillText,
      this.musicLabel,
      this.sfxLabel,
      this.musicSlider.container,
      this.sfxSlider.container,
      this.musicValueText,
      this.sfxValueText,
    ]);

    this._updateAudioPanelFromSettings();
  }

  _createVolumeSlider(x, y, onChange) {
    const container = this.add.container(x, y);
    const trackWidth = 120;

    const trackBg = this.add.rectangle(0, 0, trackWidth, 10, 0x173049, 0.95)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x40607d, 0.7);
    const trackFill = this.add.rectangle(0, 0, 0, 10, 0x5de8ff, 0.85).setOrigin(0, 0.5);
    const knob = this.add.circle(0, 0, 7, 0xbbf9ff, 1).setStrokeStyle(1, 0x58d7ee, 1)
      .setInteractive({ useHandCursor: true, draggable: true });
    const hit = this.add.rectangle(trackWidth / 2, 0, trackWidth, 18, 0xffffff, 0)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const setValue = (value) => {
      const clamped = Phaser.Math.Clamp(value, 0, 1);
      trackFill.width = trackWidth * clamped;
      knob.x = trackWidth * clamped;
      onChange(clamped);
    };

    hit.on('pointerdown', (pointer) => {
      const localX = Phaser.Math.Clamp(pointer.x - hit.getBounds().left, 0, trackWidth);
      setValue(localX / trackWidth);
    });

    this.input.setDraggable(knob);
    knob.on('drag', (pointer, dragX) => {
      const localX = Phaser.Math.Clamp(dragX - hit.getBounds().left, 0, trackWidth);
      setValue(localX / trackWidth);
    });

    container.add([trackBg, trackFill, knob, hit]);
    return { container, trackWidth, trackFill, knob, setValue };
  }

  _toggleAudioPanel() {
    const opening = !this.audioPanel.visible;
    this.audioPanel.setVisible(opening);
    if (!opening) return;

    this._updateAudioPanelFromSettings();
    const baseY = this.audioPanel.y;
    this.audioPanel.setAlpha(0).setY(baseY + 6);
    this.tweens.add({
      targets: this.audioPanel,
      alpha: 1,
      y: baseY,
      duration: 140,
      ease: 'Sine.easeOut',
    });
  }

  _updateAudioPanelFromSettings() {
    const settings = getAudioSettings(this);

    this.musicSlider.trackFill.width = this.musicSlider.trackWidth * settings.musicVolume;
    this.musicSlider.knob.x = this.musicSlider.trackWidth * settings.musicVolume;
    this.sfxSlider.trackFill.width = this.sfxSlider.trackWidth * settings.sfxVolume;
    this.sfxSlider.knob.x = this.sfxSlider.trackWidth * settings.sfxVolume;

    this.musicValueText.setText(`${Math.round(settings.musicVolume * 100)}%`);
    this.sfxValueText.setText(`${Math.round(settings.sfxVolume * 100)}%`);

    if (settings.muted) {
      this.mutePill.setFillStyle(0x4e2030, 1).setStrokeStyle(1, 0xff8ca2, 0.9);
      this.mutePillText.setText('UNMUTE').setColor('#ffd6de');
    } else {
      this.mutePill.setFillStyle(0x1e3751, 1).setStrokeStyle(1, 0x69e7ff, 0.7);
      this.mutePillText.setText('MUTE').setColor('#bcefff');
    }
  }

  _updateReloadIndicator(forceFlash = false) {
    const ironDome = this.gameScene?.ironDome;
    if (!ironDome || !this.reloadStateIcon || !this.reloadTimeText) return;

    const remainingMs = ironDome.getCooldownRemaining();
    const ready = remainingMs <= 0;
    const totalCooldown = Math.max(1, this.reloadTotalCooldownMs || ironDome.cooldownMs || GAME_CONFIG.IRON_DOME.COOLDOWN);
    const progress = ready ? 1 : Phaser.Math.Clamp(1 - (remainingMs / totalCooldown), 0, 1);
    this._drawReloadRadial(progress, ready);

    if (ready) {
      this.reloadTimeText.setText(this._formatCooldownClock(0));
      this.reloadTimeText.setColor('#96ffd8');
      this.reloadCheck.setVisible(true);
      this.reloadCross.setVisible(false);
      this.reloadStateRing.setStrokeStyle(2, 0x74f8c9, 0.92);
      this.reloadStateIcon.setAlpha(1);
      if (!this.readyFlashPlayed) {
        this.readyFlashPlayed = true;
        this.tweens.add({
          targets: this.reloadStateIcon,
          scaleX: 1.15,
          scaleY: 1.15,
          duration: 110,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      }
      return;
    }

    this.reloadTimeText.setText(this._formatCooldownClock(remainingMs));
    this.reloadTimeText.setColor('#d5efff');
    this.reloadCheck.setVisible(false);
    this.reloadCross.setVisible(true);
    this.reloadStateRing.setStrokeStyle(2, 0xff8ca2, 0.92);
    this.readyFlashPlayed = false;

    if (forceFlash) {
      this.tweens.killTweensOf(this.reloadStateIcon);
      this.reloadStateIcon.setAlpha(0.65);
      this.tweens.add({
        targets: this.reloadStateIcon,
        alpha: 1,
        duration: 190,
        ease: 'Sine.easeOut',
      });
    }
  }

  _buildHPCells(total) {
    this.hpCells = [];
    for (let i = 0; i < total; i++) {
      const x = i * 34;
      const rect = this.add.rectangle(x, 0, 28, 10, HUD_THEME.INTEGRITY_HIGH, 0.95)
        .setOrigin(0, 0)
        .setStrokeStyle(1, 0xd0ffef, 0.9);
      this.hpContainer.add(rect);
      this.hpCells.push(rect);
    }
  }

  _updateHP(hp) {
    const total = this.hpCells.length || 1;
    const ratio = Phaser.Math.Clamp(hp / total, 0, 1);
    const hueColor = ratio > 0.66
      ? HUD_THEME.INTEGRITY_HIGH
      : ratio > 0.33
        ? HUD_THEME.INTEGRITY_MID
        : HUD_THEME.INTEGRITY_LOW;

    this.integrityBarFill.width = Math.max(2, 198 * ratio);
    this.integrityBarFill.fillColor = hueColor;

    const percent = Math.round(ratio * 100);
    this.hpPercent.setText(`${percent}%`);
    this.hpPercent.setColor(ratio > 0.5 ? '#b8fff2' : ratio > 0.25 ? '#ffe5a2' : '#ff9aa8');

    this.healthStatus.setText(
      ratio > 0.66 ? 'STATUS: STABLE' : ratio > 0.33 ? 'STATUS: DEGRADED' : 'STATUS: CRITICAL',
    );
    this.healthStatus.setColor(ratio > 0.66 ? '#8ec6dd' : ratio > 0.33 ? '#f2c77a' : '#ff8fa1');

    this.hpCells.forEach((cell, i) => {
      const alive = i < hp;
      cell.setFillStyle(alive ? hueColor : HUD_THEME.INTEGRITY_OFF, alive ? 0.96 : 0.7);
      cell.setStrokeStyle(1, alive ? 0xe8fff8 : 0x4a596b, alive ? 0.88 : 0.65);
    });
  }

  _updateThreatLevel(wave, hp) {
    const pressure = wave + (GAME_CONFIG.CITY_HP - hp);
    let level = 'LOW';
    let color = '#8af1ff';

    if (pressure >= 8) {
      level = 'CRITICAL';
      color = '#ff8ea0';
    } else if (pressure >= 5) {
      level = 'HIGH';
      color = '#ffd08c';
    } else if (pressure >= 3) {
      level = 'ELEVATED';
      color = '#c9f39b';
    }

    this.threatLevel.setText(`THREAT: ${level}`);
    this.threatLevel.setColor(color);
  }

  _gradeForScore(score) {
    if (score >= 5000) return 'RANK: WARLORD';
    if (score >= 3000) return 'RANK: COMMANDER';
    if (score >= 1800) return 'RANK: VETERAN';
    if (score >= 900) return 'RANK: OPERATOR';
    return 'RANK: RECRUIT';
  }

  _flashMessage(text, color = '#ffffff') {
    if (!this.msgText || !this.msgText.active || !this.sys?.isActive()) return;
    this.msgText.setText(text).setColor(color).setAlpha(1).setScale(0.96);
    this.tweens.killTweensOf(this.msgText);

    this.tweens.add({
      targets: this.msgText,
      scale: 1,
      duration: 170,
      ease: 'Quad.easeOut',
    });

    this.tweens.add({
      targets: this.msgText,
      alpha: 0,
      duration: 900,
      ease: 'Linear',
      delay: 700,
    });
  }

  _drawReloadRadial(progress, ready) {
    if (!this.reloadRadial) return;
    const r = 21;
    const cx = 30;
    const cy = 24;
    this.reloadRadial.clear();
    this.reloadRadial.lineStyle(2, ready ? 0x8bffd8 : 0x68d0ff, 0.85);
    this.reloadRadial.strokeCircle(cx, cy, r);
    this.reloadRadial.lineStyle(3, ready ? 0x8bffd8 : 0xff98aa, 0.95);
    this.reloadRadial.beginPath();
    this.reloadRadial.arc(cx, cy, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    this.reloadRadial.strokePath();
  }

  _updateThreatIndicators() {
    if (!this.threatGraphics || !this.gameScene?.missileGroup?.group) return;
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const missiles = this.gameScene.missileGroup.group.getChildren()
      .filter((m) => m.active)
      .sort((a, b) => b.y - a.y)
      .slice(0, 4);

    this.threatGraphics.clear();
    missiles.forEach((m) => {
      const ratio = Phaser.Math.Clamp(m.y / HEIGHT, 0, 1);
      const color = ratio < 0.35 ? 0x76ffcf : ratio < 0.65 ? 0xffb24d : 0xff596e;
      let px = m.x;
      let py = m.y;
      let dir = 'down';

      if (m.y < 140) {
        px = Phaser.Math.Clamp(m.x, 28, WIDTH - 28);
        py = 18;
        dir = 'down';
      } else if (m.x > WIDTH - 140) {
        px = WIDTH - 18;
        py = Phaser.Math.Clamp(m.y, 28, HEIGHT - 28);
        dir = 'left';
      } else if (m.x < 140) {
        px = 18;
        py = Phaser.Math.Clamp(m.y, 28, HEIGHT - 28);
        dir = 'right';
      } else {
        px = Phaser.Math.Clamp(m.x, 28, WIDTH - 28);
        py = 18;
        dir = 'down';
      }

      this.threatGraphics.fillStyle(color, 0.92);
      if (dir === 'down') this.threatGraphics.fillTriangle(px - 8, py, px + 8, py, px, py + 10);
      if (dir === 'left') this.threatGraphics.fillTriangle(px, py - 8, px, py + 8, px - 10, py);
      if (dir === 'right') this.threatGraphics.fillTriangle(px, py - 8, px, py + 8, px + 10, py);
    });
  }

  _updateCrosshairAndLock() {
    if (!this.crosshairGraphics) return;
    const pointer = this.input.activePointer;
    const x = pointer.x;
    const y = pointer.y;
    const missiles = this.gameScene?.missileGroup?.group?.getChildren?.() || [];

    let nearest = null;
    let nearestDist = 170;
    missiles.forEach((m) => {
      if (!m.active) return;
      const d = Phaser.Math.Distance.Between(x, y, m.x, m.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = m;
      }
    });

    const locked = !!nearest;
    this.crosshairGraphics.clear();
    this.crosshairGraphics.lineStyle(2, locked ? 0x7fffd4 : 0x8ddff5, 0.9);
    this.crosshairGraphics.strokeCircle(x, y, 14);
    this.crosshairGraphics.lineBetween(x - 20, y, x - 8, y);
    this.crosshairGraphics.lineBetween(x + 8, y, x + 20, y);
    this.crosshairGraphics.lineBetween(x, y - 20, x, y - 8);
    this.crosshairGraphics.lineBetween(x, y + 8, x, y + 20);

    if (locked) {
      this.lockIndicator.setVisible(true).setPosition(nearest.x, nearest.y);
      this.lockIndicator.setStrokeStyle(2, 0x7fffd4, 0.95);
      if (this.lockedTarget !== nearest) {
        this.lockedTarget = nearest;
        this._playLockBeep();
        this.tweens.add({
          targets: this.lockIndicator,
          scaleX: 1.2,
          scaleY: 1.2,
          duration: 90,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      }
    } else {
      this.lockedTarget = null;
      this.lockIndicator.setVisible(false);
    }
  }

  _playLockBeep() {
    const settings = getAudioSettings(this);
    if (settings.muted) return;
    const ctx = this.sound?.context;
    if (!ctx || ctx.state === 'suspended') return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(840, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.02 * settings.sfxVolume, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.1);
  }

  _updateRadar(delta) {
    if (!this.radarBlips || !this.gameScene) return;
    const missiles = this.gameScene.missileGroup?.group?.getChildren?.().filter((m) => m.active) || [];
    const interceptors = this.gameScene.interceptorGroup?.getChildren?.().filter((i) => i.active) || [];
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const r = this.radarRadius - 12;

    const addTrailPoint = (x, y, color) => {
      this.radarTrailPoints.push({ x, y, life: 900, color });
    };

    this.radarTrailPoints.forEach((p) => { p.life -= delta; });
    this.radarTrailPoints = this.radarTrailPoints.filter((p) => p.life > 0);

    missiles.slice(0, 6).forEach((m) => {
      const rx = Phaser.Math.Clamp(((m.x / WIDTH) * 2 - 1) * r, -r, r);
      const ry = Phaser.Math.Clamp(((m.y / HEIGHT) * 2 - 1) * r, -r, r);
      addTrailPoint(rx, ry, 0xff6e7f);
    });
    interceptors.slice(0, 4).forEach((i) => {
      const rx = Phaser.Math.Clamp(((i.x / WIDTH) * 2 - 1) * r, -r, r);
      const ry = Phaser.Math.Clamp(((i.y / HEIGHT) * 2 - 1) * r, -r, r);
      addTrailPoint(rx, ry, 0x8ef5ff);
    });

    this.radarBlips.clear();
    this.radarTrailPoints.forEach((p) => {
      const alpha = Phaser.Math.Clamp(p.life / 900, 0, 1) * 0.65;
      this.radarBlips.fillStyle(p.color, alpha);
      this.radarBlips.fillCircle(p.x, p.y, 1.8);
    });
  }

  _impactFeedback() {
    if (!this.impactEdges) return;
    this.tweens.killTweensOf(this.impactEdges);
    this.impactEdges.forEach((edge) => edge.setAlpha(0));
    if (this.impactFrame) this.impactFrame.setStrokeStyle(4, 0xff476d, 0);
    this.tweens.add({
      targets: this.impactEdges,
      alpha: 0.36,
      duration: 120,
      yoyo: true,
      ease: 'Sine.easeOut',
      repeat: 1,
    });
    if (this.impactFrame) {
      this.tweens.add({
        targets: this.impactFrame,
        duration: 280,
        ease: 'Sine.easeOut',
        onStart: () => this.impactFrame.setStrokeStyle(4, 0xff476d, 0.95),
        onComplete: () => this.impactFrame.setStrokeStyle(4, 0xff476d, 0),
      });
    }
    this.tweens.add({
      targets: [this.healthPanel, this.scorePanel, this.wavePanel],
      alpha: 0.72,
      duration: 65,
      yoyo: true,
      repeat: 1,
      ease: 'Linear',
    });
  }

  _addPanelScanner(panelContainer, x, y, width, height, duration = 2000) {
    const line = this.add.rectangle(x, y + height / 2, 2, height - 10, 0xa2f6ff, 0.22)
      .setOrigin(0, 0.5);
    const glow = this.add.rectangle(x - 6, y + height / 2, 12, height - 10, 0x7fe8ff, 0.08)
      .setOrigin(0, 0.5);
    panelContainer.add([glow, line]);

    this.tweens.add({
      targets: [line, glow],
      x: x + width - 4,
      duration,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  _formatCooldownClock(remainingMs) {
    const clamped = Math.max(0, Math.floor(remainingMs));
    const minutes = Math.floor(clamped / 60000);
    const seconds = Math.floor((clamped % 60000) / 1000);
    const centiseconds = Math.floor((clamped % 1000) / 10);
    return `${minutes}:${String(seconds).padStart(2, '0')}:${String(centiseconds).padStart(2, '0')}`;
  }
}
