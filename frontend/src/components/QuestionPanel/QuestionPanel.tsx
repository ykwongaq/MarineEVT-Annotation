import { useState, useEffect, useRef, useCallback } from "react";
import type { MenuItem } from "../../types/MenuItem";
import type Data from "../../types/Data";
import type Turn from "../../types/Turn";
import { getData } from "../../service/GetDataService";
import { saveData } from "../../service/SaveDataService";
import { downloadData } from "../../service/DownloadDataService";
import FramesViewer from "./FramesViewer";
import QAViewer from "./QAViewer";
import TurnViewer from "./TurnViewer";
import styles from "./QuestionPanel.module.css";

interface QuestionPanelProps {
	item: MenuItem;
	items: MenuItem[];
	onBack: () => void;
	onNavigate: (item: MenuItem) => void;
}

function parseBoxes(toolOutput: string | null): number[][][] | null {
	if (!toolOutput) return null;
	try {
		const parsed = JSON.parse(toolOutput);
		const boxes = parsed?.boxes;
		if (!Array.isArray(boxes)) return null;
		return boxes.map((frameBoxes: unknown[]) =>
			(Array.isArray(frameBoxes) ? frameBoxes : []).map((box: unknown) =>
				(Array.isArray(box) ? box : []).map((v: unknown) =>
					parseFloat(String(v)),
				),
			),
		);
	} catch {}
	return null;
}

function parseSamplingRange(
	response: string,
): { start: number; end: number } | null {
	try {
		const parsed = JSON.parse(response);
		if (
			Array.isArray(parsed) &&
			parsed[0]?.function?.name === "video_sampling"
		) {
			const args = parsed[0].function.arguments;
			return {
				start: parseInt(args.start_time, 10),
				end: parseInt(args.end_time, 10),
			};
		}
	} catch {}
	return null;
}

function getFrameNumber(framePath: string): number {
	const match = framePath.match(/frame[_-]?(\d+)/i);
	return match ? parseInt(match[1], 10) : -1;
}

/** Replace visual_input for turns after the sampling turn with the
 *  sampling turn's own frame set filtered to [rangeStart, rangeEnd].
 *  When clearBoxes is true, also clears tool_output since old bounding
 *  boxes are misaligned with the new frame list (only on explicit user
 *  edit, not on save-time re-application). */
function applySamplingRange<
	T extends { visual_input: string[]; tool_output?: string | null },
>(
	turns: T[],
	samplingIdx: number,
	endIdx: number,
	rangeStart: number,
	rangeEnd: number,
	clearBoxes = true,
): T[] {
	const sourceFrames = turns[samplingIdx].visual_input;
	const filteredFrames = sourceFrames.filter((path) => {
		const n = getFrameNumber(path);
		return n >= rangeStart && n <= rangeEnd;
	});
	return turns.map((turn, i) => {
		if (i <= samplingIdx || i >= endIdx) return turn;
		const updated: T = { ...turn, visual_input: filteredFrames };
		if (clearBoxes) {
			updated.tool_output = null;
		}
		return updated;
	});
}

/** Apply every sampling turn's range to the turns that follow it,
 *  so that visual_input arrays reflect the sampling windows at save time.
 *  Does NOT clear tool_output – boxes are only cleared when the user
 *  explicitly edits a sampling range via the TurnViewer. */
function applyAllSamplingRanges(turns: Turn[]): Turn[] {
	let result = turns;
	for (let i = 0; i < result.length; i++) {
		const range = parseSamplingRange(result[i].assistant_response);
		if (!range) continue;
		let nextSampling = result.length;
		for (let j = i + 1; j < result.length; j++) {
			if (parseSamplingRange(result[j].assistant_response)) {
				nextSampling = j;
				break;
			}
		}
		result = applySamplingRange(
			result,
			i,
			nextSampling,
			range.start,
			range.end,
			false, // preserve tool_output – only filter visual_input on save
		);
	}
	return result;
}

