import {
  BoardNode,
  BoardPiece,
  BoardState,
  FormationStyle,
  FULL_PIECE_LIST,
  NodeKind,
  PIECE_META,
  PieceKind,
  Seat,
  isEnemy,
} from './types';

export const nodeId = (r: number, c: number): string => `${r},${c}`;

export function campLocalToGlobal(seat: Seat, lr: number, lc: number): [number, number] {
  if (seat === 0) return [11 + lr, 6 + lc]; // South
  if (seat === 2) return [5 - lr, 10 - lc]; // North
  if (seat === 3) return [10 - lc, 5 - lr]; // West
  return [6 + lc, 11 + lr];                 // East (seat 1)
}

function isCampCell(lr: number, lc: number): boolean {
  return (
    (lr === 1 && lc === 1) ||
    (lr === 1 && lc === 3) ||
    (lr === 2 && lc === 2) ||
    (lr === 3 && lc === 1) ||
    (lr === 3 && lc === 3)
  );
}

function isHqCell(lr: number, lc: number): boolean {
  return lr === 5 && (lc === 1 || lc === 3);
}

function isLocalRail(lr: number, lc: number): boolean {
  if (lr === 5) return false;
  return lr === 0 || lr === 4 || lc === 0 || lc === 4;
}

export interface BoardTopology {
  nodes: Record<string, BoardNode>;
  nodeList: BoardNode[];
  roadAdj: Record<string, string[]>;
  railAdj: Record<string, string[]>;
  campNodesBySeat: Record<Seat, BoardNode[]>;
  cornerPairs: Array<[string, string]>;
}

function addUndirected(map: Record<string, Set<string>>, a: string, b: string) {
  if (a === b) return;
  if (!map[a]) map[a] = new Set();
  if (!map[b]) map[b] = new Set();
  map[a].add(b);
  map[b].add(a);
}

