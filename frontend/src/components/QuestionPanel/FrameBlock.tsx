import { useState, useRef, useCallback } from "react";
import { API_BASE } from "../../service/ApiClient";
import styles from "./FrameBlock.module.css";

interface FrameBlockProps {
	src: string;
	current: number;
	total: number;
	boxes?: number[][] | null;
	editable?: boolean;
	onBoxesChange?: (boxes: number[][]) => void;
	onPrev: () => void;
	onNext: () => void;
}

interface DrawState {
	drawing: boolean;
	startX: number;
	startY: number;
	curX: number;
	curY: number;
}

export default function FrameBlock({
	src,
	current,
	total,
	boxes,
	editable,
	onBoxesChange,
	onPrev,
	onNext,
}: FrameBlockProps) {
	const [imgNatural, setImgNatural] = useState<{ w: number; h: number } | null>(
		null,
	);
	const [draw, setDraw] = useState<DrawState | null>(null);
	const svgRef = useRef<SVGSVGElement>(null);

	const toViewBoxCoords = useCallback(
		(clientX: number, clientY: number) => {
			const svg = svgRef.current;
			if (!svg || !imgNatural) return null;
			const rect = svg.getBoundingClientRect();
			// Account for preserveAspectRatio="xMidYMid meet" centering
			const scale = Math.min(
				rect.width / imgNatural.w,
				rect.height / imgNatural.h,
			);
			const renderedW = imgNatural.w * scale;
			const renderedH = imgNatural.h * scale;
			const offsetX = (rect.width - renderedW) / 2;
			const offsetY = (rect.height - renderedH) / 2;
			return {
				x: (clientX - rect.left - offsetX) / scale,
				y: (clientY - rect.top - offsetY) / scale,
			};
		},
		[imgNatural],
	);

	function handleMouseDown(e: React.MouseEvent) {
		if (!editable || !onBoxesChange) return;
		const coords = toViewBoxCoords(e.clientX, e.clientY);
		if (!coords) return;
		setDraw({
			drawing: true,
			startX: coords.x,
			startY: coords.y,
			curX: coords.x,
			curY: coords.y,
		});
	}

	function handleMouseMove(e: React.MouseEvent) {
		if (!draw?.drawing) return;
		const coords = toViewBoxCoords(e.clientX, e.clientY);
		if (!coords) return;
		setDraw((prev) =>
			prev ? { ...prev, curX: coords.x, curY: coords.y } : null,
		);
	}

	function handleMouseUp() {
		if (!draw?.drawing || !onBoxesChange) {
			setDraw(null);
			return;
		}
		const newBox: number[] = [draw.startX, draw.startY, draw.curX, draw.curY];
		// Only add if the box has meaningful size
		if (
			Math.abs(draw.curX - draw.startX) > 2 ||
			Math.abs(draw.curY - draw.startY) > 2
		) {
			onBoxesChange([...(boxes ?? []), newBox]);
		}
		setDraw(null);
	}

	function handleBoxClick(index: number, e: React.MouseEvent) {
		if (!editable || !onBoxesChange) return;
		e.stopPropagation();
		const currentBoxes = boxes ?? [];
		onBoxesChange(currentBoxes.filter((_, i) => i !== index));
	}

	const allBoxes = boxes ?? [];

	return (
		<div className={styles.container}>
			<img
				src={`${API_BASE}${src}`}
				alt={`Frame ${current + 1}`}
				className={styles.image}
				onLoad={(e) => {
					const img = e.currentTarget;
					setImgNatural({ w: img.naturalWidth, h: img.naturalHeight });
				}}
			/>
			{imgNatural && (allBoxes.length > 0 || editable) && (
				<svg
					ref={svgRef}
					className={`${styles.overlay} ${editable ? styles.overlayInteractive : ""}`}
					viewBox={`0 0 ${imgNatural.w} ${imgNatural.h}`}
					preserveAspectRatio="xMidYMid meet"
					onMouseDown={handleMouseDown}
					onMouseMove={handleMouseMove}
					onMouseUp={handleMouseUp}
					onMouseLeave={() => setDraw(null)}
				>
					{allBoxes.map((box, i) => (
						<rect
							key={i}
							x={Math.min(box[0], box[2])}
							y={Math.min(box[1], box[3])}
							width={Math.abs(box[2] - box[0])}
							height={Math.abs(box[3] - box[1])}
							fill="rgba(255, 255, 0, 0.1)"
							stroke="#ffff00"
							strokeWidth="3"
							className={editable ? styles.boxInteractive : undefined}
							onClick={(e) => handleBoxClick(i, e)}
						/>
					))}
					{draw?.drawing && (
						<rect
							x={Math.min(draw.startX, draw.curX)}
							y={Math.min(draw.startY, draw.curY)}
							width={Math.abs(draw.curX - draw.startX)}
							height={Math.abs(draw.curY - draw.startY)}
							fill="rgba(0, 255, 255, 0.1)"
							stroke="#00ffff"
							strokeWidth="2"
							strokeDasharray="6 4"
						/>
					)}
				</svg>
			)}
			<button
				className={`${styles.navBtn} ${styles.navLeft}`}
				onClick={onPrev}
				aria-label="Previous frame"
			>
				‹
			</button>
			<button
				className={`${styles.navBtn} ${styles.navRight}`}
				onClick={onNext}
				aria-label="Next frame"
			>
				›
			</button>
			<div className={styles.counter}>
				{current + 1} / {total}
			</div>
		</div>
	);
}
