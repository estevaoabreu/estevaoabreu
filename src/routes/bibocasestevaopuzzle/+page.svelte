<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte';
	import BibocasGuard from '$lib/components/BibocasGuard.svelte';
	import {
		COLS,
		ROWS,
		HEART_MASK,
		HEART_OUTER_EDGES,
		PIECE_COLORS,
		createInitialPieces,
		type PieceCell,
		type PuzzlePiece
	} from './puzzleData';

	export let data: { authorized: boolean };
	export let form: any = null;

	interface DragState {
		pieceId: number;
		fromBoard: boolean;
		origRow: number | null;
		origCol: number | null;
		origX: number;
		origY: number;
		pointerId: number;
		pointerType: string;
		clientX: number;
		clientY: number;
		grabOffsetX: number;
		grabOffsetY: number;
		touchLiftY: number;
	}

	interface SnapTargetCell {
		r: number;
		c: number;
		inBounds: boolean;
		inHeart: boolean;
		occupied: boolean;
	}

	interface SnapPreview {
		row: number;
		col: number;
		valid: boolean;
		cells: SnapTargetCell[];
	}

	interface RainHeart {
		id: number;
		emoji: string;
		left: number;
		size: number;
		duration: number;
		delay: number;
		drift: number;
		rotStart: number;
		rotEnd: number;
	}

	const HEART_EMOJIS = [
		'❤️',
		'🩷',
		'🧡',
		'💛',
		'💚',
		'💙',
		'🩵',
		'💜',
		'🤎',
		'🖤',
		'🩶',
		'🤍',
		'❤️‍🔥',
		'❤️‍🩹',
		'❣️',
		'💕',
		'💞',
		'💓',
		'💗',
		'💖',
		'💘',
		'💝',
		'💟',
		'♥️',
		'💌',
		'🫶'
	];

	const RAIN_HEARTS: RainHeart[] = Array.from({ length: HEART_EMOJIS.length * 3 }, (_, i) => {
		const seed = (i * 2654435761) % 2147483647;
		const r1 = (((seed % 1000) + 1000) % 1000) / 1000;
		const r2 = ((((seed >> 4) % 1000) + 1000) % 1000) / 1000;
		const r3 = ((((seed >> 8) % 1000) + 1000) % 1000) / 1000;
		const r4 = ((((seed >> 12) % 1000) + 1000) % 1000) / 1000;
		return {
			id: i,
			emoji: HEART_EMOJIS[i % HEART_EMOJIS.length],
			left: ((i + 0.5) / (HEART_EMOJIS.length * 3)) * 98 + (r1 - 0.5) * 3,
			size: 1.7 + r2 * 2.1,
			duration: 3.0 + r3 * 3.4,
			delay: r4 * 4.5,
			drift: (r1 - 0.5) * 90,
			rotStart: (r2 - 0.5) * 35,
			rotEnd: (r3 - 0.5) * 70
		};
	});

	let pieces: PuzzlePiece[] = createInitialPieces();
	let boardEl: HTMLDivElement | null = null;
	let headerEl: HTMLElement | null = null;

	let ready = false;
	let scattered = false;
	let isMobile = false;
	let cellSize = 34;
	let topZ = 30;

	let drag: DragState | null = null;

	$: if (boardEl && !scattered) {
		scattered = true;
		updateLayoutSizes();
		tick().then(() => {
			pieces = scatterPieces(pieces);
			ready = true;
		});
	}

	$: placedPieces = pieces.filter((p) => p.placed && (!drag || drag.pieceId !== p.id));
	$: freePieces = pieces.filter((p) => !p.placed && (!drag || drag.pieceId !== p.id));
	$: placedCount = pieces.filter((p) => p.placed).length;
	$: isSolved = placedCount === pieces.length && !drag;

	// Build occupancy grid excluding the currently dragged piece
	$: occupiedGrid = (() => {
		const grid: (number | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
		for (const p of placedPieces) {
			if (p.row === null || p.col === null) continue;
			for (const cell of p.cells) {
				const r = p.row + cell.r;
				const c = p.col + cell.c;
				if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
					grid[r][c] = p.id;
				}
			}
		}
		return grid;
	})();

	$: draggedPiece = drag ? (pieces.find((p) => p.id === drag?.pieceId) ?? null) : null;

	$: floatPos = drag
		? {
				x: drag.clientX - drag.grabOffsetX,
				y: drag.clientY - drag.grabOffsetY - drag.touchLiftY
			}
		: null;

	$: snapPreview = computeSnapPreview(drag, draggedPiece, floatPos, occupiedGrid);

	function computeSnapPreview(
		currentDrag: DragState | null,
		piece: PuzzlePiece | null,
		pos: { x: number; y: number } | null,
		grid: (number | null)[][]
	): SnapPreview | null {
		if (!currentDrag || !piece || !pos || !boardEl) return null;

		const rect = boardEl.getBoundingClientRect();
		const snapCol = Math.round((pos.x - rect.left) / cellSize);
		const snapRow = Math.round((pos.y - rect.top) / cellSize);

		const targetCells: SnapTargetCell[] = piece.cells.map((cell) => {
			const r = snapRow + cell.r;
			const c = snapCol + cell.c;
			const inBounds = r >= 0 && r < ROWS && c >= 0 && c < COLS;
			const inHeart = inBounds && HEART_MASK[r][c];
			const occupied = inBounds && grid[r][c] !== null;
			return { r, c, inBounds, inHeart, occupied };
		});

		const anyInHeart = targetCells.some((tc) => tc.inHeart);
		if (!anyInHeart) return null;

		const valid = targetCells.every((tc) => tc.inHeart && !tc.occupied);
		return {
			row: snapRow,
			col: snapCol,
			valid,
			cells: targetCells
		};
	}

	function isOverlappingHeartCells(x: number, y: number, piece: PuzzlePiece): boolean {
		if (!boardEl) return false;
		const rect = boardEl.getBoundingClientRect();

		for (const cell of piece.cells) {
			const centerX = x + (cell.c + 0.5) * cellSize;
			const centerY = y + (cell.r + 0.5) * cellSize;
			const c = Math.floor((centerX - rect.left) / cellSize);
			const r = Math.floor((centerY - rect.top) / cellSize);
			if (r >= 0 && r < ROWS && c >= 0 && c < COLS && HEART_MASK[r][c]) {
				return true;
			}
		}
		return false;
	}

	function clampFreePosition(x: number, y: number, piece: PuzzlePiece): { x: number; y: number } {
		if (typeof window === 'undefined') return { x, y };
		const pad = 8;
		const maxX = Math.max(pad, window.innerWidth - piece.cols * cellSize - pad);
		const maxY = Math.max(pad, window.innerHeight - piece.rows * cellSize - pad);
		return {
			x: Math.max(pad, Math.min(maxX, x)),
			y: Math.max(pad, Math.min(maxY, y))
		};
	}

	function updateLayoutSizes() {
		if (typeof window === 'undefined') return;
		const vw = window.innerWidth;
		const vh = window.innerHeight;

		isMobile = vw < 860;

		if (isMobile) {
			const maxByW = Math.floor((vw - 40) / COLS);
			const maxByH = Math.floor((vh * 0.46) / ROWS);
			cellSize = Math.max(18, Math.min(28, maxByW, maxByH));
		} else {
			const maxByH = Math.floor((vh - 200) / ROWS);
			const maxByW = Math.floor((vw - 80) / 31);
			cellSize = Math.max(24, Math.min(36, maxByH, maxByW));
		}
	}

	interface RectBox {
		x: number;
		y: number;
		w: number;
		h: number;
	}

	function rectOverlapArea(a: RectBox, b: RectBox, pad = 6): number {
		const ox = Math.max(0, Math.min(a.x + a.w + pad, b.x + b.w + pad) - Math.max(a.x - pad, b.x - pad));
		const oy = Math.max(0, Math.min(a.y + a.h + pad, b.y + b.h + pad) - Math.max(a.y - pad, b.y - pad));
		return ox * oy;
	}

	function scatterPieces(basePieces: PuzzlePiece[]): PuzzlePiece[] {
		if (typeof window === 'undefined' || !boardEl) return basePieces;

		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const boardRect = boardEl.getBoundingClientRect();
		const headerRect = headerEl?.getBoundingClientRect() ?? {
			left: vw / 2 - 200,
			right: vw / 2 + 200,
			top: 0,
			bottom: 110
		};

		const edgePad = isMobile ? 10 : 18;
		const heartPad = isMobile ? 12 : 20;
		const placedBoxes: RectBox[] = [];

		// Shuffle order for fresh random scatter every time
		const shuffled = [...basePieces];
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
		}

		const headerAvoid: RectBox = {
			x: headerRect.left - 16,
			y: 0,
			w: headerRect.right - headerRect.left + 32,
			h: headerRect.bottom + 12
		};

		const heartAvoid: RectBox = {
			x: boardRect.left - heartPad,
			y: boardRect.top - heartPad,
			w: boardRect.width + heartPad * 2,
			h: boardRect.height + heartPad * 2
		};

		return shuffled.map((piece, idx) => {
			const pw = piece.cols * cellSize;
			const ph = piece.rows * cellSize;

			const zones: { minX: number; maxX: number; minY: number; maxY: number }[] = [];

			if (!isMobile) {
				const leftMaxX = boardRect.left - heartPad - pw;
				const rightMinX = boardRect.right + heartPad;
				const rightMaxX = vw - edgePad - pw;
				const maxY = vh - edgePad - ph;

				const leftZone =
					leftMaxX >= edgePad ? { minX: edgePad, maxX: leftMaxX, minY: edgePad, maxY } : null;
				const rightZone =
					rightMaxX >= rightMinX
						? { minX: rightMinX, maxX: rightMaxX, minY: edgePad, maxY }
						: null;

				// Alternate preferred side so pieces balance evenly on both sides of the heart
				if (idx % 2 === 0) {
					if (leftZone) zones.push(leftZone);
					if (rightZone) zones.push(rightZone);
				} else {
					if (rightZone) zones.push(rightZone);
					if (leftZone) zones.push(leftZone);
				}
			} else {
				const bottomMinY = boardRect.bottom + heartPad;
				const maxY = vh - edgePad - ph;
				const maxX = vw - edgePad - pw;
				if (maxY >= bottomMinY && maxX >= edgePad) {
					zones.push({ minX: edgePad, maxX, minY: bottomMinY, maxY });
				}
			}

			// Fallback zone if viewport is extremely cramped
			if (zones.length === 0) {
				zones.push({
					minX: edgePad,
					maxX: Math.max(edgePad, vw - edgePad - pw),
					minY: Math.max(edgePad, headerRect.bottom + 8),
					maxY: Math.max(edgePad, vh - edgePad - ph)
				});
			}

			const primaryZone = zones[0];
			let bestX = primaryZone.minX;
			let bestY = primaryZone.minY;
			let bestScore = Infinity;

			const attempts = 45;
			for (let a = 0; a < attempts; a++) {
				const zone = a < 35 ? primaryZone : zones[a % zones.length];
				const x = zone.minX + Math.random() * Math.max(0, zone.maxX - zone.minX);
				const y = zone.minY + Math.random() * Math.max(0, zone.maxY - zone.minY);
				const cand: RectBox = { x, y, w: pw, h: ph };

				let penalty = 0;
				// Strongly avoid overlapping the header or the heart board
				penalty += rectOverlapArea(cand, headerAvoid, 0) * 100;
				penalty += rectOverlapArea(cand, heartAvoid, 0) * 200;

				for (const other of placedBoxes) {
					penalty += rectOverlapArea(cand, other, 6);
				}

				if (penalty < bestScore) {
					bestScore = penalty;
					bestX = x;
					bestY = y;
					if (penalty === 0) break;
				}
			}

			const clamped = clampFreePosition(bestX, bestY, piece);
			placedBoxes.push({ x: clamped.x, y: clamped.y, w: pw, h: ph });

			return {
				...piece,
				placed: false,
				row: null,
				col: null,
				x: clamped.x,
				y: clamped.y,
				z: idx + 1
			};
		});
	}

	function handleResize() {
		updateLayoutSizes();
		// Keep any free pieces cleanly inside the resized viewport
		pieces = pieces.map((p) => {
			if (p.placed) return p;
			const clamped = clampFreePosition(p.x, p.y, p);
			return { ...p, x: clamped.x, y: clamped.y };
		});
	}

	function handleWindowPointerMove(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.pointerId) return;
		drag = {
			...drag,
			clientX: e.clientX,
			clientY: e.clientY
		};
	}

	function finishDrag(e: PointerEvent | null, cancelled = false) {
		if (!drag || (e && e.pointerId !== drag.pointerId)) return;

		const currentDrag = drag;
		const currentPiece = draggedPiece;
		const currentPos = floatPos;
		const currentPreview = snapPreview;

		if (!cancelled && currentPiece && currentPos) {
			if (currentPreview && currentPreview.valid) {
				// Valid placement inside the heart grid: clip cleanly to grid
				pieces = pieces.map((p) =>
					p.id === currentDrag.pieceId
						? { ...p, placed: true, row: currentPreview.row, col: currentPreview.col }
						: p
				);
			} else if (!isOverlappingHeartCells(currentPos.x, currentPos.y, currentPiece)) {
				// Outside the heart: place freely anywhere with no grid
				const clamped = clampFreePosition(currentPos.x, currentPos.y, currentPiece);
				topZ = topZ >= 8000 ? 30 : topZ + 1;
				const nextZ = topZ;
				pieces = pieces.map((p) =>
					p.id === currentDrag.pieceId
						? { ...p, placed: false, row: null, col: null, x: clamped.x, y: clamped.y, z: nextZ }
						: p
				);
			} else if (currentDrag.fromBoard) {
				// Invalid overlap inside the heart from a board piece: keep its previous grid cell
				pieces = pieces.map((p) =>
					p.id === currentDrag.pieceId
						? { ...p, placed: true, row: currentDrag.origRow, col: currentDrag.origCol }
						: p
				);
			} else {
				// Invalid overlap inside the heart from a free piece: return to its previous free position
				pieces = pieces.map((p) =>
					p.id === currentDrag.pieceId
						? { ...p, placed: false, row: null, col: null, x: currentDrag.origX, y: currentDrag.origY }
						: p
				);
			}
		}

		drag = null;
		detachDragListeners();
	}

	function handleWindowPointerUp(e: PointerEvent) {
		finishDrag(e, false);
	}

	function handleWindowPointerCancel(e: PointerEvent) {
		finishDrag(e, true);
	}

	function attachDragListeners() {
		window.addEventListener('pointermove', handleWindowPointerMove, { passive: false });
		window.addEventListener('pointerup', handleWindowPointerUp);
		window.addEventListener('pointercancel', handleWindowPointerCancel);
	}

	function detachDragListeners() {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', handleWindowPointerMove);
		window.removeEventListener('pointerup', handleWindowPointerUp);
		window.removeEventListener('pointercancel', handleWindowPointerCancel);
	}

	function startDragFromFree(e: PointerEvent, piece: PuzzlePiece) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		e.preventDefault();

		drag = {
			pieceId: piece.id,
			fromBoard: false,
			origRow: null,
			origCol: null,
			origX: piece.x,
			origY: piece.y,
			pointerId: e.pointerId,
			pointerType: e.pointerType,
			clientX: e.clientX,
			clientY: e.clientY,
			grabOffsetX: e.clientX - piece.x,
			grabOffsetY: e.clientY - piece.y,
			touchLiftY: e.pointerType === 'touch' ? 24 : 0
		};

		attachDragListeners();
	}

	function startDragFromBoard(e: PointerEvent, piece: PuzzlePiece) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		e.preventDefault();

		if (!boardEl || piece.row === null || piece.col === null) return;
		const rect = boardEl.getBoundingClientRect();
		const pieceLeft = rect.left + piece.col * cellSize;
		const pieceTop = rect.top + piece.row * cellSize;

		drag = {
			pieceId: piece.id,
			fromBoard: true,
			origRow: piece.row,
			origCol: piece.col,
			origX: pieceLeft,
			origY: pieceTop,
			pointerId: e.pointerId,
			pointerType: e.pointerType,
			clientX: e.clientX,
			clientY: e.clientY,
			grabOffsetX: e.clientX - pieceLeft,
			grabOffsetY: e.clientY - pieceTop,
			touchLiftY: e.pointerType === 'touch' ? 24 : 0
		};

		attachDragListeners();
	}

	async function resetPuzzle() {
		drag = null;
		detachDragListeners();
		topZ = 30;
		await tick();
		pieces = scatterPieces(createInitialPieces());
	}

	function cellBorderStyle(cell: PieceCell, borderWidth: number, borderColor: string): string {
		const b = `${borderWidth}px solid ${borderColor}`;
		return [
			`border-top: ${cell.top ? b : 'none'}`,
			`border-bottom: ${cell.bottom ? b : 'none'}`,
			`border-left: ${cell.left ? b : 'none'}`,
			`border-right: ${cell.right ? b : 'none'}`
		].join('; ');
	}

	onMount(() => {
		updateLayoutSizes();
		window.addEventListener('resize', handleResize);
		return () => {
			window.removeEventListener('resize', handleResize);
			detachDragListeners();
		};
	});

	onDestroy(() => {
		detachDragListeners();
	});
