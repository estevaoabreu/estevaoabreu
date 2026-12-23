export const COLS = 13;
export const ROWS = 12;

export type PieceColorKey = 'C' | 'R' | 'B' | 'P' | 'O' | 'G' | 'Y';

export interface PieceColorStyle {
	fill: string;
	border: string;
	highlight: string;
}

export interface PieceCell {
	r: number;
	c: number;
	top: boolean;
	bottom: boolean;
	left: boolean;
	right: boolean;
}

export interface PieceDef {
	id: number;
	color: PieceColorKey;
	shape: [number, number][];
	rows: number;
	cols: number;
	cells: PieceCell[];
}

export interface PuzzlePiece extends PieceDef {
	placed: boolean;
	row: number | null;
	col: number | null;
	x: number;
	y: number;
	z: number;
}

export interface GridEdge {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}

// Exact 13x12 heart silhouette from reference image (104 cells = 26 tetrominoes)
const HEART_ROWS = [
	'..###...###..',
	'.#####.#####.',
	'#############',
	'#############',
	'#############',
	'#############',
	'.###########.',
	'..#########..',
	'...#######...',
	'....#####....',
	'.....###.....',
	'......#......'
];

export const HEART_MASK: boolean[][] = HEART_ROWS.map((row) =>
	row.split('').map((ch) => ch === '#')
);

export const HEART_CELL_COUNT = HEART_MASK.flat().filter(Boolean).length;

export const PIECE_COLORS: Record<PieceColorKey, PieceColorStyle> = {
	C: { fill: '#0ea9e1', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.22)' }, // Cyan
	R: { fill: '#e6243a', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.18)' }, // Red
	B: { fill: '#154b9e', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.16)' }, // Dark Blue
	P: { fill: '#9c3396', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.18)' }, // Purple
	O: { fill: '#f3921f', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.22)' }, // Orange
	G: { fill: '#4cad4c', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.2)' }, // Green
	Y: { fill: '#f5df18', border: '#26111c', highlight: 'rgba(255, 255, 255, 0.28)' } // Yellow
};

interface RawPiece {
	id: number;
	color: PieceColorKey;
	shape: [number, number][];
}

// All 26 tetrominoes in their exact non-rotatable orientations from the reference image
const RAW_PIECES: RawPiece[] = [
	{ id: 1, color: 'C', shape: [[0, 0], [1, 0], [2, 0], [3, 0]] },
	{ id: 2, color: 'R', shape: [[0, 0], [0, 1], [1, 1], [1, 2]] },
	{ id: 3, color: 'B', shape: [[0, 0], [0, 1], [0, 2], [1, 2]] },
	{ id: 4, color: 'P', shape: [[0, 1], [1, 0], [1, 1], [2, 1]] },
	{ id: 5, color: 'B', shape: [[0, 0], [1, 0], [1, 1], [1, 2]] },
	{ id: 6, color: 'O', shape: [[0, 0], [0, 1], [1, 1], [2, 1]] },
	{ id: 7, color: 'P', shape: [[0, 0], [1, 0], [1, 1], [2, 0]] },
	{ id: 8, color: 'G', shape: [[0, 0], [1, 0], [1, 1], [2, 1]] },
	{ id: 9, color: 'G', shape: [[0, 1], [0, 2], [1, 0], [1, 1]] },
	{ id: 10, color: 'B', shape: [[0, 0], [1, 0], [1, 1], [1, 2]] },
	{ id: 11, color: 'Y', shape: [[0, 0], [0, 1], [1, 0], [1, 1]] },
	{ id: 12, color: 'B', shape: [[0, 0], [1, 0], [1, 1], [1, 2]] },
	{ id: 13, color: 'Y', shape: [[0, 0], [0, 1], [1, 0], [1, 1]] },
	{ id: 14, color: 'O', shape: [[0, 0], [0, 1], [1, 1], [2, 1]] },
	{ id: 15, color: 'R', shape: [[0, 1], [1, 0], [1, 1], [2, 0]] },
	{ id: 16, color: 'R', shape: [[0, 0], [0, 1], [1, 1], [1, 2]] },
	{ id: 17, color: 'P', shape: [[0, 0], [0, 1], [0, 2], [1, 1]] },
	{ id: 18, color: 'C', shape: [[0, 0], [1, 0], [2, 0], [3, 0]] },
	{ id: 19, color: 'C', shape: [[0, 0], [0, 1], [0, 2], [0, 3]] },
	{ id: 20, color: 'O', shape: [[0, 2], [1, 0], [1, 1], [1, 2]] },
	{ id: 21, color: 'G', shape: [[0, 1], [0, 2], [1, 0], [1, 1]] },
	{ id: 22, color: 'Y', shape: [[0, 0], [0, 1], [1, 0], [1, 1]] },
	{ id: 23, color: 'P', shape: [[0, 0], [1, 0], [1, 1], [2, 0]] },
	{ id: 24, color: 'R', shape: [[0, 0], [0, 1], [1, 1], [1, 2]] },
	{ id: 25, color: 'Y', shape: [[0, 0], [0, 1], [1, 0], [1, 1]] },
	{ id: 26, color: 'P', shape: [[0, 0], [0, 1], [0, 2], [1, 1]] }
];

function enrichPiece(raw: RawPiece): PieceDef {
	const cellSet = new Set(raw.shape.map(([r, c]) => `${r},${c}`));
	const rows = Math.max(...raw.shape.map(([r]) => r)) + 1;
	const cols = Math.max(...raw.shape.map(([, c]) => c)) + 1;

	const cells: PieceCell[] = raw.shape.map(([r, c]) => ({
		r,
		c,
		top: !cellSet.has(`${r - 1},${c}`),
		bottom: !cellSet.has(`${r + 1},${c}`),
		left: !cellSet.has(`${r},${c - 1}`),
		right: !cellSet.has(`${r},${c + 1}`)
	}));

	return {
		...raw,
		rows,
		cols,
		cells
	};
}

export const PIECE_DEFS: PieceDef[] = RAW_PIECES.map(enrichPiece);

export function createInitialPieces(): PuzzlePiece[] {
	const order = [...PIECE_DEFS];
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}

	return order.map((def, index) => ({
		...def,
		placed: false,
		row: null,
		col: null,
		x: 0,
		y: 0,
		z: index + 1
	}));
}

// Compute outer perimeter line segments of the heart in unit grid coordinates
export const HEART_OUTER_EDGES: GridEdge[] = (() => {
	const edges: GridEdge[] = [];
	for (let r = 0; r < ROWS; r++) {
		for (let c = 0; c < COLS; c++) {
			if (!HEART_MASK[r][c]) continue;
			if (r === 0 || !HEART_MASK[r - 1][c]) {
				edges.push({ x1: c, y1: r, x2: c + 1, y2: r });
			}
			if (r === ROWS - 1 || !HEART_MASK[r + 1][c]) {
				edges.push({ x1: c, y1: r + 1, x2: c + 1, y2: r + 1 });
			}
			if (c === 0 || !HEART_MASK[r][c - 1]) {
				edges.push({ x1: c, y1: r, x2: c, y2: r + 1 });
			}
			if (c === COLS - 1 || !HEART_MASK[r][c + 1]) {
				edges.push({ x1: c + 1, y1: r, x2: c + 1, y2: r + 1 });
			}
		}
	}
	return edges;
})();
