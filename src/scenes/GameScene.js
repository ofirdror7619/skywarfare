import * as Phaser from 'phaser';
import { DESIGN_CONFIG, GAME_CONFIG } from '../config/gameConfig.js';
import IronDome from '../objects/IronDome.js';
import MissileGroup from '../objects/MissileGroup.js';
import Explosion from '../objects/Explosion.js';
import {
  ensureBgmPlaying,
  getAudioSettings,
  initializeAudioSettings,
  playSfx,
} from '../audio/AudioManager.js';
import {
  addCredits,
  getProgression,
  getUpgradeEffects,
  initializeProgression,
} from '../progression/ProgressionManager.js';

const DAILY_CHALLENGE_POOL = [
  {
    id: 'no_miss_3_waves',
    description: 'Survive 3 waves without a miss',
    type: 'waves_without_miss',
    target: 3,
    rewardCredits: 260,
  },
  {
    id: 'streak_20_hits',
    description: 'Hit 20 missiles in a row',
    type: 'streak_hits',
    target: 20,
    rewardCredits: 320,
  },
  {
    id: 'skillshots_6',
    description: 'Land 6 Skill Shots',
    type: 'skill_shots',
    target: 6,
    rewardCredits: 240,
  },
  {
    id: 'chain_4',
    description: 'Trigger 4 Chain Reactions',
    type: 'chain_reaction_count',
    target: 4,
    rewardCredits: 280,
  },
];

const ENEMY_VISUALS = {
  basic: { tint: null, scale: 0.09, tooltip: 'Standard barrage incoming' },
  fast: { tint: 0xffa8a8, scale: 0.085, tooltip: 'Fast missiles detected' },
  heavy: { tint: 0xffcc88, scale: 0.115, tooltip: 'Heavy armor incoming' },
  split: { tint: 0xd2a8ff, scale: 0.095, tooltip: 'Split missiles detected' },
  splitChild: { tint: 0xf7c2ff, scale: 0.072, tooltip: '' },
  zigzag: { tint: 0x9fd2ff, scale: 0.09, tooltip: 'Evasive missiles detected' },
  stealth: { tint: 0xd0d0ff, scale: 0.085, tooltip: 'Stealth signatures detected' },
  decoy: { tint: 0xc2f0ff, scale: 0.08, tooltip: 'Decoy contacts detected' },
  siege: { tint: 0xff9f5f, scale: 0.14, tooltip: 'Siege-class payload detected' },
};

const MISSILE_TYPES = Object.fromEntries(
  Object.entries(DESIGN_CONFIG.enemies).map(([key, enemy]) => {
    const visual = ENEMY_VISUALS[key] || {};
    const mappedDamage = key === 'decoy'
      ? Math.max(0, Math.round((enemy.cityDamage || 0) / 5))
      : Math.max(1, Math.min(3, Math.round((enemy.cityDamage || 5) / 5)));
    return [key, {
      key,
      speed: enemy.speed || GAME_CONFIG.MISSILE.BASE_SPEED,
      hp: enemy.hp || 1,
      cityDamage: mappedDamage,
      scoreValue: enemy.score || GAME_CONFIG.SCORE.INTERCEPT,
      creditValue: enemy.credits || 20,
      splitChildren: enemy.split?.enabled ? (enemy.split.children || 2) : 0,
      childTypeKey: enemy.split?.childType || null,
      isDecoy: key === 'decoy',
      tint: visual.tint ?? null,
      scale: visual.scale ?? 0.09,
      alpha: enemy.visibility?.alpha ?? 1,
      tooltip: visual.tooltip || enemy.label || key.toUpperCase(),
    }];
  }),
);

const WAVE_TWISTS = [
  'Fast missiles detected',
  'Split missiles detected',
  'Heavy armor incoming',
  'Siege payload signatures',
];

const STRAIGHT_UPGRADE_POOL = [
  { id: 'city_armor', title: 'CITY ARMOR', desc: '-10% city damage', maxLevel: 5 },
  { id: 'blast_radius', title: 'BLAST RADIUS', desc: '+12% rocket hit radius', maxLevel: 5 },
  { id: 'reload_time', title: 'RELOAD SPEED', desc: '-10% recharge time', maxLevel: 5 },
  { id: 'rocket_speed', title: 'ROCKET SPEED', desc: '+15% rocket speed', maxLevel: 5 },
  { id: 'city_repair', title: 'CITY REPAIR', desc: '+1 city integrity', maxLevel: 6 },
  { id: 'intercept_score', title: 'INTERCEPT BONUS', desc: '+15% intercept score', maxLevel: 4 },
  { id: 'wave_reward', title: 'REWARD BOOST', desc: '+10% wave reward credits', maxLevel: 4 },
  { id: 'precision_bonus', title: 'PRECISION CORE', desc: '+15% precision hit bonus', maxLevel: 4 },
  { id: 'city_shield', title: 'CITY SHIELD', desc: '+1 shield point', maxLevel: 6 },
];

/**
 * GameScene - core gameplay loop.
 */
