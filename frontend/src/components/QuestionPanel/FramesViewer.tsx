import { useState, useEffect, useRef } from "react";
import { API_BASE } from "../../service/ApiClient";
import FrameBlock from "./FrameBlock";
import styles from "./FramesViewer.module.css";

interface FramesViewerProps {
	frames: string[];
	boxes?: number[][][] | null;
	samplingRange?: { start: number; end: number } | null;
	editableBoxes?: boolean;
	onBoxesChange?: (boxes: number[][][]) => void;
}

function getFrameTime(framePath: string): number {
	const match = framePath.match(/frame_(\d+)/i);
	return match ? parseInt(match[1], 10) : -1;
}

export default function FramesViewer({
	frames,
	boxes,
	samplingRange,
	editableBoxes,
	onBoxesChange,
}: FramesViewerProps) {
	const [current, setCurrent] = useState(0);
	const [playing, setPlaying] = useState(true);
	const filmstripRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		setPlaying(true);
		if (samplingRange) {
			const first = frames.findIndex((f) => {
				const t = getFrameTime(f);
				return t >= samplingRange.start && t <= samplingRange.end;
			});
			setCurrent(first >= 0 ? first : 0);
		} else {
			setCurrent(0);
		}
	}, [frames, samplingRange]);

	useEffect(() => {
		if (!playing || frames.length === 0) return;
		if (samplingRange) {
			const rangeIndices = frames
				.map((f, i) => ({ i, t: getFrameTime(f) }))
				.filter(({ t }) => t >= samplingRange.start && t <= samplingRange.end)
				.map(({ i }) => i);
			if (rangeIndices.length === 0) return;
			const id = setInterval(() => {
				setCurrent((c) => {
					const pos = rangeIndices.indexOf(c);
					if (pos === -1) return rangeIndices[0];
					return rangeIndices[(pos + 1) % rangeIndices.length];
				});
			}, 1000);
			return () => clearInterval(id);
		}
		const id = setInterval(() => {
			setCurrent((c) => (c + 1) % frames.length);
		}, 1000);
		return () => clearInterval(id);
	}, [playing, frames, samplingRange]);

	useEffect(() => {
		const el = filmstripRef.current?.querySelector(
			`[data-index="${current}"]`,
		) as HTMLElement | null;
		el?.scrollIntoView({
			behavior: "smooth",
			block: "nearest",
			inline: "center",
		});
	}, [current]);

	function prev() {
		setCurrent((c) => (c - 1 + frames.length) % frames.length);
	}

	function next() {
		setCurrent((c) => (c + 1) % frames.length);
	}

	if (frames.length === 0) {
		return <div className={styles.empty}>No frames available.</div>;
	}

	return (
		<div className={styles.viewer}>
			<div className={styles.controls}>
				<button
					className={styles.playBtn}
					onClick={() => setPlaying((p) => !p)}
				>
					<span className={playing ? "" : styles.btnTextHidden}>⏸ Pause</span>
					<span className={playing ? styles.btnTextHidden : ""}>▶ Play</span>
				</button>
				<span className={styles.frameLabel}>
					Frame {current + 1} of {frames.length}
				</span>
			</div>
			<FrameBlock
				src={frames[current]}
				current={current}
				total={frames.length}
				boxes={boxes?.[current] ?? null}
				editable={editableBoxes}
				onBoxesChange={
					onBoxesChange
						? (frameBoxes) => {
								const allBoxes = boxes ? [...boxes] : [];
								allBoxes[current] = frameBoxes;
								onBoxesChange(allBoxes);
							}
						: undefined
				}
				onPrev={prev}
				onNext={next}
			/>
			<div className={styles.filmstrip} ref={filmstripRef}>
				{frames.map((frame, i) => {
					const t = samplingRange ? getFrameTime(frame) : -1;
					const inRange =
						samplingRange != null &&
						t >= samplingRange.start &&
						t <= samplingRange.end;
					return (
						<button
							key={i}
							data-index={i}
							className={[
								styles.filmItem,
								inRange ? styles.filmItemInRange : "",
								i === current ? styles.filmItemActive : "",
							]
								.filter(Boolean)
								.join(" ")}
							onClick={() => setCurrent(i)}
						>
							<img
								src={`${API_BASE}${frame}`}
								alt={`Frame ${i + 1}`}
								className={styles.filmImg}
							/>
						</button>
					);
				})}
			</div>
		</div>
	);
}
