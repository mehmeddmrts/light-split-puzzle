import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Platform,
  Dimensions,
} from 'react-native';
import Svg, {
  Rect,
  Line,
  Circle,
  Polygon,
  G,
  Path,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';

// ============================================================================
// LIGHT SPLIT PUZZLE (PRİZMA) — Expo React Native Edition
// ============================================================================
const GRID = 6;
const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const OPP = [2, 3, 0, 1];

// RGB Bitmask Colors
const C_RED = 1;
const C_GREEN = 2;
const C_BLUE = 4;
const C_YELLOW = 3;
const C_PURPLE = 5;
const C_CYAN = 6;
const C_WHITE = 7;

const COLOR_MAP = {
  1: { hex: '#FF3B6B', glow: 'rgba(255, 59, 107, 0.38)', name: 'Kırmızı' },
  2: { hex: '#00E676', glow: 'rgba(0, 230, 118, 0.38)', name: 'Yeşil' },
  4: { hex: '#3B82F6', glow: 'rgba(59, 130, 246, 0.42)', name: 'Mavi' },
  3: { hex: '#FFD600', glow: 'rgba(255, 214, 0, 0.40)', name: 'Sarı' },
  5: { hex: '#D946EF', glow: 'rgba(217, 70, 239, 0.42)', name: 'Mor' },
  6: { hex: '#00E5FF', glow: 'rgba(0, 229, 255, 0.40)', name: 'Turkuaz' },
  7: { hex: '#F8FAFC', glow: 'rgba(226, 240, 255, 0.45)', name: 'Beyaz' },
};

const PORTAL_COLORS = {
  A: { outer: '#A855F7', inner: '#38BDF8' },
  B: { outer: '#F59E0B', inner: '#EC4899' },
};

function reflectDir(dir, rot) {
  return rot === 0 ? [1, 0, 3, 2][dir] : [3, 2, 1, 0][dir];
}

function triggerHaptic(type = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (type === 'light') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (type === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (type === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  } catch (_) {}
}

// 8 Mathematically Verified Progressive Levels
const LEVELS = [
  {
    id: 1,
    name: 'İlk Yansıma',
    tag: 'Ayna',
    desc: 'Aynalara dokunarak 90° döndür ve beyaz ışını kristale ulaştır.',
    tiles: [
      { r: 5, c: 0, type: 'source', dir: 1, color: C_WHITE },
      { r: 5, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 2, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 2, c: 5, type: 'mirror', rot: 1, sol: 0 },
      { r: 0, c: 5, type: 'target', color: C_WHITE },
      { r: 1, c: 2, type: 'wall' },
      { r: 3, c: 4, type: 'wall' },
    ],
  },
  {
    id: 2,
    name: 'Işığı Böl',
    tag: 'Prizma',
    desc: 'Yarı saydam prizma ışığı hem geçirir hem yansıtır. İki kristali aynı anda yak.',
    tiles: [
      { r: 3, c: 0, type: 'source', dir: 1, color: C_WHITE },
      { r: 3, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 1, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 5, type: 'target', color: C_WHITE },
      { r: 3, c: 4, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 4, type: 'target', color: C_WHITE },
      { r: 0, c: 2, type: 'wall' },
      { r: 3, c: 5, type: 'wall' },
    ],
  },
  {
    id: 3,
    name: 'Mor Işın',
    tag: 'RGB Karışım',
    desc: 'Beyaz ışığı böl, Kırmızı ve Mavi filtrelerden geçirip Mor kristalde birleştir.',
    tiles: [
      { r: 3, c: 0, type: 'source', dir: 1, color: C_WHITE },
      { r: 3, c: 1, type: 'splitter', rot: 1, sol: 0 },
      { r: 1, c: 1, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 2, type: 'filter', color: C_RED },
      { r: 1, c: 4, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 2, type: 'filter', color: C_BLUE },
      { r: 3, c: 4, type: 'target', color: C_PURPLE },
      { r: 5, c: 1, type: 'wall' },
      { r: 1, c: 5, type: 'wall' },
    ],
  },
  {
    id: 4,
    name: 'Üçlü Spektrum',
    tag: 'İleri RGB',
    desc: 'Tek kaynaktan Yeşil ışığı paylaştırarak Sarı ve Turkuaz kristalleri yak.',
    tiles: [
      { r: 0, c: 1, type: 'source', dir: 2, color: C_WHITE },
      { r: 1, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 1, type: 'filter', color: C_GREEN },
      { r: 3, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 5, c: 1, type: 'mirror', rot: 1, sol: 1 },
      { r: 1, c: 4, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 4, type: 'filter', color: C_RED },
      { r: 3, c: 4, type: 'target', color: C_YELLOW },
      { r: 1, c: 5, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 5, type: 'filter', color: C_BLUE },
      { r: 5, c: 5, type: 'mirror', rot: 1, sol: 0 },
      { r: 5, c: 4, type: 'target', color: C_CYAN },
    ],
  },
  {
    id: 5,
    name: 'Portal Kırılması',
    tag: 'Portal + RGB',
    desc: 'Mor ışını portaldan duvarın ötesine geçirip Yeşil ile birleştirerek Beyaz elde et.',
    tiles: [
      { r: 0, c: 1, type: 'source', dir: 2, color: C_RED },
      { r: 2, c: 0, type: 'source', dir: 1, color: C_BLUE },
      { r: 2, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 2, type: 'portal', pair: 'A' },
      { r: 4, c: 1, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 0, type: 'target', color: C_PURPLE },
      { r: 0, c: 3, type: 'wall' },
      { r: 1, c: 3, type: 'wall' },
      { r: 2, c: 3, type: 'wall' },
      { r: 3, c: 3, type: 'wall' },
      { r: 4, c: 3, type: 'wall' },
      { r: 5, c: 3, type: 'wall' },
      { r: 1, c: 4, type: 'portal', pair: 'A' },
      { r: 1, c: 5, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 5, type: 'target', color: C_WHITE },
      { r: 5, c: 4, type: 'source', dir: 0, color: C_GREEN },
      { r: 4, c: 4, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 5, type: 'mirror', rot: 1, sol: 0 },
    ],
  },
  {
    id: 6,
    name: 'Kesişen Renkler',
    tag: 'Çift Karışım',
    desc: 'Kırmızı ışını ikiye böl; bir kolu Yeşil ile Sarı, diğer kolu Mavi ile Mor yapsın.',
    tiles: [
      { r: 0, c: 2, type: 'source', dir: 2, color: C_RED },
      { r: 2, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 2, c: 0, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 0, type: 'target', color: C_YELLOW },
      { r: 4, c: 2, type: 'mirror', rot: 0, sol: 1 },
      { r: 4, c: 4, type: 'target', color: C_PURPLE },
      { r: 5, c: 1, type: 'source', dir: 0, color: C_GREEN },
      { r: 4, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 0, c: 5, type: 'source', dir: 3, color: C_BLUE },
      { r: 0, c: 4, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 0, type: 'wall' },
      { r: 2, c: 5, type: 'wall' },
      { r: 5, c: 4, type: 'wall' },
    ],
  },
  {
    id: 7,
    name: 'Çift Portal',
    tag: '2 Portal',
    desc: 'İki ayrı portal çiftini kullanarak Kırmızı ve Yeşil ışınları duvarın altına indir.',
    tiles: [
      { r: 0, c: 0, type: 'source', dir: 1, color: C_WHITE },
      { r: 0, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 1, c: 1, type: 'filter', color: C_GREEN },
      { r: 2, c: 1, type: 'portal', pair: 'B' },
      { r: 0, c: 2, type: 'filter', color: C_RED },
      { r: 0, c: 4, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 4, type: 'portal', pair: 'A' },
      { r: 3, c: 0, type: 'wall' },
      { r: 3, c: 1, type: 'wall' },
      { r: 3, c: 2, type: 'wall' },
      { r: 3, c: 3, type: 'wall' },
      { r: 3, c: 4, type: 'wall' },
      { r: 3, c: 5, type: 'wall' },
      { r: 4, c: 1, type: 'portal', pair: 'B' },
      { r: 5, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 4, c: 2, type: 'target', color: C_CYAN },
      { r: 4, c: 3, type: 'source', dir: 3, color: C_BLUE },
      { r: 4, c: 4, type: 'portal', pair: 'A' },
      { r: 5, c: 4, type: 'target', color: C_YELLOW },
    ],
  },
  {
    id: 8,
    name: 'Büyük Prizma',
    tag: 'Final',
    desc: 'Merkezdeki monolitin etrafında 3 ana rengi bölüp Mor, Sarı ve Turkuaz halkasını kur.',
    tiles: [
      { r: 0, c: 1, type: 'source', dir: 2, color: C_RED },
      { r: 1, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 4, c: 1, type: 'target', color: C_PURPLE },
      { r: 1, c: 4, type: 'target', color: C_YELLOW },
      { r: 5, c: 5, type: 'source', dir: 3, color: C_GREEN },
      { r: 5, c: 4, type: 'splitter', rot: 0, sol: 1 },
      { r: 5, c: 2, type: 'target', color: C_CYAN },
      { r: 2, c: 0, type: 'source', dir: 2, color: C_BLUE },
      { r: 4, c: 0, type: 'splitter', rot: 0, sol: 1 },
      { r: 5, c: 0, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 2, type: 'wall' },
      { r: 2, c: 3, type: 'wall' },
      { r: 3, c: 2, type: 'wall' },
      { r: 3, c: 3, type: 'wall' },
    ],
  },
];

function buildGrid(levelObj, randomize = false) {
  const g = Array.from({ length: GRID }, () => Array(GRID).fill(null));
  for (const t of levelObj.tiles) {
    const copy = { ...t };
    if (randomize && (copy.type === 'mirror' || copy.type === 'splitter')) {
      copy.rot = Math.random() < 0.5 ? 0 : 1;
    }
    g[t.r][t.c] = copy;
  }
  if (randomize) {
    // Ensure not already solved on spawn
    const check = computeRays(g);
    if (check.allSolved) {
      for (const t of levelObj.tiles) {
        if (t.type === 'mirror' || t.type === 'splitter') {
          g[t.r][t.c].rot = 1 - g[t.r][t.c].rot;
          break;
        }
      }
    }
  }
  return g;
}

function findPairedPortal(grid, r, c, pair) {
  for (let rr = 0; rr < GRID; rr++) {
    for (let cc = 0; cc < GRID; cc++) {
      const t = grid[rr][cc];
      if (t && t.type === 'portal' && t.pair === pair && (rr !== r || cc !== c)) {
        return { r: rr, c: cc };
      }
    }
  }
  return null;
}

function computeRays(grid) {
  const cellEdges = Array.from({ length: GRID }, () =>
    Array.from({ length: GRID }, () => [0, 0, 0, 0])
  );
  const targetHits = {};
  const queue = [];
  const visited = new Set();

  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const t = grid[r][c];
      if (t && t.type === 'source') {
        queue.push({ r, c, dir: t.dir, color: t.color });
      }
    }
  }

  let safety = 0;
  while (queue.length > 0 && safety < 450) {
    safety++;
    const { r, c, dir, color } = queue.shift();
    if (!color) continue;
    const key = `${r},${c},${dir},${color}`;
    if (visited.has(key)) continue;
    visited.add(key);

    cellEdges[r][c][dir] |= color;

    const nr = r + DR[dir];
    const nc = c + DC[dir];
    if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) continue;

    const nextTile = grid[nr][nc];
    if (nextTile && nextTile.type === 'wall') continue;

    cellEdges[nr][nc][OPP[dir]] |= color;

    if (!nextTile) {
      queue.push({ r: nr, c: nc, dir, color });
    } else if (nextTile.type === 'target') {
      const tk = `${nr},${nc}`;
      targetHits[tk] = (targetHits[tk] || 0) | color;
    } else if (nextTile.type === 'mirror') {
      queue.push({ r: nr, c: nc, dir: reflectDir(dir, nextTile.rot), color });
    } else if (nextTile.type === 'splitter') {
      queue.push({ r: nr, c: nc, dir, color });
      queue.push({ r: nr, c: nc, dir: reflectDir(dir, nextTile.rot), color });
    } else if (nextTile.type === 'filter') {
      const filtered = color & nextTile.color;
      if (filtered) queue.push({ r: nr, c: nc, dir, color: filtered });
    } else if (nextTile.type === 'portal') {
      const exit = findPairedPortal(grid, nr, nc, nextTile.pair);
      if (exit) queue.push({ r: exit.r, c: exit.c, dir, color });
    }
  }

  const targets = [];
  let allSolved = true;
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const t = grid[r][c];
      if (t && t.type === 'target') {
        const hit = targetHits[`${r},${c}`] || 0;
        const solved = hit === t.color;
        if (!solved) allSolved = false;
        targets.push({ r, c, req: t.color, hit, solved });
      }
    }
  }

  return { cellEdges, targetHits, targets, allSolved: allSolved && targets.length > 0 };
}