export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    const { WIDTH, HEIGHT, CITY_HP, WAVE } = GAME_CONFIG;
    initializeAudioSettings(this);
    ensureBgmPlaying(this);
    initializeProgression(this);

    const progression = getProgression(this);
    const effects = getUpgradeEffects(this);

    // State
    this.score = 0;
    this.cityHP = CITY_HP;
    this.level = progression.level;
    this.wave = this.level;
    this.missilesThisWave = 0;
    this.missilesRequired = WAVE.MISSILES_PER_WAVE;
    this.waveComplete = false;
    this.levelObjective = this.missilesRequired;
    this.destroyedThisLevel = 0;
    this.levelCompleted = false;
    this.waveTransitioning = false;
    this.overlayInputLocked = false;
    this.interceptorBlastRadius = GAME_CONFIG.IRON_DOME.INTERCEPT_RADIUS + effects.blastRadiusBonus;
    this.comboCount = 0;
    this.lastInterceptAt = -99999;
    this.ambienceSyncAccumMs = 0;
    this.consecutiveHits = 0;
    this.comboScoreMultiplier = 1;
    this.comboCreditBonusPerHit = 0;
    this.comboReloadScale = 1;
    this.missHappenedInCurrentWave = false;
    this.wavesWithoutMissRun = 0;
    this.dailyChallenges = [];
    this.waveShotsFired = 0;
    this.waveHits = 0;
    this.waveLongestCombo = 0;
    this.waveCreditsEarned = 0;
    this.currentWavePlan = [];
    this.integrityWarningsShown = { seventyFive: false, fifty: false, twentyFive: false };
    this.runModifiers = {
      rewardMultiplier: 1,
      cityDamageMultiplier: 1,
      precisionMultiplier: 1,
      interceptScoreMultiplier: 1,
    };
    this.cityShieldPoints = 0;
    this.runUpgradeLevels = {};
    this.currentWaveDefinition = null;

    // Background
    this._buildBackground(WIDTH, HEIGHT);
    this._buildCityLifeFX(WIDTH, HEIGHT);
    this._buildCityDamageFX(WIDTH, HEIGHT);
    this._setupCityAmbienceAudio();
    this.comboConfig = DESIGN_CONFIG.player?.combo || null;
    this.gameTuning = DESIGN_CONFIG.game || {};

    // Launchers
    this.launchers = [];
    this.ironDome = this._createLauncher(GAME_CONFIG.IRON_DOME_POS.x, GAME_CONFIG.IRON_DOME_POS.y, effects);
    this.launchers.push(this.ironDome);
    if (effects.secondLauncherUnlocked) {
      this.launchers.push(this._createLauncher(GAME_CONFIG.IRON_DOME_POS.x + 130, GAME_CONFIG.IRON_DOME_POS.y, effects));
    }

    // Groups
    this.missileGroup = new MissileGroup(this);
    this.interceptorGroup = this.physics.add.group();

    // Ground sensor rectangle (invisible)
    this.groundSensor = this.add.rectangle(WIDTH / 2, HEIGHT - 30, WIDTH, 20).setVisible(false);
    this.physics.add.existing(this.groundSensor, true);

    // Overlaps
    this.physics.add.overlap(this.interceptorGroup, this.missileGroup.group, this._onIntercept, null, this);
    this.physics.add.overlap(this.missileGroup.group, this.groundSensor, this._onMissileImpact, null, this);

    this.events.on('missileReachedCity', this._onMissileImpact, this);

    // Input
    this.input.on('pointerdown', this._onPlayerFire, this);

    // Spawn timer with threat warning lead-in
    this._startWaveWithThreatWarning();

    // UI scene
    this.scene.launch('UIScene', { gameScene: this });
    this._initializeDailyChallenges();

    this.events.emit('stats', {
      score: this.score,
      hp: this.cityHP,
      wave: this.wave,
      destroyed: this.destroyedThisLevel,
      target: this.levelObjective,
      level: this.level,
    });
    this._emitComboState();
    this.time.delayedCall(0, () => this._emitDailyChallenges());
    this._updateCityDamageFX();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('missileReachedCity', this._onMissileImpact, this);
      this._teardownCityAmbienceAudio();
    });
  }

  update(_time, delta) {
    this.launchers.forEach((launcher) => launcher.update());
    this.missileGroup.update();
    this._renderCityLife(delta);
    this.ambienceSyncAccumMs += delta;
    if (this.ambienceSyncAccumMs >= 500) {
      this.ambienceSyncAccumMs = 0;
      this._syncCityAmbienceIntensity();
    }
    this._cullOffscreen();
  }

  _buildBackground(WIDTH, HEIGHT) {
    this.add.image(WIDTH / 2, HEIGHT / 2, 'background')
      .setDisplaySize(WIDTH, HEIGHT)
      .setDepth(-1);
  }

  _createLauncher(x, y, effects) {
    const baseReload = DESIGN_CONFIG.player?.baseStats?.reloadTimeMs || GAME_CONFIG.IRON_DOME.COOLDOWN;
    const baseSpeed = DESIGN_CONFIG.player?.baseStats?.projectileSpeed || GAME_CONFIG.IRON_DOME.SPEED;
    const cooldownMs = baseReload * effects.cooldownMultiplier;
    const rocketSpeed = baseSpeed * effects.speedMultiplier;
    return new IronDome(this, x, y, { cooldownMs, rocketSpeed });
  }

  _startWaveTimer() {
    const interval = this.currentWaveDefinition?.spawnIntervalMs
      ?? Math.max(820, 2200 - this.wave * 80);

    this.spawnTimer?.remove(false);

    this.spawnTimer = this.time.addEvent({
      delay: interval,
      callback: this._spawnMissile,
      callbackScope: this,
      repeat: this.missilesRequired - 1,
    });
  }

  _startWaveWithThreatWarning() {
    if (this.levelCompleted || this.waveTransitioning) return;
    this.spawnTimer?.remove(false);
    this.preWaveStartCall?.remove(false);
    this.preWaveAlertCall?.remove(false);
    this.currentWavePlan = this._buildWavePlan();
    this.levelObjective = this.currentWavePlan.length;
    this.destroyedThisLevel = 0;
    this.missilesThisWave = 0;
    this.waveComplete = false;
    this.waveShotsFired = 0;
    this.waveHits = 0;
    this.waveLongestCombo = this.comboCount;
    this.waveCreditsEarned = 0;

    this.events.emit('threatAlert', `WAVE ${this.wave} INCOMING`);

    const hints = this._waveHintsFromPlan(this.currentWavePlan);
    const eventHints = (this.currentWaveDefinition?.events || [])
      .map((eventKey) => DESIGN_CONFIG.events?.[eventKey]?.label)
      .filter(Boolean);
    const introDuration = DESIGN_CONFIG.game.waveIntroDurationMs || 1800;
    this.preWaveAlertCall = this.time.delayedCall(Math.max(350, Math.floor(introDuration * 0.36)), () => {
      if (this.levelCompleted || this.waveTransitioning) return;
      playSfx(this, 'sfx-alarm', 0.8);
      this.events.emit('threatAlert', eventHints[0] || hints[0] || WAVE_TWISTS[(this.wave - 1) % WAVE_TWISTS.length]);
    });

    this.preWaveStartCall = this.time.delayedCall(introDuration, () => {
      if (this.levelCompleted || this.waveTransitioning) return;
      this.events.emit('waveStart', this.wave);
      this._startWaveTimer();
      this.events.emit('stats', {
        score: this.score,
        hp: this.cityHP,
        wave: this.wave,
        destroyed: this.destroyedThisLevel,
        target: this.levelObjective,
        level: this.wave,
      });
    });
  }

  _spawnMissile() {
    if (this.waveTransitioning || this.levelCompleted) return;
    const typeKey = this.currentWavePlan[this.missilesThisWave] || 'basic';
    const type = MISSILE_TYPES[typeKey] || MISSILE_TYPES.basic;
    this.missilesThisWave++;
    const speed = type.speed * (1 + Math.max(0, this.wave - 1) * 0.008);
    this.missileGroup.spawn({
      speed,
      typeKey,
      missileType: type,
      hp: type.hp,
      cityDamage: type.cityDamage,
      scoreValue: type.scoreValue,
      splitChildren: type.splitChildren,
      childTypeKey: type.childTypeKey,
      scale: type.scale,
      tint: type.tint,
      alpha: type.alpha,
      isDecoy: type.isDecoy,
    });

    if (this.missilesThisWave >= this.missilesRequired) {
      const waveEndDelay = this.gameTuning?.waveEndDelayMs || 2200;
      this.time.delayedCall(waveEndDelay, this._checkWaveEnd, [], this);
    }
  }

  _checkWaveEnd() {
    if (this.levelCompleted || this.waveTransitioning) return;
    if (this.waveComplete) return;
    if (this.missilesThisWave < this.missilesRequired) return;

    if (this.missileGroup.activeCount() === 0 && this.cityHP > 0) {
      this.waveComplete = true;
      this._startNextWave();
    }
  }

  _startNextWave() {
    this.waveTransitioning = true;
    if (!this.missHappenedInCurrentWave) {
      this.wavesWithoutMissRun += 1;
    } else {
      this.wavesWithoutMissRun = 0;
    }
    this._updateDailyChallengeProgress('waves_without_miss', this.wavesWithoutMissRun);
    const accuracy = this.waveShotsFired > 0
      ? Math.round((this.waveHits / this.waveShotsFired) * 100)
      : 100;
    const baseRewards = DESIGN_CONFIG.rewards.waveBaseByWave || [];
    const baseWaveReward = baseRewards[Math.min(this.wave - 1, baseRewards.length - 1)] || (250 + this.wave * 28);
    const bonuses = DESIGN_CONFIG.rewards.bonuses || {};
    const accuracyBonus = accuracy >= 95
      ? (bonuses.accuracy95 || 140)
      : accuracy >= 85
        ? (bonuses.accuracy85 || 80)
        : 0;
    const noDamageBonus = this.missHappenedInCurrentWave ? 0 : (bonuses.noDamage || 100);
    const comboWaveBonus = this.waveLongestCombo >= 15
      ? (bonuses.comboMilestone15 || 100)
      : this.waveLongestCombo >= 10
        ? (bonuses.comboMilestone10 || 60)
        : this.waveLongestCombo >= 5
          ? (bonuses.comboMilestone5 || 25)
          : 0;
    const eventBonus = (this.currentWaveDefinition?.events || [])
      .reduce((sum, eventKey) => sum + (DESIGN_CONFIG.events?.[eventKey]?.bonusCredits || 0), 0);
    const totalCredits = Math.floor(
      (baseWaveReward + accuracyBonus + noDamageBonus + comboWaveBonus + eventBonus) * this.runModifiers.rewardMultiplier,
    );
    addCredits(this, totalCredits);
    this.score += GAME_CONFIG.SCORE.WAVE_BONUS + totalCredits;
    this.waveCreditsEarned += totalCredits;

    this._showWaveResultsOverlay({
      wave: this.wave,
    });
  }

  _onPlayerFire(pointer) {
    if (this.levelCompleted || this.waveTransitioning || this.overlayInputLocked) return;
    const readyLaunchers = this.launchers.filter((l) => l.isReady());
    if (readyLaunchers.length === 0) return;

    const launcher = readyLaunchers
      .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, pointer.x, pointer.y) - Phaser.Math.Distance.Between(b.x, b.y, pointer.x, pointer.y))[0];

    const interceptor = launcher.fire(pointer.x, pointer.y, this.interceptorGroup);
    if (!interceptor) return;
    this.waveShotsFired += 1;
  }

  _onIntercept(interceptorSprite, missileSprite) {
    if (this.levelCompleted || this.waveTransitioning) return;
    const pos = { x: interceptorSprite.x, y: interceptorSprite.y };
    const missileY = missileSprite?.y ?? pos.y;
    const precisionDistance = missileSprite
      ? Phaser.Math.Distance.Between(pos.x, pos.y, missileSprite.x, missileSprite.y)
      : Number.POSITIVE_INFINITY;
    interceptorSprite.destroy();

    playSfx(this, 'sfx-iron-dome-boom', 0.65);
    const destroyed = this._destroyMissilesInRadius(pos.x, pos.y, this.interceptorBlastRadius, pos);
    if (destroyed.length <= 0 && missileSprite?.active) {
      const single = this._applyMissileDamage(missileSprite, 1, pos);
      if (single) destroyed.push(single);
    }

    new Explosion(this, pos.x, pos.y, 'large');
    const intercepts = Math.max(1, destroyed.length);
    const now = this.time.now;
    const comboTimeout = this.comboConfig?.timeoutMs || this.gameTuning?.comboTimeoutMs || 2500;
    this.comboCount = now - this.lastInterceptAt <= comboTimeout ? this.comboCount + 1 : 1;
    this.lastInterceptAt = now;
    this.consecutiveHits += intercepts;
    this.waveHits += intercepts;
    this.waveLongestCombo = Math.max(this.waveLongestCombo, this.comboCount);
    this._updateComboBonuses();
    const baseScoreRaw = destroyed.reduce((sum, item) => sum + (item.scoreValue || GAME_CONFIG.SCORE.INTERCEPT), 0);
    const baseScore = Math.round(baseScoreRaw * this.runModifiers.interceptScoreMultiplier);
    const comboMultiplierScore = Math.round(baseScore * this.comboScoreMultiplier);
    const comboBonus = this.comboCount > 1 ? (this.comboCount - 1) * 20 * intercepts : 0;
    const skillShots = this._evaluateSkillShots({
      missileY,
      intercepts,
      precisionDistance,
    });
    const skillBonus = skillShots.reduce((sum, shot) => sum + shot.bonus, 0);
    const comboCreditBonus = this.comboCreditBonusPerHit * intercepts;
    const interceptCredits = destroyed.reduce((sum, item) => sum + (item.creditValue || 25), 0);
    const comebackCredits = (this.cityHP / GAME_CONFIG.CITY_HP) <= 0.3 ? intercepts * 10 : 0;
    this.destroyedThisLevel += intercepts;
    this.score += comboMultiplierScore + comboBonus + skillBonus;
    addCredits(this, interceptCredits + comboCreditBonus + comebackCredits);
    this.waveCreditsEarned += interceptCredits + comboCreditBonus + comebackCredits;
    this.events.emit('stats', {
      score: this.score,
      hp: this.cityHP,
      wave: this.wave,
      destroyed: this.destroyedThisLevel,
      target: this.levelObjective,
      level: this.wave,
    });
    this.events.emit('intercept');
    if (this.comboCount > 1) {
      this.events.emit('combo', {
        count: this.comboCount,
        bonus: comboBonus + comboCreditBonus + comebackCredits,
        perfect: destroyed.length >= 2,
      });
    }
    skillShots.forEach((shot, index) => {
      this.time.delayedCall(index * 170, () => this.events.emit('skillShot', shot));
    });
    this._updateDailyChallengeProgress('streak_hits', this.consecutiveHits);
    this._updateDailyChallengeProgress('skill_shots', skillShots.length, true);
    if (skillShots.some((shot) => shot.label === 'CHAIN REACTION')) {
      this._updateDailyChallengeProgress('chain_reaction_count', 1, true);
    }
    this._tiltCamera(0.006, 140);
    this._checkWaveEnd();
  }

  _evaluateSkillShots({ missileY, intercepts, precisionDistance }) {
    const shots = [];
    const { HEIGHT } = GAME_CONFIG;

    if (missileY >= HEIGHT - 185) {
      shots.push({
        label: 'LAST SECOND SAVE',
        bonus: 120,
        color: '#ffd27a',
      });
    }

    if (intercepts >= 2) {
      shots.push({
        label: 'CHAIN REACTION',
        bonus: 90 + (intercepts - 2) * 35,
        color: '#ff9dcb',
      });
    }

    if (precisionDistance <= 10) {
      shots.push({
        label: 'PRECISION HIT',
        bonus: Math.round(70 * this.runModifiers.precisionMultiplier),
        color: '#8ffbff',
      });
    }

    return shots;
  }

  _applyMissileDamage(missile, damage = 1, sourcePos = null) {
    if (!missile?.active) return null;
    const hp = missile.getData('hp') ?? 1;
    if (hp > damage) {
      missile.setData('hp', hp - damage);
      missile.setTintFill(0xffffff);
      this.time.delayedCall(50, () => {
        if (!missile.active) return;
        const tint = missile.getData('originalTint');
        if (tint) missile.setTint(tint);
        else missile.clearTint();
      });
      return null;
    }
    return this._destroyMissile(missile, sourcePos);
  }

  _destroyMissile(missile, sourcePos = null) {
    if (!missile?.active) return null;
    const typeKey = missile.getData('typeKey') || 'basic';
    const splitChildren = missile.getData('splitChildren') || 0;
    const childTypeKey = missile.getData('childTypeKey');
    const result = {
      typeKey,
      scoreValue: missile.getData('scoreValue') || GAME_CONFIG.SCORE.INTERCEPT,
      creditValue: typeKey === 'siege' ? 80 : typeKey === 'heavy' ? 40 : 25,
    };
    const x = missile.x;
    const y = missile.y;
    missile.destroy();

    if (splitChildren > 0 && childTypeKey) {
      this._spawnSplitChildren(x, y, splitChildren, childTypeKey, sourcePos);
    }
    return result;
  }

  _spawnSplitChildren(x, y, count, childTypeKey, sourcePos = null) {
    const type = MISSILE_TYPES[childTypeKey] || MISSILE_TYPES.splitChild;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 44;
      const targetX = Phaser.Math.Clamp(
        (sourcePos?.x ?? x) + spread + Phaser.Math.Between(-24, 24),
        90,
        GAME_CONFIG.WIDTH - 30,
      );
      const targetY = GAME_CONFIG.HEIGHT - Phaser.Math.Between(48, 120);
      this.missileGroup.spawn({
        speed: GAME_CONFIG.MISSILE.BASE_SPEED * type.speedMult * (1 + (this.wave - 1) * 0.02),
        typeKey: childTypeKey,
        missileType: type,
        hp: type.hp,
        cityDamage: type.cityDamage,
        scoreValue: type.scoreValue,
        scale: type.scale,
        tint: type.tint,
        alpha: type.alpha,
        startX: x,
        startY: y,
        targetX,
        targetY,
      });
    }
  }

  _buildWavePlan() {
    const explicit = DESIGN_CONFIG.waves.find((w) => w.wave === this.wave);
    if (explicit) {
      this.currentWaveDefinition = explicit;
      const plan = [];
      Object.entries(explicit.enemyCounts || {}).forEach(([key, count]) => {
        for (let i = 0; i < count; i++) plan.push(key);
      });
      Phaser.Utils.Array.Shuffle(plan);
      this.missilesRequired = Math.max(1, plan.length);
      return plan;
    }

    const last = DESIGN_CONFIG.waves[DESIGN_CONFIG.waves.length - 1];
    const extra = this.wave - last.wave;
    const weighted = [];
    Object.entries(DESIGN_CONFIG.enemies).forEach(([key, enemy]) => {
      const weight = enemy.spawnWeight || 0;
      for (let i = 0; i < weight; i++) weighted.push(key);
    });
    const required = (last ? Object.values(last.enemyCounts || {}).reduce((a, b) => a + b, 0) : 20)
      + Math.max(0, extra) * 2;
    this.missilesRequired = required;
    this.currentWaveDefinition = {
      wave: this.wave,
      spawnIntervalMs: Math.max(850, (last?.spawnIntervalMs || 1200) - extra * 18),
      enemyCounts: null,
      events: [],
    };
    const plan = [];
    for (let i = 0; i < required; i++) {
      plan.push(weighted[Phaser.Math.Between(0, weighted.length - 1)] || 'basic');
    }
    return plan;
  }

  _waveHintsFromPlan(plan) {
    const hintSet = new Set();
    plan.forEach((key) => {
      const hint = MISSILE_TYPES[key]?.tooltip;
      if (hint) hintSet.add(hint);
    });
    const hints = [...hintSet];
    if (hints.length === 0) return ['Incoming Threats'];
    return hints.slice(0, 2);
  }

  _showWaveResultsOverlay(summary) {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    this.overlayInputLocked = true;
    this.scene.setVisible(false, 'UIScene');
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;
    const overlay = this.add.rectangle(cx, cy, WIDTH, HEIGHT, 0x01060e, 0.68).setDepth(70);
    const panel = this.add.rectangle(cx, cy, 620, 470, 0x08182a, 0.96)
      .setStrokeStyle(2, 0x66e8ff, 0.85)
      .setDepth(71);
    const title = this.add.text(cx, cy - 154, `WAVE ${summary.wave} COMPLETE`, {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '34px',
      fontStyle: '700',
      color: '#b9f8ff',
      letterSpacing: 2,
    }).setOrigin(0.5).setDepth(72);

    let selected = false;
    let choiceButtons = [];
    const cardY = cy + 46;
    const drawChoices = () => {
      choiceButtons.forEach((entry) => [entry.bg, entry.title, entry.desc].forEach((o) => o.destroy()));
      choiceButtons = this._getUpgradeChoices(3).map((choice, index) => {
        const x = cx - 190 + index * 190;
        const bg = this.add.rectangle(x, cardY, 174, 120, 0x10263e, 0.97)
          .setStrokeStyle(2, 0x63e7ff, 0.7)
          .setInteractive({ useHandCursor: true })
          .setDepth(72);
        const title = this.add.text(x, cardY - 28, choice.title, {
          fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
          fontSize: '15px',
          fontStyle: '700',
          color: '#d4f8ff',
          align: 'center',
          wordWrap: { width: 150 },
        }).setOrigin(0.5).setDepth(72);
        const desc = this.add.text(x, cardY + 20, choice.desc, {
          fontFamily: '"Exo 2", "Segoe UI", sans-serif',
          fontSize: '12px',
          fontStyle: '600',
          color: '#9ec8df',
          align: 'center',
          wordWrap: { width: 148 },
        }).setOrigin(0.5).setDepth(72);
        return { choice, bg, title, desc };
      });

      choiceButtons.forEach((entry) => {
        entry.bg.on('pointerdown', (_pointer, _localX, _localY, event) => {
          event?.stopPropagation();
          if (selected) return;
          selected = true;
          choiceButtons.forEach((item) => item.bg.disableInteractive().setFillStyle(0x1f3f5f, 0.94));
          this._applyUpgradeChoice(entry.choice);
          continueBg
            .setFillStyle(0x1c4063, 0.95)
            .setStrokeStyle(2, 0x66e8ff, 0.9)
            .setInteractive({ useHandCursor: true });
          continueText.setText('NEXT WAVE').setColor('#d4f8ff');
          continueBg.once('pointerdown', (_nextPointer, _nextLocalX, _nextLocalY, nextEvent) => {
            nextEvent?.stopPropagation();
            goNext();
          });
        });
      });
    };

    const continueBg = this.add.rectangle(cx, cy + 202, 260, 46, 0x2d2c3f, 0.95)
      .setStrokeStyle(2, 0x6a8cab, 0.7)
      .setDepth(72);
    const continueText = this.add.text(cx, cy + 202, 'CHOOSE AN UPGRADE', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '20px',
      fontStyle: '700',
      color: '#9ab5cb',
    }).setOrigin(0.5).setDepth(72);

    const closeOverlay = () => {
      this.scene.setVisible(true, 'UIScene');
      [overlay, panel, title, continueBg, continueText].forEach((o) => o.destroy());
      choiceButtons.forEach((entry) => [entry.bg, entry.title, entry.desc].forEach((o) => o.destroy()));
    };

    const goNext = () => {
      closeOverlay();
      this.missHappenedInCurrentWave = false;
      this.wave += 1;
      this.waveTransitioning = false;
      this._startWaveWithThreatWarning();
      this.input.once('pointerup', () => {
        this.overlayInputLocked = false;
      });
      this.time.delayedCall(160, () => {
        this.overlayInputLocked = false;
      });
    };

    drawChoices();
  }

  _getUpgradeChoices(count) {
    const available = STRAIGHT_UPGRADE_POOL.filter((entry) => {
      const level = this.runUpgradeLevels[entry.id] || 0;
      return level < entry.maxLevel;
    });
    const shuffled = Phaser.Utils.Array.Shuffle(available);
    return shuffled.slice(0, count).map((entry) => ({ ...entry }));
  }

  _applyUpgradeChoice(choice) {
    if (!choice) return;
    const level = (this.runUpgradeLevels[choice.id] || 0) + 1;
    this.runUpgradeLevels[choice.id] = level;

    switch (choice.id) {
      case 'reload_time': {
        const factor = 0.9;
        this.launchers.forEach((launcher) => {
          launcher.baseCooldownMs = Math.max(300, launcher.baseCooldownMs * factor);
          launcher.setCooldownScale(this.comboReloadScale);
        });
        break;
      }
      case 'rocket_speed': {
        const factor = 1.15;
        this.launchers.forEach((launcher) => { launcher.rocketSpeed *= factor; });
        break;
      }
      case 'blast_radius': {
        this.interceptorBlastRadius *= 1.12;
        break;
      }
      case 'precision_bonus': {
        this.runModifiers.precisionMultiplier *= 1.15;
        break;
      }
      case 'city_repair': {
        const heal = 1;
        this.cityHP = Math.min(GAME_CONFIG.CITY_HP, this.cityHP + heal);
        this._updateCityDamageFX();
        break;
      }
      case 'city_armor': {
        this.runModifiers.cityDamageMultiplier = Math.max(0.55, this.runModifiers.cityDamageMultiplier * 0.9);
        break;
      }
      case 'city_shield': {
        this.cityShieldPoints += 1;
        break;
      }
      case 'wave_reward': {
        this.runModifiers.rewardMultiplier += 0.1;
        break;
      }
      case 'intercept_score': {
        this.runModifiers.interceptScoreMultiplier *= 1.15;
        break;
      }
      default:
        break;
    }

    this.events.emit('threatAlert', `${(choice.title || choice.id).toUpperCase()} ONLINE`);
    this.events.emit('stats', {
      score: this.score,
      hp: this.cityHP,
      wave: this.wave,
      destroyed: this.destroyedThisLevel,
      target: this.levelObjective,
      level: this.wave,
    });
  }

  _getComboTier() {
    const tiers = this.comboConfig?.tiers || [];
    let tier = 0;
    tiers.forEach((t, index) => {
      if (this.comboCount >= (t.threshold || 0)) tier = index + 1;
    });
    return tier;
  }

  _updateComboBonuses() {
    const tier = this._getComboTier();
    const tiers = this.comboConfig?.tiers || [];
    const tierCfg = tiers[Math.max(0, tier - 1)];
    this.comboScoreMultiplier = tierCfg?.scoreMultiplier || 1;
    this.comboCreditBonusPerHit = tierCfg?.creditBonus || 0;
    const reloadBoost = Math.min(0.26, tier * 0.06);
    this.comboReloadScale = 1 - reloadBoost;
    this.launchers?.forEach((launcher) => launcher.setCooldownScale(this.comboReloadScale));
    this._emitComboState();
  }

  _emitComboState() {
    this.events.emit('comboState', {
      count: this.comboCount,
      tier: this._getComboTier(),
      scoreMultiplier: this.comboScoreMultiplier,
      creditBonusPerHit: this.comboCreditBonusPerHit,
      reloadBonusPct: Math.round((1 - this.comboReloadScale) * 100),
    });
  }

  _initializeDailyChallenges() {
    const daySeed = Math.floor(new Date().setHours(0, 0, 0, 0) / 86400000);
    const first = daySeed % DAILY_CHALLENGE_POOL.length;
    let second = (daySeed * 7 + 3) % DAILY_CHALLENGE_POOL.length;
    if (second === first) {
      second = (second + 1) % DAILY_CHALLENGE_POOL.length;
    }

    this.dailyChallenges = [DAILY_CHALLENGE_POOL[first], DAILY_CHALLENGE_POOL[second]].map((template) => ({
      ...template,
      progress: 0,
      completed: false,
    }));
  }

  _updateDailyChallengeProgress(type, value, additive = false) {
    let changed = false;
    this.dailyChallenges.forEach((challenge) => {
      if (challenge.type !== type || challenge.completed) return;

      const nextProgress = additive ? challenge.progress + value : value;
      const clampedProgress = Math.max(0, Math.min(challenge.target, nextProgress));
      if (challenge.type === 'streak_hits' || challenge.type === 'waves_without_miss') {
        challenge.progress = clampedProgress;
      } else {
        challenge.progress = Math.max(challenge.progress, clampedProgress);
      }
      if (challenge.progress >= challenge.target) {
        challenge.completed = true;
        addCredits(this, challenge.rewardCredits);
        this.events.emit('dailyChallengeCompleted', challenge);
      }
      changed = true;
    });

    if (changed) {
      this._emitDailyChallenges();
    }
  }

  _emitDailyChallenges() {
    this.events.emit('dailyChallenges', this.dailyChallenges.map((challenge) => ({
      id: challenge.id,
      description: challenge.description,
      progress: challenge.progress,
      target: challenge.target,
      completed: challenge.completed,
      rewardCredits: challenge.rewardCredits,
    })));
  }

  _onMissileImpact(missileSprite) {
    if (this.levelCompleted || this.waveTransitioning || !missileSprite?.active) return;
    const pos = { x: missileSprite.x, y: missileSprite.y };
    const typeKey = missileSprite.getData('typeKey') || 'basic';
    const cityDamage = missileSprite.getData('cityDamage') ?? 1;
    missileSprite.destroy();

    playSfx(this, 'sfx-iranian-impact', 0.5);
    new Explosion(this, pos.x, pos.y, 'impact');
    let damageAfterMitigation = Math.max(1, Math.ceil(cityDamage * this.runModifiers.cityDamageMultiplier));
    if (this.cityShieldPoints > 0) {
      const absorbed = Math.min(this.cityShieldPoints, damageAfterMitigation);
      this.cityShieldPoints -= absorbed;
      damageAfterMitigation -= absorbed;
      if (absorbed > 0) {
        this.events.emit('threatAlert', `CITY SHIELD ABSORBED ${absorbed}`);
      }
    }
    if (damageAfterMitigation > 0) {
      this.cityHP = Math.max(0, this.cityHP - damageAfterMitigation);
    }
    this.missHappenedInCurrentWave = true;
    this.comboCount = 0;
    this.consecutiveHits = 0;
    this.wavesWithoutMissRun = 0;
    this._updateDailyChallengeProgress('streak_hits', 0);
    this._updateDailyChallengeProgress('waves_without_miss', 0);
    this._updateComboBonuses();
    this.events.emit('comboReset');
    this.score = Math.max(0, this.score - GAME_CONFIG.SCORE.MISS_PENALTY);
    this.events.emit('stats', {
      score: this.score,
      hp: this.cityHP,
      wave: this.wave,
      destroyed: this.destroyedThisLevel,
      target: this.levelObjective,
      level: this.wave,
    });
    this.events.emit('impact');
    if (typeKey === 'siege') this.events.emit('threatAlert', 'SIEGE IMPACT - CRITICAL DAMAGE');
    this._tiltCamera(0.016, 240);
    this._updateCityDamageFX();

    if (this.cityHP <= 0) {
      this._gameOver();
    } else {
      this._checkWaveEnd();
    }
  }

  _destroyMissilesInRadius(x, y, radius) {
    const destroyed = [];
    this.missileGroup.group.getChildren().forEach((missile) => {
      if (!missile.active) return;
      const dist = Phaser.Math.Distance.Between(x, y, missile.x, missile.y);
      if (dist <= radius) {
        const hit = this._applyMissileDamage(missile, 1, { x, y });
        if (hit) destroyed.push(hit);
      }
    });
    return destroyed;
  }

  _checkLevelComplete() {
    // Legacy flow replaced by wave-end results + upgrade choices.
  }

  _showLevelCompleteOverlay(nextLevel) {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2 - 22;

    const overlay = this.add.rectangle(WIDTH / 2, cy, WIDTH, HEIGHT, 0x01060e, 0.64).setDepth(60);
    const panel = this.add.rectangle(cx, cy, 390, 210, 0x091a2c, 0.95)
      .setStrokeStyle(3, 0x66e8ff, 0.85)
      .setDepth(61);
    const title = this.add.text(cx, cy - 64, `WAVE ${this.level} COMPLETED`, {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '30px',
      fontStyle: '700',
      color: '#aef6ff',
    }).setOrigin(0.5).setDepth(62);
    const reward = this.add.text(cx, cy - 18, `REWARD: +${this.levelCompletionReward} CREDITS`, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '21px',
      fontStyle: '600',
      color: '#8fffd4',
    }).setOrigin(0.5).setDepth(62);
    const nextInfo = this.add.text(cx, cy + 14, `NEXT WAVE: ${nextLevel}`, {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '19px',
      fontStyle: '600',
      color: '#95c9df',
    }).setOrigin(0.5).setDepth(62);

    const btnNext = this._createOverlayButton(cx - 82, cy + 66, 138, 44, 'NEXT', () => {
      this.scene.stop('UIScene');
      this.scene.restart();
    });

    const btnStore = this._createOverlayButton(cx + 82, cy + 66, 138, 44, 'STORE', () => {
      this.scene.stop('UIScene');
      this.scene.start('StoreScene');
    });

    [overlay, panel, title, reward, nextInfo, ...btnNext, ...btnStore].forEach((obj) => obj.setDepth(62));
  }

  _createOverlayButton(x, y, width, height, label, onClick) {
    const bg = this.add.rectangle(x, y, width, height, 0x13304a, 0.95)
      .setStrokeStyle(2, 0x6de9ff, 0.85)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '26px',
      fontStyle: '700',
      color: '#d6f6ff',
      letterSpacing: 1.2,
    }).setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(0x1b4466, 0.98));
    bg.on('pointerout', () => bg.setFillStyle(0x13304a, 0.95));
    bg.on('pointerdown', onClick);
    return [bg, txt];
  }

  _gameOver() {
    this.levelCompleted = true;
    this.waveTransitioning = false;
    this.spawnTimer?.remove(false);
    this.preWaveStartCall?.remove(false);
    this.preWaveAlertCall?.remove(false);
    this.input.off('pointerdown', this._onPlayerFire, this);
    this.time.delayedCall(1200, () => {
      this.scene.stop('UIScene');
      this.scene.start('GameOverScene', { score: this.score, wave: this.wave });
    });
  }

  _cullOffscreen() {
    this.interceptorGroup.getChildren().forEach((c) => {
      if (c.y < -50 || c.x < -50 || c.x > GAME_CONFIG.WIDTH + 50) c.destroy();
    });
  }

  _tiltCamera(maxRadians, durationMs) {
    const cam = this.cameras.main;
    if (!cam) return;

    this.tweens.killTweensOf(cam);
    const direction = Math.random() > 0.5 ? 1 : -1;
    const target = maxRadians * direction;

    this.tweens.add({
      targets: cam,
      rotation: target,
      duration: durationMs,
      ease: 'Sine.easeOut',
      yoyo: true,
      onComplete: () => {
        cam.rotation = 0;
      },
    });
  }

  _buildCityDamageFX(WIDTH, HEIGHT) {
    this.cityDamageOverlay = this.add.rectangle(
      WIDTH / 2,
      HEIGHT * 0.74,
      WIDTH,
      HEIGHT * 0.52,
      0x1b0d12,
      0,
    ).setDepth(1);

    const smokePoints = [
      { x: WIDTH * 0.46, y: HEIGHT * 0.73 },
      { x: WIDTH * 0.62, y: HEIGHT * 0.77 },
      { x: WIDTH * 0.78, y: HEIGHT * 0.75 },
    ];

    this.citySmokeEmitters = smokePoints.map((p) => this.add.particles(p.x, p.y, 'particle', {
      speed: { min: 8, max: 30 },
      angle: { min: 250, max: 290 },
      scale: { start: 0.9, end: 1.8 },
      alpha: { start: 0.18, end: 0 },
      lifespan: 1900,
      frequency: 260,
      tint: [0x1f1f1f, 0x2d2d2d, 0x3a3a3a],
      emitting: false,
    }).setDepth(2));
  }

  _buildCityLifeFX(WIDTH, HEIGHT) {
    this.cityLifeGraphics = this.add.graphics().setDepth(0.8);
    this.cityLifeTime = 0;

    this.cityBuildings = [];
    let x = WIDTH * 0.33;
    while (x < WIDTH - 10) {
      const w = Phaser.Math.Between(18, 44);
      const h = Phaser.Math.Between(66, 165);
      const yTop = HEIGHT * 0.9 - h;
      const windows = [];
      const cols = Math.max(2, Math.floor((w - 6) / 8));
      const rows = Math.max(3, Math.floor((h - 10) / 10));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          windows.push({
            x: x + 4 + c * 8,
            y: yTop + 5 + r * 10,
            phase: Math.random() * Math.PI * 2,
            speed: Phaser.Math.FloatBetween(1.8, 3.8),
            base: Phaser.Math.FloatBetween(0.28, 0.85),
          });
        }
      }

      this.cityBuildings.push({
        x,
        yTop,
        w,
        h,
        damageThreshold: Phaser.Math.FloatBetween(0.18, 0.95),
        windows,
      });
      x += w + Phaser.Math.Between(6, 14);
    }
  }

  _renderCityLife(delta = 16) {
    if (!this.cityLifeGraphics) return;
    this.cityLifeTime += delta / 1000;

    const hpRatio = Phaser.Math.Clamp(this.cityHP / GAME_CONFIG.CITY_HP, 0, 1);
    const g = this.cityLifeGraphics;
    g.clear();

    this.cityBuildings.forEach((b) => {
      const buildingAlive = hpRatio >= b.damageThreshold;
      g.fillStyle(buildingAlive ? 0x0f1e31 : 0x0a1422, 0.78);
      g.fillRect(b.x, b.yTop, b.w, b.h);

      if (!buildingAlive) {
        g.fillStyle(0x4a1118, 0.35);
        g.fillRect(b.x + 2, b.yTop + 4, b.w - 4, 6);
        return;
      }

      b.windows.forEach((window) => {
        const twinkle = (Math.sin(this.cityLifeTime * window.speed + window.phase) + 1) * 0.5;
        const alpha = (0.15 + twinkle * 0.75) * window.base * (0.45 + hpRatio * 0.55);
        const color = twinkle > 0.55 ? 0xffe3a1 : 0x95dcff;
        g.fillStyle(color, alpha);
        g.fillRect(window.x, window.y, 3, 5);
      });
    });
  }

  _setupCityAmbienceAudio() {
    const settings = getAudioSettings(this);
    const ctx = this.sound?.context;
    if (!ctx || settings.muted) return;

    try {
      this.cityAmbienceGain = ctx.createGain();
      this.cityAmbienceGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.cityAmbienceGain.connect(ctx.destination);

      const droneA = ctx.createOscillator();
      const droneB = ctx.createOscillator();
      droneA.type = 'triangle';
      droneB.type = 'sine';
      droneA.frequency.setValueAtTime(52, ctx.currentTime);
      droneB.frequency.setValueAtTime(79, ctx.currentTime);

      droneA.connect(this.cityAmbienceGain);
      droneB.connect(this.cityAmbienceGain);
      droneA.start();
      droneB.start();
      this.cityAmbienceOscillators = [droneA, droneB];
      this._syncCityAmbienceIntensity();
    } catch (_e) {
      this.cityAmbienceGain = null;
      this.cityAmbienceOscillators = null;
    }
  }

  _syncCityAmbienceIntensity() {
    if (!this.cityAmbienceGain) return;
    const settings = getAudioSettings(this);
    const ctx = this.sound?.context;
    if (!ctx) return;
    if (settings.muted || ctx.state === 'suspended') {
      this.cityAmbienceGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      return;
    }

    const damageRatio = 1 - (this.cityHP / GAME_CONFIG.CITY_HP);
    const target = (0.004 + damageRatio * 0.012) * settings.sfxVolume;
    this.cityAmbienceGain.gain.cancelScheduledValues(ctx.currentTime);
    this.cityAmbienceGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), ctx.currentTime + 0.25);
  }

  _teardownCityAmbienceAudio() {
    if (this.cityAmbienceOscillators) {
      this.cityAmbienceOscillators.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch (_e) {
          // no-op
        }
      });
    }
    if (this.cityAmbienceGain) {
      try {
        this.cityAmbienceGain.disconnect();
      } catch (_e) {
        // no-op
      }
    }
    this.cityAmbienceOscillators = null;
    this.cityAmbienceGain = null;
  }

  _handleIntegrityThresholds(ratio) {
    const concern = (this.gameTuning?.concernThreshold ?? 75) / 100;
    const critical = (this.gameTuning?.criticalThreshold ?? 50) / 100;
    const panic = (this.gameTuning?.panicThreshold ?? 25) / 100;
    if (ratio <= concern && !this.integrityWarningsShown.seventyFive) {
      this.integrityWarningsShown.seventyFive = true;
      this.events.emit('threatAlert', 'CITY INTEGRITY 75% - STAY SHARP');
    }
    if (ratio <= critical && !this.integrityWarningsShown.fifty) {
      this.integrityWarningsShown.fifty = true;
      this.events.emit('threatAlert', 'CITY INTEGRITY 50% - PRESSURE RISING');
    }
    if (ratio <= panic && !this.integrityWarningsShown.twentyFive) {
      this.integrityWarningsShown.twentyFive = true;
      this.events.emit('threatAlert', 'PANIC MODE - CITY CRITICAL');
    }
  }

  _updateCityDamageFX() {
    const ratio = 1 - (this.cityHP / GAME_CONFIG.CITY_HP);
    if (this.cityDamageOverlay) {
      this.cityDamageOverlay.setAlpha(ratio * 0.5);
    }

    if (!this.citySmokeEmitters) return;
    this.citySmokeEmitters.forEach((emitter, index) => {
      const shouldEmit = ratio > 0.2 + index * 0.18;
      if (shouldEmit) {
        if (typeof emitter.start === 'function') emitter.start();
        else emitter.emitting = true;
      } else if (typeof emitter.stop === 'function') {
        emitter.stop();
      } else {
        emitter.emitting = false;
      }

      if (shouldEmit) {
        const freq = Math.max(100, 260 - Math.floor(ratio * 140));
        if (typeof emitter.setFrequency === 'function') emitter.setFrequency(freq);
        else emitter.frequency = freq;
      }
    });
    this._handleIntegrityThresholds(this.cityHP / GAME_CONFIG.CITY_HP);
    this._syncCityAmbienceIntensity();
  }
}