function buildTopology(): BoardTopology {
  const nodes: Record<string, BoardNode> = {};
  const roadSets: Record<string, Set<string>> = {};
  const railSets: Record<string, Set<string>> = {};
  const campNodesBySeat: Record<Seat, BoardNode[]> = { 0: [], 1: [], 2: [], 3: [] };

  const registerNode = (node: BoardNode) => {
    nodes[node.id] = node;
    if (!roadSets[node.id]) roadSets[node.id] = new Set();
    if (!railSets[node.id]) railSets[node.id] = new Set();
  };

  // 1. 4 player camps (4 * 30 = 120 nodes)
  for (const seat of [0, 1, 2, 3] as Seat[]) {
    for (let lr = 0; lr < 6; lr++) {
      for (let lc = 0; lc < 5; lc++) {
        const [r, c] = campLocalToGlobal(seat, lr, lc);
        const kind: NodeKind = isCampCell(lr, lc) ? 'camp' : isHqCell(lr, lc) ? 'hq' : 'normal';
        const node: BoardNode = {
          id: nodeId(r, c),
          r,
          c,
          kind,
          ownerSeat: seat,
          lr,
          lc,
          isRail: isLocalRail(lr, lc),
        };
        registerNode(node);
        campNodesBySeat[seat].push(node);
      }
    }

    // Internal orthogonal road & rail connections
    for (let lr = 0; lr < 6; lr++) {
      for (let lc = 0; lc < 5; lc++) {
        const idA = nodeId(...campLocalToGlobal(seat, lr, lc));
        const neighbors: Array<[number, number]> = [
          [lr + 1, lc],
          [lr, lc + 1],
        ];
        for (const [nr, nc] of neighbors) {
          if (nr < 6 && nc < 5) {
            const idB = nodeId(...campLocalToGlobal(seat, nr, nc));
            addUndirected(roadSets, idA, idB);
            // Rail along front row (lr=0), back rail (lr=4), left edge (lc=0), right edge (lc=4)
            const bothRail = isLocalRail(lr, lc) && isLocalRail(nr, nc);
            const sameEdge =
              (lr === nr && (lr === 0 || lr === 4)) ||
              (lc === nc && (lc === 0 || lc === 4) && lr <= 4 && nr <= 4);
            if (bothRail && sameEdge) {
              addUndirected(railSets, idA, idB);
            }
          }
        }
        // 8-way diagonal connections from camps
        if (isCampCell(lr, lc)) {
          for (const dr of [-1, 1]) {
            for (const dc of [-1, 1]) {
              const nr = lr + dr;
              const nc = lc + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 5) {
                const idB = nodeId(...campLocalToGlobal(seat, nr, nc));
                addUndirected(roadSets, idA, idB);
              }
            }
          }
        }
      }
    }
  }

  // 2. Central 9-palace rail intersections (9 nodes -> total 129 nodes)
  const centerCoords = [6, 8, 10];
  for (const r of centerCoords) {
    for (const c of centerCoords) {
      registerNode({
        id: nodeId(r, c),
        r,
        c,
        kind: 'center',
        ownerSeat: null,
        isRail: true,
      });
    }
  }

  // Horizontal & vertical rails inside center 9-palace
  for (const r of centerCoords) {
    addUndirected(railSets, nodeId(r, 6), nodeId(r, 8));
    addUndirected(railSets, nodeId(r, 8), nodeId(r, 10));
    addUndirected(roadSets, nodeId(r, 6), nodeId(r, 8));
    addUndirected(roadSets, nodeId(r, 8), nodeId(r, 10));
  }
  for (const c of centerCoords) {
    addUndirected(railSets, nodeId(6, c), nodeId(8, c));
    addUndirected(railSets, nodeId(8, c), nodeId(10, c));
    addUndirected(roadSets, nodeId(6, c), nodeId(8, c));
    addUndirected(roadSets, nodeId(8, c), nodeId(10, c));
  }

  // Connect center 9-palace to the 4 camps' front rows at 6, 8, 10
  for (const x of centerCoords) {
    // South front row is r=11
    addUndirected(railSets, nodeId(10, x), nodeId(11, x));
    addUndirected(roadSets, nodeId(10, x), nodeId(11, x));
    // North front row is r=5
    addUndirected(railSets, nodeId(6, x), nodeId(5, x));
    addUndirected(roadSets, nodeId(6, x), nodeId(5, x));
    // West front row is c=5
    addUndirected(railSets, nodeId(x, 6), nodeId(x, 5));
    addUndirected(roadSets, nodeId(x, 6), nodeId(x, 5));
    // East front row is c=11
    addUndirected(railSets, nodeId(x, 10), nodeId(x, 11));
    addUndirected(roadSets, nodeId(x, 10), nodeId(x, 11));
  }

  // 3. 4 outer curved corner rail arcs connecting adjacent camps' outer side rails
  const cornerPairs: Array<[string, string]> = [
    [nodeId(11, 6), nodeId(10, 5)],   // South-West
    [nodeId(11, 10), nodeId(10, 11)], // South-East
    [nodeId(5, 6), nodeId(6, 5)],     // North-West
    [nodeId(5, 10), nodeId(6, 11)],   // North-East
  ];
  for (const [a, b] of cornerPairs) {
    addUndirected(railSets, a, b);
    addUndirected(roadSets, a, b);
  }

  const roadAdj: Record<string, string[]> = {};
  const railAdj: Record<string, string[]> = {};
  for (const id of Object.keys(nodes)) {
    roadAdj[id] = Array.from(roadSets[id] || []);
    railAdj[id] = Array.from(railSets[id] || []);
  }

  return {
    nodes,
    nodeList: Object.values(nodes),
    roadAdj,
    railAdj,
    campNodesBySeat,
    cornerPairs,
  };
}

export const TOPOLOGY: BoardTopology = buildTopology();

const CORNER_MAP: Record<string, string> = {};
for (const [a, b] of TOPOLOGY.cornerPairs) {
  CORNER_MAP[a] = b;
  CORNER_MAP[b] = a;
}