export default function App() {
  const screenWidth = Dimensions.get('window').width;
  const boardSize = Math.min(screenWidth - 32, 372);
  const cell = boardSize / GRID;

  const [mode, setMode] = useState('journey'); // 'journey' | 'sprint'
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState(() => buildGrid(LEVELS[0]));
  const [moves, setMoves] = useState(0);
  const [completed, setCompleted] = useState({});
  const [hintCell, setHintCell] = useState(null);
  const [showWin, setShowWin] = useState(false);

  // Sprint State
  const [sprintTime, setSprintTime] = useState(60);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintBest, setSprintBest] = useState(0);
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintOver, setSprintOver] = useState(false);

  const prevSolvedCountRef = useRef(0);
  const winTimeoutRef = useRef(null);

  const rayState = useMemo(() => computeRays(grid), [grid]);

  const startJourneyLevel = useCallback((idx) => {
    if (winTimeoutRef.current) clearTimeout(winTimeoutRef.current);
    setMode('journey');
    setSprintActive(false);
    setSprintOver(false);
    setLevelIdx(idx);
    setGrid(buildGrid(LEVELS[idx]));
    setMoves(0);
    setHintCell(null);
    setShowWin(false);
    prevSolvedCountRef.current = 0;
  }, []);

  const startSprint = useCallback(() => {
    if (winTimeoutRef.current) clearTimeout(winTimeoutRef.current);
    const firstIdx = Math.floor(Math.random() * LEVELS.length);
    setMode('sprint');
    setLevelIdx(firstIdx);
    setGrid(buildGrid(LEVELS[firstIdx], true));
    setMoves(0);
    setHintCell(null);
    setShowWin(false);
    setSprintTime(60);
    setSprintScore(0);
    setSprintOver(false);
    setSprintActive(true);
    prevSolvedCountRef.current = 0;
  }, []);

  // Sprint Countdown
  useEffect(() => {
    if (mode !== 'sprint' || !sprintActive || sprintOver) return;
    const id = setInterval(() => {
      setSprintTime((t) => {
        if (t <= 1) {
          clearInterval(id);
          setSprintActive(false);
          setSprintOver(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, sprintActive, sprintOver]);

  // Target haptic + Win detection
  useEffect(() => {
    const solvedCount = rayState.targets.filter((t) => t.solved).length;
    if (solvedCount > prevSolvedCountRef.current && !rayState.allSolved) {
      triggerHaptic('medium');
    }
    prevSolvedCountRef.current = solvedCount;

    if (rayState.allSolved && !showWin && !sprintOver) {
      triggerHaptic('success');
      if (mode === 'journey') {
        setCompleted((prev) => ({ ...prev, [levelIdx]: true }));
        winTimeoutRef.current = setTimeout(() => setShowWin(true), 360);
      } else if (mode === 'sprint' && sprintActive) {
        setSprintScore((s) => {
          const next = s + 1;
          setSprintBest((b) => Math.max(b, next));
          return next;
        });
        setSprintTime((t) => Math.min(99, t + 6));
        winTimeoutRef.current = setTimeout(() => {
          let nextIdx = Math.floor(Math.random() * LEVELS.length);
          if (nextIdx === levelIdx) nextIdx = (nextIdx + 1) % LEVELS.length;
          setLevelIdx(nextIdx);
          setGrid(buildGrid(LEVELS[nextIdx], true));
          setMoves(0);
          setHintCell(null);
          prevSolvedCountRef.current = 0;
        }, 380);
      }
    }
  }, [rayState, mode, levelIdx, showWin, sprintActive, sprintOver]);

  const handleCellPress = (r, c) => {
    if (showWin || sprintOver) return;
    const t = grid[r][c];
    if (!t || (t.type !== 'mirror' && t.type !== 'splitter')) return;

    triggerHaptic('light');
    setHintCell(null);
    setMoves((m) => m + 1);
    setGrid((prev) => {
      const next = prev.map((row) => row.slice());
      next[r][c] = { ...t, rot: 1 - t.rot };
      return next;
    });
  };

  const handleHint = () => {
    if (showWin || sprintOver) return;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const t = grid[r][c];
        if (t && (t.type === 'mirror' || t.type === 'splitter') && t.rot !== t.sol) {
          triggerHaptic('medium');
          setHintCell(`${r},${c}`);
          setMoves((m) => m + 1);
          setGrid((prev) => {
            const next = prev.map((row) => row.slice());
            next[r][c] = { ...t, rot: t.sol };
            return next;
          });
          return;
        }
      }
    }
  };

  const currentLevel = LEVELS[levelIdx];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#060A12" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logoBox}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Polygon
                  points="12,3 21,19 3,19"
                  stroke="#38BDF8"
                  strokeWidth={2.2}
                  fill="rgba(56,189,248,0.18)"
                />
                <Line x1="2" y1="13" x2="8.5" y2="13" stroke="#F8FAFC" strokeWidth={2} />
                <Line x1="15.5" y1="12" x2="22" y2="9" stroke="#FF3B6B" strokeWidth={2} />
                <Line x1="16" y1="14.5" x2="22" y2="17.5" stroke="#3B82F6" strokeWidth={2} />
              </Svg>
            </View>
            <View>
              <Text style={styles.brandTitle}>LIGHT SPLIT</Text>
              <Text style={styles.brandSub}>Prizma Optik Bulmaca</Text>
            </View>
          </View>

          <View style={styles.modeSwitch}>
            <Pressable
              onPress={() => startJourneyLevel(levelIdx)}
              style={[styles.modeBtn, mode === 'journey' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeBtnText, mode === 'journey' && styles.modeBtnTextActive]}>
                Yolculuk
              </Text>
            </Pressable>
            <Pressable
              onPress={startSprint}
              style={[styles.modeBtn, mode === 'sprint' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeBtnText, mode === 'sprint' && styles.modeBtnTextActive]}>
                ⚡ 60s Sprint
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Sub-bar: Level Tabs OR Sprint HUD */}
        {mode === 'journey' ? (
          <View style={styles.levelRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.levelTabs}>
              {LEVELS.map((lvl, idx) => {
                const active = idx === levelIdx;
                const done = !!completed[idx];
                return (
                  <Pressable
                    key={lvl.id}
                    onPress={() => startJourneyLevel(idx)}
                    style={[
                      styles.lvlBtn,
                      done && !active && styles.lvlBtnDone,
                      active && styles.lvlBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.lvlBtnText,
                        done && !active && styles.lvlBtnTextDone,
                        active && styles.lvlBtnTextActive,
                      ]}
                    >
                      {lvl.id}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.movePill}>
              <Text style={styles.moveText}>Hamle: {moves}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.sprintBar}>
            <View style={styles.sprintStat}>
              <Text style={styles.sprintLabel}>SÜRE</Text>
              <Text style={[styles.sprintVal, sprintTime <= 10 && { color: '#FF3B6B' }]}>
                {sprintTime}s
              </Text>
            </View>
            <View style={styles.sprintStat}>
              <Text style={styles.sprintLabel}>ÇÖZÜLEN</Text>
              <Text style={[styles.sprintVal, { color: '#38BDF8' }]}>{sprintScore}</Text>
            </View>
            <View style={styles.sprintStat}>
              <Text style={styles.sprintLabel}>REKOR</Text>
              <Text style={[styles.sprintVal, { color: '#34D399' }]}>{sprintBest}</Text>
            </View>
          </View>
        )}

        {/* Optical Puzzle Stage */}
        <View style={[styles.boardFrame, { width: boardSize, height: boardSize }]}>
          <Svg width={boardSize} height={boardSize}>
            {/* Deep Obsidian Background */}
            <Rect x={0} y={0} width={boardSize} height={boardSize} fill="#080D18" />

            {/* Subtle Grid Lines */}
            {Array.from({ length: GRID - 1 }).map((_, idx) => {
              const p = (idx + 1) * cell;
              return (
                <G key={`grid-${idx}`}>
                  <Line x1={p} y1={0} x2={p} y2={boardSize} stroke="rgba(148,163,184,0.1)" strokeWidth={1} />
                  <Line x1={0} y1={p} x2={boardSize} y2={p} stroke="rgba(148,163,184,0.1)" strokeWidth={1} />
                </G>
              );
            })}

            {/* Center Dots */}
            {Array.from({ length: GRID }).map((_, r) =>
              Array.from({ length: GRID }).map((__, c) => (
                <Circle
                  key={`dot-${r}-${c}`}
                  cx={c * cell + cell / 2}
                  cy={r * cell + cell / 2}
                  r={1.4}
                  fill="rgba(148,163,184,0.18)"
                />
              ))
            )}

            {/* Laser Beams */}
            {rayState.cellEdges.map((row, r) =>
              row.map((dirs, c) => {
                const cx = c * cell + cell / 2;
                const cy = r * cell + cell / 2;
                return dirs.map((mask, d) => {
                  if (!mask) return null;
                  const info = COLOR_MAP[mask];
                  const ex = cx + DC[d] * (cell / 2);
                  const ey = cy + DR[d] * (cell / 2);
                  return (
                    <G key={`beam-${r}-${c}-${d}`}>
                      <Line
                        x1={cx}
                        y1={cy}
                        x2={ex}
                        y2={ey}
                        stroke={info.glow}
                        strokeWidth={11}
                        strokeLinecap="round"
                      />
                      <Line
                        x1={cx}
                        y1={cy}
                        x2={ex}
                        y2={ey}
                        stroke={mask === C_WHITE ? '#FFFFFF' : info.hex}
                        strokeWidth={3.2}
                        strokeLinecap="round"
                      />
                      <Line
                        x1={cx}
                        y1={cy}
                        x2={ex}
                        y2={ey}
                        stroke="rgba(255,255,255,0.75)"
                        strokeWidth={1.1}
                        strokeLinecap="round"
                      />
                    </G>
                  );
                });
              })
            )}

            {/* Optical Tiles */}
            {grid.map((row, r) =>
              row.map((t, c) => {
                if (!t) return null;
                const cx = c * cell + cell / 2;
                const cy = r * cell + cell / 2;
                const isHint = hintCell === `${r},${c}`;

                if (t.type === 'wall') {
                  return (
                    <G key={`tile-${r}-${c}`}>
                      <Rect
                        x={c * cell + 6}
                        y={r * cell + 6}
                        width={cell - 12}
                        height={cell - 12}
                        rx={8}
                        fill="#141D30"
                        stroke="#253452"
                        strokeWidth={1.5}
                      />
                      <Line
                        x1={c * cell + 14}
                        y1={r * cell + cell - 14}
                        x2={c * cell + cell - 14}
                        y2={r * cell + 14}
                        stroke="rgba(148,163,184,0.14)"
                        strokeWidth={1.5}
                      />
                    </G>
                  );
                }

                if (t.type === 'source') {
                  const info = COLOR_MAP[t.color];
                  const deg = [-90, 0, 90, 180][t.dir];
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy}) rotate(${deg})`}>
                      <Circle r={cell * 0.27} fill="#152036" stroke={info.hex} strokeWidth={2.2} />
                      <Polygon points={`${cell * 0.29},0 ${cell * 0.08},-${cell * 0.12} ${cell * 0.08},${cell * 0.12}`} fill={info.hex} />
                    </G>
                  );
                }

                if (t.type === 'mirror') {
                  const deg = t.rot === 0 ? -45 : 45;
                  const len = cell * 0.31;
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy})`}>
                      {isHint && (
                        <Circle r={cell * 0.39} fill="none" stroke="#FACC15" strokeWidth={2.2} />
                      )}
                      <Circle r={cell * 0.33} fill="rgba(30,41,59,0.55)" />
                      <G transform={`rotate(${deg})`}>
                        <Line x1={-len} y1={0} x2={len} y2={0} stroke="#475569" strokeWidth={7} strokeLinecap="round" />
                        <Line x1={-len + 1} y1={0} x2={len - 1} y2={0} stroke="#F8FAFC" strokeWidth={2.8} strokeLinecap="round" />
                      </G>
                    </G>
                  );
                }

                if (t.type === 'splitter') {
                  const deg = t.rot === 0 ? -45 : 45;
                  const len = cell * 0.33;
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy})`}>
                      {isHint && (
                        <Circle r={cell * 0.4} fill="none" stroke="#FACC15" strokeWidth={2.2} />
                      )}
                      <Circle
                        r={cell * 0.33}
                        fill="rgba(56,189,248,0.08)"
                        stroke="rgba(56,189,248,0.3)"
                        strokeWidth={1.2}
                        strokeDasharray="4,4"
                      />
                      <G transform={`rotate(${deg})`}>
                        <Polygon
                          points={`${-len},0 0,-6 ${len},0 0,6`}
                          fill="rgba(56,189,248,0.28)"
                          stroke="#38BDF8"
                          strokeWidth={2}
                        />
                      </G>
                    </G>
                  );
                }

                if (t.type === 'filter') {
                  const info = COLOR_MAP[t.color];
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy})`}>
                      <Circle r={cell * 0.27} fill={info.glow} stroke={info.hex} strokeWidth={2.2} />
                      <Circle cx={-4} cy={-4} r={3} fill="rgba(255,255,255,0.45)" />
                    </G>
                  );
                }

                if (t.type === 'portal') {
                  const pc = PORTAL_COLORS[t.pair] || PORTAL_COLORS.A;
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy})`}>
                      <Circle r={cell * 0.29} fill="rgba(168,85,247,0.12)" stroke={pc.outer} strokeWidth={2.5} strokeDasharray="16,6" />
                      <Circle r={cell * 0.18} fill="none" stroke={pc.inner} strokeWidth={2} strokeDasharray="10,5" />
                    </G>
                  );
                }

                if (t.type === 'target') {
                  const info = COLOR_MAP[t.color];
                  const hit = rayState.targetHits[`${r},${c}`] || 0;
                  const solved = hit === t.color;
                  const s = cell * (solved ? 0.28 : 0.25);
                  const fillCol = solved
                    ? info.hex
                    : hit
                    ? COLOR_MAP[hit].glow
                    : 'rgba(15, 23, 42, 0.9)';
                  return (
                    <G key={`tile-${r}-${c}`} transform={`translate(${cx}, ${cy})`}>
                      {solved && <Circle r={s * 1.35} fill={info.glow} />}
                      <Polygon
                        points={`0,${-s} ${s},0 0,${s} ${-s},0`}
                        fill={fillCol}
                        stroke={info.hex}
                        strokeWidth={solved ? 2.6 : 2}
                      />
                      <Polygon
                        points={`0,${-s * 0.45} ${s * 0.45},0 0,${s * 0.45} ${-s * 0.45},0`}
                        fill={solved ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.14)'}
                      />
                    </G>
                  );
                }
                return null;
              })
            )}
          </Svg>

          {/* Touch Overlay Grid */}
          <View style={styles.touchLayer} pointerEvents="box-none">
            {Array.from({ length: GRID }).map((_, r) => (
              <View key={`tr-${r}`} style={styles.touchRow}>
                {Array.from({ length: GRID }).map((__, c) => (
                  <Pressable
                    key={`tc-${r}-${c}`}
                    style={styles.touchCell}
                    onPress={() => handleCellPress(r, c)}
                  />
                ))}
              </View>
            ))}
          </View>

          {/* Journey Win Overlay */}
          {showWin && mode === 'journey' && (
            <View style={styles.overlay}>
              <View style={styles.winCircle}>
                <Text style={styles.winStar}>✦</Text>
              </View>
              <Text style={styles.winTitle}>
                {levelIdx === LEVELS.length - 1
                  ? 'Tüm Bölümler Tamamlandı!'
                  : `Bölüm ${currentLevel.id} Tamamlandı`}
              </Text>
              <Text style={styles.winSub}>{moves} hamlede optik devre kuruldu.</Text>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => startJourneyLevel((levelIdx + 1) % LEVELS.length)}
              >
                <Text style={styles.primaryBtnText}>
                  {levelIdx === LEVELS.length - 1 ? 'Baştan Oyna ↺' : 'Sonraki Bölüm →'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Sprint Over Overlay */}
          {sprintOver && mode === 'sprint' && (
            <View style={styles.overlay}>
              <View style={styles.winCircle}>
                <Text style={styles.winStar}>⚡</Text>
              </View>
              <Text style={styles.winTitle}>Süre Doldu!</Text>
              <Text style={styles.winSub}>
                {sprintScore} devre çözüldü · Rekor: {sprintBest}
              </Text>
              <Pressable style={styles.primaryBtn} onPress={startSprint}>
                <Text style={styles.primaryBtnText}>Tekrar Yarış ↺</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Controls */}
        <View style={[styles.actionsRow, { width: boardSize }]}>
          <Pressable style={styles.actionBtn} onPress={handleHint}>
            <Text style={styles.actionBtnText}>✦ İpucu</Text>
          </Pressable>
          <Pressable
            style={styles.actionBtn}
            onPress={() => (mode === 'journey' ? startJourneyLevel(levelIdx) : startSprint())}
          >
            <Text style={styles.actionBtnText}>↺ Sıfırla</Text>
          </Pressable>
        </View>

        {/* Info Card */}
        <View style={[styles.card, { width: boardSize }]}>
          <View style={styles.cardHeader}>
            <Text style={styles.badge}>
              {mode === 'journey' ? `BÖLÜM ${currentLevel.id} / ${LEVELS.length}` : 'HIZLI AKIŞ (+6s)'}
            </Text>
            <Text style={styles.tag}>{currentLevel.tag}</Text>
          </View>
          <Text style={styles.lvlName}>{currentLevel.name}</Text>
          <Text style={styles.lvlDesc}>{currentLevel.desc}</Text>

          <View style={styles.divider} />

          <Text style={styles.sectionLabel}>Hedef Kristaller</Text>
          {rayState.targets.map((t, idx) => {
            const reqInfo = COLOR_MAP[t.req];
            const hitInfo = t.hit ? COLOR_MAP[t.hit] : null;
            return (
              <View key={`target-${idx}`} style={styles.targetRow}>
                <View style={styles.targetLeft}>
                  <View style={[styles.diamond, { backgroundColor: reqInfo.hex }]} />
                  <Text style={styles.targetName}>{reqInfo.name}</Text>
                </View>
                <Text style={t.solved ? styles.statusOk : styles.statusWait}>
                  {t.solved ? '✓ Yandı' : hitInfo ? `Gelen: ${hitInfo.name}` : 'Bekliyor'}
                </Text>
              </View>
            );
          })}

          <View style={styles.divider} />

          <Text style={styles.sectionLabel}>RGB Renk Karışımı</Text>
          <View style={styles.legendGrid}>
            <Text style={styles.legendText}>
              <Text style={{ color: '#FF3B6B' }}>●</Text>+<Text style={{ color: '#3B82F6' }}>●</Text>=
              <Text style={{ color: '#E066FF', fontWeight: '700' }}> Mor</Text>
            </Text>
            <Text style={styles.legendText}>
              <Text style={{ color: '#FF3B6B' }}>●</Text>+<Text style={{ color: '#00E676' }}>●</Text>=
              <Text style={{ color: '#FFD600', fontWeight: '700' }}> Sarı</Text>
            </Text>
            <Text style={styles.legendText}>
              <Text style={{ color: '#00E676' }}>●</Text>+<Text style={{ color: '#3B82F6' }}>●</Text>=
              <Text style={{ color: '#00E5FF', fontWeight: '700' }}> Turkuaz</Text>
            </Text>
            <Text style={styles.legendText}>
              <Text style={{ color: '#FF3B6B' }}>●</Text>
              <Text style={{ color: '#00E676' }}>●</Text>
              <Text style={{ color: '#3B82F6' }}>●</Text>=
              <Text style={{ color: '#F8FAFC', fontWeight: '700' }}> Beyaz</Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#060A12',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 16 : 0,
  },
  scroll: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  header: {
    width: '100%',
    maxWidth: 372,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2C47',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#0D1424',
    borderWidth: 1,
    borderColor: '#2A3759',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  brandSub: {
    color: '#94A3B8',
    fontSize: 11,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#0D1424',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#1E2C47',
    padding: 2,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  modeBtnActive: {
    backgroundColor: '#38BDF8',
  },
  modeBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  modeBtnTextActive: {
    color: '#060A12',
  },
  levelRow: {
    width: '100%',
    maxWidth: 372,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  levelTabs: {
    gap: 6,
    paddingVertical: 2,
  },
  lvlBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#0D1424',
    borderWidth: 1,
    borderColor: '#1E2C47',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lvlBtnActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#7DD3FC',
  },
  lvlBtnDone: {
    backgroundColor: 'rgba(16,185,129,0.16)',
    borderColor: 'rgba(52,211,153,0.45)',
  },
  lvlBtnText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  lvlBtnTextActive: {
    color: '#060A12',
  },
  lvlBtnTextDone: {
    color: '#34D399',
  },
  movePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#0D1424',
    borderWidth: 1,
    borderColor: '#1E2C47',
  },
  moveText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  sprintBar: {
    width: '100%',
    maxWidth: 372,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0D1424',
    borderWidth: 1,
    borderColor: '#1E2C47',
  },
  sprintStat: {
    alignItems: 'center',
  },
  sprintLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sprintVal: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
  },
  boardFrame: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E2C47',
    backgroundColor: '#080D18',
    position: 'relative',
  },
  touchLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  touchRow: {
    flex: 1,
    flexDirection: 'row',
  },
  touchCell: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(6, 10, 18, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  winCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(16,185,129,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  winStar: {
    color: '#34D399',
    fontSize: 22,
  },
  winTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  winSub: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 8,
  },
  primaryBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#060A12',
    fontWeight: '800',
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#111B30',
    borderWidth: 1,
    borderColor: '#1E2C47',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#0D1424',
    borderWidth: 1,
    borderColor: '#1E2C47',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  tag: {
    color: '#94A3B8',
    fontSize: 11,
  },
  lvlName: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  lvlDesc: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
  },
  divider: {
    height: 1,
    backgroundColor: '#1E2C47',
    marginVertical: 6,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  targetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  targetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  diamond: {
    width: 11,
    height: 11,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  targetName: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  statusOk: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
  statusWait: {
    color: '#94A3B8',
    fontSize: 12,
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendText: {
    color: '#94A3B8',
    fontSize: 12,
    width: '45%',
  },
});