export default function QuestionPanel({
	item,
	items,
	onBack,
	onNavigate,
}: QuestionPanelProps) {
	const [data, setData] = useState<Data | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [currentTurnIndex, setCurrentTurnIndex] = useState(0);

	const dataRef = useRef(data);
	dataRef.current = data;

	const currentIndex = items.findIndex((i) => i.id === item.id);
	const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
	const nextItem =
		currentIndex < items.length - 1 ? items[currentIndex + 1] : null;

	useEffect(() => {
		setData(null);
		setLoading(true);
		setError(null);
		const handle = getData(item.dimension, item.subdimension, item.id, {
			onLoading: () => setLoading(true),
			onError: (err) => {
				setError(err.message);
				setLoading(false);
			},
			onComplete: (d) => {
				setData(d);
				setLoading(false);
			},
		});
		return () => handle.cancel();
	}, [item.id]);

	// Track the last loaded item id so we only reset turn state on a truly new load,
	// not on in-place data mutations (e.g. editing answer, drawing boxes).
	const lastLoadedIdRef = useRef<number | null>(null);

	useEffect(() => {
		if (data && lastLoadedIdRef.current !== item.id) {
			lastLoadedIdRef.current = item.id;
			setCurrentTurnIndex(0);
		}
	}, [data, item.id]);

	const currentTurn = data?.turns?.[currentTurnIndex];
	const currentFrames = currentTurn?.visual_input ?? [];
	const boxes = currentTurn?.tool_output
		? parseBoxes(currentTurn.tool_output)
		: null;
	const samplingRange = currentTurn?.assistant_response
		? parseSamplingRange(currentTurn.assistant_response)
		: null;

	const isGroundingTurn = (() => {
		if (!currentTurn?.assistant_response) return false;
		try {
			const parsed = JSON.parse(currentTurn.assistant_response);
			return (
				Array.isArray(parsed) &&
				parsed[0]?.function?.name === "object_grounding"
			);
		} catch {
			return false;
		}
	})();

	function handleBack() {
		const current = dataRef.current;
		if (!current) {
			onBack();
			return;
		}
		const toSave = {
			...current,
			turns: applyAllSamplingRanges(current.turns),
		};
		saveData(
			{
				dimension: toSave.dimension,
				subdimension: toSave.subdimension,
				id: toSave.id,
				data: toSave,
			},
			{
				onComplete: () => onBack(),
				onError: (err) => {
					console.error("saveData failed on back:", err);
					onBack();
				},
			},
		);
	}

	function handleDownload() {
		const current = dataRef.current;
		if (!current) {
			downloadData(item.dimension, item.subdimension, {
				onError: (err) => console.error("downloadData failed:", err),
			});
			return;
		}
		const toSave = {
			...current,
			turns: applyAllSamplingRanges(current.turns),
		};
		saveData(
			{
				dimension: toSave.dimension,
				subdimension: toSave.subdimension,
				id: toSave.id,
				data: toSave,
			},
			{
				onComplete: () => {
					downloadData(toSave.dimension, toSave.subdimension, {
						onError: (err) => console.error("downloadData failed:", err),
					});
				},
				onError: (err) => {
					console.error("saveData failed before download:", err);
					downloadData(toSave.dimension, toSave.subdimension, {
						onError: (err2) => console.error("downloadData failed:", err2),
					});
				},
			},
		);
	}

	const handleNavigate = useCallback(
		(item: MenuItem) => {
			const current = dataRef.current;
			if (!current) {
				setCurrentTurnIndex(0);
				onNavigate(item);
				return;
			}
			const toSave = {
				...current,
				turns: applyAllSamplingRanges(current.turns),
			};
			saveData(
				{
					dimension: toSave.dimension,
					subdimension: toSave.subdimension,
					id: toSave.id,
					data: toSave,
				},
				{
					onComplete: () => {
						setCurrentTurnIndex(0);
						onNavigate(item);
					},
					onError: (err) => {
						console.error("saveData failed on navigate:", err);
						setCurrentTurnIndex(0);
						onNavigate(item);
					},
				},
			);
		},
		[onNavigate],
	);

	const handleNavigateRef = useRef(handleNavigate);
	handleNavigateRef.current = handleNavigate;

	useEffect(() => {
		function onKeyDown(e: KeyboardEvent) {
			const target = e.target as HTMLElement;
			if (
				target.tagName === "INPUT" ||
				target.tagName === "TEXTAREA" ||
				target.isContentEditable
			) {
				return;
			}

			const key = e.key.toLowerCase();
			if (key === "a" && prevItem) {
				e.preventDefault();
				handleNavigateRef.current(prevItem);
			} else if (key === "d" && nextItem) {
				e.preventDefault();
				handleNavigateRef.current(nextItem);
			}
		}

		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [prevItem, nextItem]);

	return (
		<div className={styles.panel}>
			<div className={styles.toolbar}>
				<button className={styles.backBtn} onClick={handleBack}>
					← Back
				</button>
				<span className={styles.videoId}>
					#{item.id} — {item.video_id}
				</span>
				<div className={styles.navBtns}>
					<button
						className={styles.navBtn}
						onClick={() => prevItem && handleNavigate(prevItem)}
						disabled={!prevItem}
					>
						← Prev
					</button>
					<button
						className={styles.navBtn}
						onClick={handleDownload}
						title="Save and download data.json"
					>
						⬇ Download
					</button>
					<button
						className={styles.navBtn}
						onClick={() => nextItem && handleNavigate(nextItem)}
						disabled={!nextItem}
					>
						Next →
					</button>
				</div>
			</div>

			<div className={styles.content}>
				{loading && (
					<div className={styles.status}>
						<span className={styles.statusDot} />
						Loading…
					</div>
				)}
				{error && (
					<div className={`${styles.status} ${styles.statusError}`}>
						{error}
					</div>
				)}
				{!loading && !error && data && (
					<div className={styles.columns}>
						<div className={styles.leftCol}>
							<FramesViewer
								frames={currentFrames}
								boxes={boxes}
								samplingRange={samplingRange}
								editableBoxes={isGroundingTurn}
								onBoxesChange={
									isGroundingTurn
										? (newBoxes) =>
												setData((prev) => {
													if (!prev) return prev;
													const newTurns = [...prev.turns];
													newTurns[currentTurnIndex] = {
														...newTurns[currentTurnIndex],
														tool_output: JSON.stringify({
															boxes: newBoxes,
														}),
													};
													return { ...prev, turns: newTurns };
												})
										: undefined
								}
							/>
						</div>
						<div className={styles.rightCol}>
							<QAViewer
								questionText={data?.question ?? ""}
								onQuestionChange={(value) =>
									setData((prev) => (prev ? { ...prev, question: value } : prev))
								}
								answerText={data?.answer ?? ""}
								onAnswerChange={(value) =>
									setData((prev) => (prev ? { ...prev, answer: value } : prev))
								}
							/>
							<TurnViewer
								turns={data?.turns ?? []}
								currentIndex={currentTurnIndex}
								onIndexChange={setCurrentTurnIndex}
								onTurnChange={(index, updatedTurn) =>
									setData((prev) => {
										if (!prev) return prev;
										const newTurns = [...prev.turns];
										newTurns[index] = updatedTurn;

										// If this is a video_sampling turn, cascade the
										// new frame range: filter visual_input for all
										// following turns until the next sampling turn.
										const range = parseSamplingRange(
											updatedTurn.assistant_response,
										);
										if (range) {
											let nextSampling = newTurns.length;
											for (let i = index + 1; i < newTurns.length; i++) {
												if (
													parseSamplingRange(newTurns[i].assistant_response)
												) {
													nextSampling = i;
													break;
												}
											}
											const filtered = applySamplingRange(
												newTurns,
												index,
												nextSampling,
												range.start,
												range.end,
											);
											return { ...prev, turns: filtered };
										}

										return { ...prev, turns: newTurns };
									})
								}
							/>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