// ===== Formation Validation & Presets =====
export function validateCampFormation(
  seat: Seat,
  placement: Record<string, PieceKind>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const campNodes = TOPOLOGY.campNodesBySeat[seat];
  const validNodeIds = new Set(campNodes.map((n) => n.id));
  const counts: Partial<Record<PieceKind, number>> = {};

  for (const [id, kind] of Object.entries(placement)) {
    if (!validNodeIds.has(id)) {
      errors.push(`非法格位: ${id}`);
      continue;
    }
    const n = TOPOLOGY.nodes[id];
    if (n.kind === 'camp') {
      errors.push(`行营不可布子`);
    }
    if (kind === 'flag' && n.kind !== 'hq') {
      errors.push(`军旗必须放在大本营`);
    }
    if (kind === 'mine' && (n.lr ?? 0) < 4) {
      errors.push(`地雷只能放在后两排`);
    }
    if (kind === 'bomb' && (n.lr ?? 0) === 0) {
      errors.push(`炸弹不能放在第一排`);
    }
    counts[kind] = (counts[kind] || 0) + 1;
  }

  const total = Object.values(counts).reduce((a, b) => a + (b || 0), 0);
  if (total !== 25) {
    errors.push(`棋子总数应为 25，当前为 ${total}`);
  }
  for (const k of Object.keys(PIECE_META) as PieceKind[]) {
    const got = counts[k] || 0;
    if (got !== PIECE_META[k].count) {
      errors.push(`${PIECE_META[k].label} 数量应为 ${PIECE_META[k].count}，当前为 ${got}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

function seededRandom(seedRef: { v: number }): number {
  seedRef.v = (seedRef.v * 1664525 + 1013904223) >>> 0;
  return seedRef.v / 0x100000000;
}

export function generatePresetFormation(
  seat: Seat,
  style: FormationStyle,
  seed = 12345
): Record<string, PieceKind> {
  const rng = { v: (seed + seat * 9973) >>> 0 };
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(seededRandom(rng) * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Canonical local grid slots (excluding 5 camps)
  const backRowSlots: Array<[number, number]> = [[5, 0], [5, 2], [5, 4]];
  const hqSlots: Array<[number, number]> = [[5, 1], [5, 3]];
  const row4Slots: Array<[number, number]> = [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4]];
  const row3Slots: Array<[number, number]> = [[3, 0], [3, 2], [3, 4]];
  const row2Slots: Array<[number, number]> = [[2, 0], [2, 1], [2, 3], [2, 4]];
  const row1Slots: Array<[number, number]> = [[1, 0], [1, 2], [1, 4]];
  const row0Slots: Array<[number, number]> = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]];

  const place: Record<string, PieceKind> = {};
  const setLocal = (lr: number, lc: number, kind: PieceKind) => {
    place[nodeId(...campLocalToGlobal(seat, lr, lc))] = kind;
  };

  if (style === 'balanced') {
    setLocal(5, 1, 'flag');
    setLocal(5, 3, 'battalion');
    // Mines protecting flag + back row
    setLocal(4, 1, 'mine');
    setLocal(5, 0, 'mine');
    setLocal(5, 2, 'mine');
    // Bombs in row 1-2 behind front
    setLocal(1, 2, 'bomb');
    setLocal(2, 1, 'bomb');
    // Front row assault
    setLocal(0, 0, 'corps');
    setLocal(0, 1, 'regiment');
    setLocal(0, 2, 'company');
    setLocal(0, 3, 'brigade');
    setLocal(0, 4, 'division');
    // Mid rows
    setLocal(1, 0, 'commander');
    setLocal(1, 4, 'engineer');
    setLocal(2, 0, 'engineer');
    setLocal(2, 3, 'division');
    setLocal(2, 4, 'brigade');
    setLocal(3, 0, 'regiment');
    setLocal(3, 2, 'company');
    setLocal(3, 4, 'battalion');
    setLocal(4, 0, 'engineer');
    setLocal(4, 2, 'company');
    setLocal(4, 3, 'platoon');
    setLocal(4, 4, 'platoon');
    setLocal(5, 4, 'platoon');
    return place;
  }

  if (style === 'aggressive') {
    setLocal(5, 3, 'flag');
    setLocal(5, 1, 'platoon');
    setLocal(4, 3, 'mine');
    setLocal(5, 2, 'mine');
    setLocal(5, 4, 'mine');
    setLocal(1, 0, 'bomb');
    setLocal(1, 4, 'bomb');
    setLocal(0, 0, 'commander');
    setLocal(0, 1, 'division');
    setLocal(0, 2, 'brigade');
    setLocal(0, 3, 'division');
    setLocal(0, 4, 'corps');
    setLocal(1, 2, 'brigade');
    setLocal(2, 0, 'regiment');
    setLocal(2, 1, 'engineer');
    setLocal(2, 3, 'engineer');
    setLocal(2, 4, 'regiment');
    setLocal(3, 0, 'battalion');
    setLocal(3, 2, 'company');
    setLocal(3, 4, 'battalion');
    setLocal(4, 0, 'engineer');
    setLocal(4, 1, 'company');
    setLocal(4, 2, 'company');
    setLocal(4, 4, 'platoon');
    setLocal(5, 0, 'platoon');
    return place;
  }

  if (style === 'defensive') {
    setLocal(5, 1, 'flag');
    setLocal(5, 3, 'platoon');
    setLocal(4, 0, 'mine');
    setLocal(4, 1, 'mine');
    setLocal(4, 2, 'mine');
    setLocal(2, 0, 'bomb');
    setLocal(2, 4, 'bomb');
    setLocal(0, 0, 'regiment');
    setLocal(0, 1, 'company');
    setLocal(0, 2, 'engineer');
    setLocal(0, 3, 'company');
    setLocal(0, 4, 'regiment');
    setLocal(1, 0, 'division');
    setLocal(1, 2, 'brigade');
    setLocal(1, 4, 'division');
    setLocal(2, 1, 'commander');
    setLocal(2, 3, 'corps');
    setLocal(3, 0, 'brigade');
    setLocal(3, 2, 'battalion');
    setLocal(3, 4, 'battalion');
    setLocal(4, 3, 'engineer');
    setLocal(4, 4, 'engineer');
    setLocal(5, 0, 'company');
    setLocal(5, 2, 'platoon');
    setLocal(5, 4, 'platoon');
    return place;
  }

  // Random valid formation
  const flagSlot = seededRandom(rng) < 0.5 ? hqSlots[0] : hqSlots[1];
  const otherHq = flagSlot === hqSlots[0] ? hqSlots[1] : hqSlots[0];
  setLocal(flagSlot[0], flagSlot[1], 'flag');

  const minePool = shuffle([...backRowSlots, ...row4Slots]);
  for (let i = 0; i < 3; i++) {
    setLocal(minePool[i][0], minePool[i][1], 'mine');
  }
  const usedKeys = new Set<string>([
    `${flagSlot[0]},${flagSlot[1]}`,
    `${minePool[0][0]},${minePool[0][1]}`,
    `${minePool[1][0]},${minePool[1][1]}`,
    `${minePool[2][0]},${minePool[2][1]}`,
  ]);

  const nonFrontSlots = shuffle(
    [otherHq, ...backRowSlots, ...row4Slots, ...row3Slots, ...row2Slots, ...row1Slots].filter(
      ([lr, lc]) => !usedKeys.has(`${lr},${lc}`)
    )
  );
  setLocal(nonFrontSlots[0][0], nonFrontSlots[0][1], 'bomb');
  setLocal(nonFrontSlots[1][0], nonFrontSlots[1][1], 'bomb');
  usedKeys.add(`${nonFrontSlots[0][0]},${nonFrontSlots[0][1]}`);
  usedKeys.add(`${nonFrontSlots[1][0]},${nonFrontSlots[1][1]}`);

  const remainingSlots = shuffle(
    [otherHq, ...backRowSlots, ...row4Slots, ...row3Slots, ...row2Slots, ...row1Slots, ...row0Slots].filter(
      ([lr, lc]) => !usedKeys.has(`${lr},${lc}`)
    )
  );
  const remainingPieces = shuffle(
    FULL_PIECE_LIST.filter((k) => k !== 'flag' && k !== 'mine' && k !== 'bomb')
  );
  for (let i = 0; i < remainingPieces.length; i++) {
    const [lr, lc] = remainingSlots[i];
    setLocal(lr, lc, remainingPieces[i]);
  }
  return place;
}

export function createInitialBoard(
  southFormation: Record<string, PieceKind>,
  seed = 12345
): BoardState {
  const board: BoardState = {};
  for (const n of TOPOLOGY.nodeList) {
    board[n.id] = null;
  }

  let pieceSeq = 1;
  const applyFormation = (seat: Seat, formation: Record<string, PieceKind>) => {
    for (const [id, kind] of Object.entries(formation)) {
      board[id] = {
        id: `p_${seat}_${pieceSeq++}`,
        owner: seat,
        kind,
        revealed: false,
      };
    }
  };

  applyFormation(0, southFormation);
  applyFormation(1, generatePresetFormation(1, 'aggressive', seed + 101));
  applyFormation(2, generatePresetFormation(2, 'balanced', seed + 202));
  applyFormation(3, generatePresetFormation(3, 'defensive', seed + 303));
  return board;
}

/**
 * Returns a Map of legal destination nodeId -> retreatNodeId (the previous empty square
 * immediately before `toId` along the movement path; equals `fromId` for 1-step moves).
 */
export function getLegalMoveMap(
  board: BoardState,
  fromId: string,
  seat: Seat,
  engineerBuffActive: boolean
): Map<string, string> {
  const fromNode = TOPOLOGY.nodes[fromId];
  const piece = board[fromId];
  const moveMap = new Map<string, string>();
  if (!fromNode || !piece || piece.owner !== seat) return moveMap;
  if (!PIECE_META[piece.kind].mobile) return moveMap;
  if (fromNode.kind === 'hq') return moveMap; // 大本营棋子不可移出

  const canEnter = (targetId: string): boolean => {
    const targetNode = TOPOLOGY.nodes[targetId];
    const occ = board[targetId];
    if (!occ) return true;
    if (!isEnemy(seat, occ.owner)) return false;
    if (targetNode.kind === 'camp') return false; // 行营内棋子不可被攻击
    return true;
  };

  // 1. Road step (1 step along roadAdj; retreat node is always fromId)
  for (const nb of TOPOLOGY.roadAdj[fromId] || []) {
    if (canEnter(nb) && !moveMap.has(nb)) {
      moveMap.set(nb, fromId);
    }
  }

  // 2. Rail travel
  if (fromNode.isRail) {
    const actsAsEngineer =
      piece.kind === 'engineer' ||
      (engineerBuffActive && PIECE_META[piece.kind].infantry);

    if (actsAsEngineer) {
      // Full BFS across rails (turning freely)
      const visited = new Set<string>([fromId]);
      const queue: string[] = [fromId];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const nb of TOPOLOGY.railAdj[cur] || []) {
          if (visited.has(nb)) continue;
          visited.add(nb);
          const occ = board[nb];
          if (!occ) {
            if (!moveMap.has(nb)) moveMap.set(nb, cur);
            queue.push(nb);
          } else if (isEnemy(seat, occ.owner) && TOPOLOGY.nodes[nb].kind !== 'camp') {
            if (!moveMap.has(nb)) moveMap.set(nb, cur);
          }
        }
      }
    } else {
      // Straight lines + outer curved corner arcs without jumping
      const walkRail = (prevId: string, curId: string, dirType: 'row' | 'col', step: 1 | -1, visited: Set<string>) => {
        if (visited.has(curId)) return;
        visited.add(curId);
        const occ = board[curId];
        if (!occ) {
          if (!moveMap.has(curId)) moveMap.set(curId, prevId);
        } else {
          if (isEnemy(seat, occ.owner) && TOPOLOGY.nodes[curId].kind !== 'camp') {
            if (!moveMap.has(curId)) moveMap.set(curId, prevId);
          }
          return; // Blocked
        }

        const curNode = TOPOLOGY.nodes[curId];
        let nextStraight: string | null = null;
        for (const nb of TOPOLOGY.railAdj[curId] || []) {
          if (nb === prevId) continue;
          const nn = TOPOLOGY.nodes[nb];
          if (dirType === 'row' && nn.r === curNode.r && Math.sign(nn.c - curNode.c) === step) {
            nextStraight = nb;
            break;
          }
          if (dirType === 'col' && nn.c === curNode.c && Math.sign(nn.r - curNode.r) === step) {
            nextStraight = nb;
            break;
          }
        }
        if (nextStraight) {
          walkRail(curId, nextStraight, dirType, step, visited);
        }

        const cornerDest = CORNER_MAP[curId];
        if (cornerDest && cornerDest !== prevId) {
          const cn = TOPOLOGY.nodes[cornerDest];
          const isOuterAxis =
            (dirType === 'col' && (curNode.c === 6 || curNode.c === 10)) ||
            (dirType === 'row' && (curNode.r === 6 || curNode.r === 10));
          if (isOuterAxis) {
            if (!board[cornerDest]) {
              if (!moveMap.has(cornerDest)) moveMap.set(cornerDest, curId);
              visited.add(cornerDest);
              for (const nb of TOPOLOGY.railAdj[cornerDest] || []) {
                if (nb === curId) continue;
                const nn = TOPOLOGY.nodes[nb];
                if (dirType === 'col' && nn.r === cn.r && nn.c !== cn.c) {
                  walkRail(cornerDest, nb, 'row', (nn.c > cn.c ? 1 : -1) as 1 | -1, visited);
                } else if (dirType === 'row' && nn.c === cn.c && nn.r !== cn.r) {
                  walkRail(cornerDest, nb, 'col', (nn.r > cn.r ? 1 : -1) as 1 | -1, visited);
                }
              }
            } else if (
              isEnemy(seat, board[cornerDest]!.owner) &&
              cn.kind !== 'camp'
            ) {
              if (!moveMap.has(cornerDest)) moveMap.set(cornerDest, curId);
            }
          }
        }
      };

      for (const nb of TOPOLOGY.railAdj[fromId] || []) {
        const nn = TOPOLOGY.nodes[nb];
        if (CORNER_MAP[fromId] === nb) {
          const occ = board[nb];
          const enterAxis: 'row' | 'col' = fromNode.r === 11 || fromNode.r === 5 ? 'col' : 'row';
          if (!occ) {
            if (!moveMap.has(nb)) moveMap.set(nb, fromId);
            for (const out of TOPOLOGY.railAdj[nb] || []) {
              if (out === fromId) continue;
              const on = TOPOLOGY.nodes[out];
              if (enterAxis === 'col' && on.r === nn.r && on.c !== nn.c) {
                walkRail(nb, out, 'row', (on.c > nn.c ? 1 : -1) as 1 | -1, new Set([fromId, nb]));
              } else if (enterAxis === 'row' && on.c === nn.c && on.r !== nn.r) {
                walkRail(nb, out, 'col', (on.r > nn.r ? 1 : -1) as 1 | -1, new Set([fromId, nb]));
              }
            }
          } else if (isEnemy(seat, occ.owner) && nn.kind !== 'camp') {
            if (!moveMap.has(nb)) moveMap.set(nb, fromId);
          }
        } else if (nn.r === fromNode.r && nn.c !== fromNode.c) {
          walkRail(fromId, nb, 'row', (nn.c > fromNode.c ? 1 : -1) as 1 | -1, new Set([fromId]));
        } else if (nn.c === fromNode.c && nn.r !== fromNode.r) {
          walkRail(fromId, nb, 'col', (nn.r > fromNode.r ? 1 : -1) as 1 | -1, new Set([fromId]));
        }
      }
    }
  }

  return moveMap;
}

export function getLegalMoves(
  board: BoardState,
  fromId: string,
  seat: Seat,
  engineerBuffActive: boolean
): string[] {
  return Array.from(getLegalMoveMap(board, fromId, seat, engineerBuffActive).keys());
}

export function getMoveRetreatNode(
  board: BoardState,
  fromId: string,
  toId: string,
  seat: Seat,
  engineerBuffActive: boolean
): string | null {
  return getLegalMoveMap(board, fromId, seat, engineerBuffActive).get(toId) ?? null;
}

export function hasAnyLegalMove(board: BoardState, seat: Seat, engineerBuffActive: boolean): boolean {
  for (const id of Object.keys(board)) {
    const p = board[id];
    if (p && p.owner === seat) {
      if (getLegalMoves(board, id, seat, engineerBuffActive).length > 0) return true;
    }
  }
  return false;
}

export interface CombatOutcome {
  result: 'attacker_wins' | 'defender_wins' | 'both_destroyed' | 'flag_captured';
  attackerDied: boolean;
  defenderDied: boolean;
  summary: string;
}

export function resolvePieceCombat(
  attacker: BoardPiece,
  defender: BoardPiece,
  attackerHasEngineerBuff: boolean,
  rankBonus = 0,
  gudingAutoKill = false
): CombatOutcome {
  const atkLabel = PIECE_META[attacker.kind].label;
  const defLabel = PIECE_META[defender.kind].label;

  if (defender.kind === 'flag') {
    return {
      result: 'flag_captured',
      attackerDied: false,
      defenderDied: true,
      summary: `${atkLabel} 扛走军旗！`,
    };
  }
  if (attacker.kind === 'bomb' || defender.kind === 'bomb') {
    return {
      result: 'both_destroyed',
      attackerDied: true,
      defenderDied: true,
      summary: `${atkLabel} 与 ${defLabel} 同归于尽（炸弹爆破）！`,
    };
  }
  if (defender.kind === 'mine') {
    if (attacker.kind === 'engineer' || attackerHasEngineerBuff) {
      const tag = attacker.kind === 'engineer' ? '工兵' : `✈️空降工兵(${atkLabel})`;
      return {
        result: 'attacker_wins',
        attackerDied: false,
        defenderDied: true,
        summary: `${tag} 成功排雷！`,
      };
    }
    return {
      result: 'defender_wins',
      attackerDied: true,
      defenderDied: false,
      summary: `${atkLabel} 撞上地雷阵亡！`,
    };
  }

  if (gudingAutoKill && PIECE_META[attacker.kind].infantry && PIECE_META[attacker.kind].rank < 7) {
    rankBonus += 1;
  }

  const atkRank = PIECE_META[attacker.kind].rank + rankBonus;
  const defRank = PIECE_META[defender.kind].rank;
  const bonusTag = rankBonus > 0 ? `(+${rankBonus}级)` : rankBonus < 0 ? `(${rankBonus}级)` : '';
  if (atkRank > defRank) {
    return {
      result: 'attacker_wins',
      attackerDied: false,
      defenderDied: true,
      summary: `${atkLabel}${bonusTag} 击败 ${defLabel}`,
    };
  }
  if (atkRank < defRank) {
    return {
      result: 'defender_wins',
      attackerDied: true,
      defenderDied: false,
      summary: `${atkLabel}${bonusTag} 不敌 ${defLabel} 阵亡`,
    };
  }
  return {
    result: 'both_destroyed',
    attackerDied: true,
    defenderDied: true,
    summary: `${atkLabel}${bonusTag} 与 ${defLabel} 同归于尽`,
  };
}

/**
 * All empty nodes strictly inside `seat`'s own 30-node territory (including 行营 camps and empty HQ).
 * 地雷（mine）严格遵循军棋规则，仅允许复活到本方最后两排（lr >= 4）。
 * Returns [] when no eligible square is available (piece cannot be revived!).
 */
export function getReviveEligibleNodeIds(
  board: BoardState,
  seat: Seat,
  kind?: PieceKind
): string[] {
  return TOPOLOGY.campNodesBySeat[seat]
    .filter((n) => {
      if (board[n.id]) return false;
      if (kind === 'mine' && (n.lr ?? 0) < 4) return false;
      return true;
    })
    .map((n) => n.id);
}

/** AI default revival picker strictly inside `seat`'s own territory (prefers 行营, then back-row normal slots). */
export function findReviveNodeId(
  board: BoardState,
  seat: Seat,
  kind: PieceKind
): string | null {
  const eligibleIds = getReviveEligibleNodeIds(board, seat, kind);
  if (eligibleIds.length === 0) return null;
  const eligibleNodes = eligibleIds.map((id) => TOPOLOGY.nodes[id]);
  // 1. Prefer empty 行营 camp for tactical protection
  const emptyCamp = eligibleNodes.find((n) => n.kind === 'camp');
  if (emptyCamp) return emptyCamp.id;
  // 2. Prefer empty normal slot respecting placement rules (closer to back row)
  const legalNormal = eligibleNodes.filter((n) => {
    if (n.kind === 'hq' || n.kind === 'camp') return false;
    if (kind === 'mine' && (n.lr ?? 0) < 4) return false;
    if (kind === 'bomb' && (n.lr ?? 0) === 0) return false;
    return true;
  });
  if (legalNormal.length > 0) {
    legalNormal.sort((a, b) => (b.lr ?? 0) - (a.lr ?? 0));
    return legalNormal[0].id;
  }
  // 3. Any remaining empty square inside own territory (NO center fallback!)
  return eligibleIds[0];
}

export function getSeatPieceCount(board: BoardState, seat: Seat): number {
  let count = 0;
  for (const p of Object.values(board)) {
    if (p && p.owner === seat) count++;
  }
  return count;
}

export function findFlagNodeId(board: BoardState, seat: Seat): string | null {
  for (const [id, p] of Object.entries(board)) {
    if (p && p.owner === seat && p.kind === 'flag') return id;
  }
  return null;
}

export function getMissileEligibleTargets(board: BoardState, attackerSeat: Seat): string[] {
  const targets: string[] = [];
  for (const [id, p] of Object.entries(board)) {
    if (!p || !isEnemy(attackerSeat, p.owner)) continue;
    const node = TOPOLOGY.nodes[id];
    // 军旗、两个大本营与行营内棋子永久免疫导弹（亮旗后及第2发起同样免疫，避免泄露军旗位置）！
    if (p.kind === 'flag' || !node || node.kind === 'camp' || node.kind === 'hq') continue;
    targets.push(id);
  }
  return targets;
}

export function getOutsideCampNonFlagNodes(board: BoardState, seat: Seat): string[] {
  const res: string[] = [];
  for (const [id, p] of Object.entries(board)) {
    if (!p || p.owner !== seat || p.kind === 'flag') continue;
    if (TOPOLOGY.nodes[id]?.kind === 'camp') continue;
    res.push(id);
  }
  return res;
}

/** Strict Trick Target rule: owned by seat, non-flag, NOT in a camp, and NOT in own back 2 rows (lr >= 4)! */
export function getTrickEligibleTargets(board: BoardState, seat: Seat): string[] {
  const res: string[] = [];
  for (const [id, p] of Object.entries(board)) {
    if (!p || p.owner !== seat || p.kind === 'flag') continue;
    const node = TOPOLOGY.nodes[id];
    if (!node || node.kind === 'camp') continue;
    if (node.ownerSeat === seat && (node.lr ?? -1) >= 4) continue;
    res.push(id);
  }
  return res;
}

export function getMobileNonFlagNodes(board: BoardState, seat: Seat): string[] {
  const res: string[] = [];
  for (const [id, p] of Object.entries(board)) {
    if (!p || p.owner !== seat) continue;
    if (TOPOLOGY.nodes[id]?.kind === 'hq') continue;
    if (PIECE_META[p.kind].mobile) res.push(id);
  }
  return res;
}

export function getNonFlagNodes(board: BoardState, seat: Seat): string[] {
  const res: string[] = [];
  for (const [id, p] of Object.entries(board)) {
    if (!p || p.owner !== seat || p.kind === 'flag') continue;
    res.push(id);
  }
  return res;
}