</script>

<svelte:head>
	<title>Puzzle de Amor</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<BibocasGuard authorized={data.authorized} {form}>
	<div class="puzzle-tabletop" class:dragging={Boolean(drag)} class:mobile={isMobile}>
		<header class="puzzle-header" bind:this={headerEl}>
			<h1>🧩 PUZZLE DA BIBOCAS 🧩</h1>
			<p class="subtitle">Arrasta todas as peças para dentro do coração.</p>
			<div class="controls-bar">
				<button type="button" class="reset-btn" on:click={resetPuzzle}> Reiniciar </button>
			</div>
		</header>

		<main class="board-section">
			<div
				class="heart-board"
				class:solved={isSolved}
				bind:this={boardEl}
				style="width: {COLS * cellSize}px; height: {ROWS * cellSize}px; --cell: {cellSize}px;"
			>
				<!-- Heart grid cells -->
				{#each HEART_MASK as rowMask, r}
					{#each rowMask as isHeart, c}
						{#if isHeart}
							<div
								class="board-cell"
								style="
									left: {c * cellSize}px;
									top: {r * cellSize}px;
									width: {cellSize}px;
									height: {cellSize}px;
								"
							></div>
						{/if}
					{/each}
				{/each}

				<!-- Snap preview while dragging over the heart -->
				{#if snapPreview && draggedPiece}
					{@const previewColor = PIECE_COLORS[draggedPiece.color]}
					{#each snapPreview.cells as tc}
						{#if tc.inHeart}
							<div
								class="snap-cell"
								class:valid={snapPreview.valid}
								class:invalid={!snapPreview.valid}
								style="
									left: {tc.c * cellSize}px;
									top: {tc.r * cellSize}px;
									width: {cellSize}px;
									height: {cellSize}px;
									--preview-color: {previewColor.fill};
								"
							></div>
						{/if}
					{/each}
				{/if}

				<!-- Pieces snapped inside the heart grid -->
				{#each placedPieces as piece (piece.id)}
					{@const colors = PIECE_COLORS[piece.color]}
					<div
						class="board-piece"
						style="
							left: {(piece.col ?? 0) * cellSize}px;
							top: {(piece.row ?? 0) * cellSize}px;
							width: {piece.cols * cellSize}px;
							height: {piece.rows * cellSize}px;
						"
					>
						{#each piece.cells as cell}
							<div
								class="piece-cell"
								role="button"
								tabindex="0"
								aria-label="Mover peça {piece.id}"
								style="
									left: {cell.c * cellSize}px;
									top: {cell.r * cellSize}px;
									width: {cellSize}px;
									height: {cellSize}px;
									background-color: {colors.fill};
									{cellBorderStyle(cell, 2, colors.border)};
								"
								on:pointerdown={(e) => startDragFromBoard(e, piece)}
							></div>
						{/each}
					</div>
				{/each}

				<!-- Crisp stepped heart perimeter outline -->
				<svg
					class="heart-outline"
					viewBox="0 0 {COLS} {ROWS}"
					width={COLS * cellSize}
					height={ROWS * cellSize}
					aria-hidden="true"
				>
					{#each HEART_OUTER_EDGES as edge}
						<line
							x1={edge.x1}
							y1={edge.y1}
							x2={edge.x2}
							y2={edge.y2}
							stroke="#ebc5d3"
							stroke-width={3.5 / cellSize}
							stroke-linecap="square"
						/>
					{/each}
				</svg>
			</div>
		</main>

		<!-- Free pieces scattered anywhere outside the heart (no grid) -->
		{#if ready}
			{#each freePieces as piece (piece.id)}
				{@const colors = PIECE_COLORS[piece.color]}
				<div
					class="free-piece"
					style="
						left: {piece.x}px;
						top: {piece.y}px;
						width: {piece.cols * cellSize}px;
						height: {piece.rows * cellSize}px;
						z-index: {10 + piece.z};
					"
				>
					{#each piece.cells as cell}
						<div
							class="piece-cell"
							role="button"
							tabindex="0"
							aria-label="Arrastar peça {piece.id}"
							style="
								left: {cell.c * cellSize}px;
								top: {cell.r * cellSize}px;
								width: {cellSize}px;
								height: {cellSize}px;
								background-color: {colors.fill};
								{cellBorderStyle(cell, 2, colors.border)};
							"
							on:pointerdown={(e) => startDragFromFree(e, piece)}
						></div>
					{/each}
				</div>
			{/each}
		{/if}
	</div>

	<!-- Floating dragged piece -->
	{#if drag && draggedPiece && floatPos}
		{@const colors = PIECE_COLORS[draggedPiece.color]}
		<div
			class="floating-piece"
			style="
				left: {floatPos.x}px;
				top: {floatPos.y}px;
				width: {draggedPiece.cols * cellSize}px;
				height: {draggedPiece.rows * cellSize}px;
			"
		>
			{#each draggedPiece.cells as cell}
				<div
					class="piece-cell floating-cell"
					style="
						left: {cell.c * cellSize}px;
						top: {cell.r * cellSize}px;
						width: {cellSize}px;
						height: {cellSize}px;
						background-color: {colors.fill};
						{cellBorderStyle(cell, 2, colors.border)};
					"
				></div>
			{/each}
		</div>
	{/if}

	<!-- Celebration overlay: huge centered AMO-TE over everything, under the raining heart emojis -->
	{#if isSolved}
		<div class="win-overlay" role="status" aria-live="polite">
			<span class="amo-te-text">AMO-TE</span>
		</div>

		<div class="heart-rain" aria-hidden="true">
			{#each RAIN_HEARTS as heart (heart.id)}
				<span
					class="rain-heart"
					style="
						left: {heart.left}%;
						font-size: {heart.size}rem;
						--dur: {heart.duration}s;
						--delay: {heart.delay}s;
						--drift: {heart.drift}px;
						--rot-start: {heart.rotStart}deg;
						--rot-end: {heart.rotEnd}deg;
					"
				>
					{heart.emoji}
				</span>
			{/each}
		</div>
	{/if}
</BibocasGuard>

<style>
	.puzzle-tabletop {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		overflow: hidden;
		box-sizing: border-box;
		padding: 1rem;
		user-select: none;
		-webkit-user-select: none;
		font-family: Fixel, sans-serif;
	}

	.puzzle-tabletop.dragging {
		cursor: grabbing;
	}

	.puzzle-header {
		position: relative;
		z-index: 5;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		flex-shrink: 0;
		pointer-events: none;
	}

	h1 {
		color: #ebc5d3;
		font-size: clamp(1.5rem, 3vw, 2.35rem);
		font-weight: 800;
		margin: 0;
		letter-spacing: -0.025em;
		text-align: center;
		font-family: Fixel;
		line-height: 1.15;
	}

	.subtitle {
		color: #ebc5d3;
		font-size: 0.95rem;
		line-height: 1.4;
		margin: 0;
		text-align: center;
		opacity: 0.92;
	}

	.controls-bar {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 0.3rem;
	}

	.reset-btn {
		pointer-events: auto;
		background: #957186;
		color: #ebc5d3;
		border: 2px solid #ebc5d3;
		border-radius: 0.75rem;
		padding: 0.4rem 1rem;
		font-size: 0.9rem;
		font-weight: 600;
		font-family: Fixel;
		cursor: pointer;
		transition:
			background-color 0.15s ease,
			color 0.15s ease,
			transform 0.1s ease;
	}

	.reset-btn:hover {
		background: #ebc5d3;
		color: #703d57;
	}

	.reset-btn:active {
		transform: scale(0.97);
	}

	.board-section {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		pointer-events: none;
	}

	.puzzle-tabletop.mobile .board-section {
		flex: 0 0 auto;
		margin-top: 0.75rem;
	}

	.heart-board {
		position: relative;
		flex-shrink: 0;
		filter: drop-shadow(0 10px 24px rgba(36, 12, 24, 0.35));
		transition: transform 0.3s ease;
	}

	.heart-board.solved {
		animation: heartbeat 1.1s ease-in-out 2;
	}

	.board-cell {
		position: absolute;
		box-sizing: border-box;
		background: #957186;
		box-shadow: inset 0 0 0 1px rgba(235, 197, 211, 0.28);
		pointer-events: none;
	}

	.snap-cell {
		position: absolute;
		box-sizing: border-box;
		pointer-events: none;
		z-index: 2;
	}

	.snap-cell.valid {
		background-color: var(--preview-color);
		opacity: 0.5;
		box-shadow: inset 0 0 0 2px #ebc5d3;
	}

	.snap-cell.invalid {
		z-index: 4;
		background-color: rgba(38, 17, 28, 0.48);
		box-shadow: inset 0 0 0 1.5px rgba(235, 197, 211, 0.5);
	}

	.board-piece {
		position: absolute;
		pointer-events: none;
		z-index: 3;
	}

	.free-piece {
		position: fixed;
		pointer-events: none;
		filter: drop-shadow(0 4px 10px rgba(30, 10, 20, 0.32));
	}

	.piece-cell {
		position: absolute;
		box-sizing: border-box;
		pointer-events: auto;
		cursor: grab;
		touch-action: none;
		transition: filter 0.1s ease;
	}

	.piece-cell:hover {
		filter: brightness(1.08);
	}

	.piece-cell:active {
		cursor: grabbing;
	}

	.heart-outline {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 5;
		overflow: visible;
	}

	.floating-piece {
		position: fixed;
		pointer-events: none;
		z-index: 10000;
		filter: drop-shadow(0 12px 20px rgba(25, 8, 17, 0.48));
		will-change: left, top;
	}

	.floating-cell {
		pointer-events: none;
		cursor: grabbing;
	}

	.win-overlay {
		position: fixed;
		inset: 0;
		z-index: 10010;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		background: radial-gradient(circle, rgba(112, 61, 87, 0.45) 0%, rgba(112, 61, 87, 0.15) 70%);
		animation: fadeIn 0.4s ease-out;
	}

	.amo-te-text {
		font-family: Fixel, sans-serif;
		font-weight: 900;
		font-size: clamp(4.2rem, 17vw, 13.5rem);
		line-height: 1;
		letter-spacing: 0.03em;
		color: #ebc5d3;
		-webkit-text-stroke: 3px #703d57;
		text-shadow:
			0 8px 0 #703d57,
			0 16px 40px rgba(32, 10, 22, 0.78),
			0 0 70px rgba(112, 61, 87, 0.9);
		text-align: center;
		white-space: nowrap;
		animation:
			amoTeIn 0.55s cubic-bezier(0.22, 1.3, 0.36, 1) forwards,
			amoTePulse 2.2s ease-in-out 0.6s infinite;
	}

	.heart-rain {
		position: fixed;
		inset: 0;
		z-index: 10020;
		pointer-events: none;
		overflow: hidden;
	}

	.rain-heart {
		position: absolute;
		top: -12vh;
		line-height: 1;
		will-change: transform;
		filter: drop-shadow(0 4px 8px rgba(30, 10, 20, 0.35));
		animation: heartFall var(--dur) linear var(--delay) infinite;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes amoTeIn {
		0% {
			opacity: 0;
			transform: scale(0.45);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes amoTePulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.045);
		}
	}

	@keyframes heartFall {
		0% {
			transform: translate3d(0, 0, 0) rotate(var(--rot-start));
			opacity: 0;
		}
		8% {
			opacity: 1;
		}
		90% {
			opacity: 1;
		}
		100% {
			transform: translate3d(var(--drift), 122vh, 0) rotate(var(--rot-end));
			opacity: 0;
		}
	}

	@keyframes heartbeat {
		0%,
		100% {
			transform: scale(1);
		}
		25% {
			transform: scale(1.035);
		}
		50% {
			transform: scale(0.99);
		}
		75% {
			transform: scale(1.025);
		}
	}
</style>
