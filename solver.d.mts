export const FACES: string;
export const MOVE_NAMES: string[];
export function buildTables(): unknown;
export function parseMoves(text: string): number[];
export function movesToString(moves: number[]): string;
export function newCubie(): unknown;
export function applyMoves(cube: unknown, moves: number[]): unknown;
export function cubieToFacelets(cube: unknown): string;
export function faceletsToCubie(facelets: string): unknown | null;
export function verify(facelets: string, moves: number[]): boolean;
export interface SolveResult {
  moves: number[] | null;
  len: number;
  nodes: number;
  view: number;
  d1: number;
  levels: string;
}
export function solveAll(
  facelets: string[],
  cfg?: { totalNodes?: number; stageADepth?: number; stageBDepth?: number },
  onUpdate?: (index: number, moves: number[]) => void,
): (SolveResult | null)[];
