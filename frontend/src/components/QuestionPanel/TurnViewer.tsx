import type Turn from "../../types/Turn";
import styles from "./TurnViewer.module.css";

interface TurnViewerProps {
	turns: Turn[];
	currentIndex: number;
	onIndexChange: (index: number) => void;
	onTurnChange: (index: number, updatedTurn: Turn) => void;
}

type ParsedResponse =
	| { kind: "answer"; content: string }
	| { kind: "grounding"; prompt: string }
	| { kind: "sampling"; startTime: string; endTime: string }
	| { kind: "raw"; text: string };

function parseResponse(response: string): ParsedResponse {
	if (/^<ana?swer>/i.test(response)) {
		const content = response
			.replace(/^<ana?swer>/i, "")
			.replace(/<\/ana?swer>$/i, "")
			.trim();
		return { kind: "answer", content };
	}
	try {
		const parsed = JSON.parse(response);
		if (
			Array.isArray(parsed) &&
			parsed[0]?.function?.name === "object_grounding"
		) {
			return {
				kind: "grounding",
				prompt: parsed[0].function.arguments?.prompt ?? "",
			};
		}
		if (
			Array.isArray(parsed) &&
			parsed[0]?.function?.name === "video_sampling"
		) {
			const args = parsed[0].function.arguments ?? {};
			return {
				kind: "sampling",
				startTime: args.start_time ?? "",
				endTime: args.end_time ?? "",
			};
		}
	} catch {}
	return { kind: "raw", text: response };
}

function buildResponse(parsed: ParsedResponse): string {
	switch (parsed.kind) {
		case "answer":
			return `<answer>${parsed.content}</answer>`;
		case "grounding":
			return JSON.stringify([
				{
					function: {
						name: "object_grounding",
						arguments: { prompt: parsed.prompt },
					},
				},
			]);
		case "sampling":
			return JSON.stringify([
				{
					function: {
						name: "video_sampling",
						arguments: {
							start_time: parsed.startTime,
							end_time: parsed.endTime,
						},
					},
				},
			]);
		case "raw":
			return parsed.text;
	}
}

export default function TurnViewer({
	turns,
	currentIndex,
	onIndexChange,
	onTurnChange,
}: TurnViewerProps) {
	if (turns.length === 0) {
		return <div className={styles.empty}>No turns available.</div>;
	}

	const turn = turns[currentIndex];
	const parsed = parseResponse(turn.assistant_response);

	function handleResponseChange(updated: ParsedResponse) {
		const newResponse = buildResponse(updated);
		onTurnChange(currentIndex, {
			...turn,
			assistant_response: newResponse,
		});
	}

	return (
		<div className={styles.container}>
			<div className={styles.header}>
				<span className={styles.turnLabel}>
					Turn {currentIndex + 1} / {turns.length}
				</span>
				<div className={styles.navBtns}>
					<button
						className={styles.navBtn}
						onClick={() => onIndexChange(currentIndex - 1)}
						disabled={currentIndex === 0}
					>
						← Prev
					</button>
					<button
						className={styles.navBtn}
						onClick={() => onIndexChange(currentIndex + 1)}
						disabled={currentIndex === turns.length - 1}
					>
						Next →
					</button>
				</div>
			</div>

			<div className={styles.body}>
				<div className={styles.section}>
					<div className={styles.label}>Assistant Response</div>
					{parsed.kind === "answer" && (
						<div className={styles.editField}>
							<span className={styles.responseType}>
								Assistant answer question:
							</span>
							<textarea
								className={styles.responseTextarea}
								value={parsed.content}
								onChange={(e) =>
									handleResponseChange({
										...parsed,
										content: e.target.value,
									})
								}
								rows={4}
							/>
						</div>
					)}
					{parsed.kind === "grounding" && (
						<div className={styles.editField}>
							<span className={styles.responseType}>
								Assistant designed to conduct object grounding with:
							</span>
							<input
								className={styles.responseInput}
								type="text"
								value={parsed.prompt}
								onChange={(e) =>
									handleResponseChange({
										...parsed,
										prompt: e.target.value,
									})
								}
							/>
						</div>
					)}
					{parsed.kind === "sampling" && (
						<div className={styles.editField}>
							<span className={styles.responseType}>
								Assistant designed to do video sampling:
							</span>
							<div className={styles.samplingRow}>
								<label className={styles.samplingLabel}>
									Start frame:
									<input
										className={styles.responseInput}
										type="text"
										value={parsed.startTime}
										onChange={(e) =>
											handleResponseChange({
												...parsed,
												startTime: e.target.value,
											})
										}
									/>
								</label>
								<label className={styles.samplingLabel}>
									End frame:
									<input
										className={styles.responseInput}
										type="text"
										value={parsed.endTime}
										onChange={(e) =>
											handleResponseChange({
												...parsed,
												endTime: e.target.value,
											})
										}
									/>
								</label>
							</div>
						</div>
					)}
					{parsed.kind === "raw" && (
						<div className={styles.text}>{parsed.text}</div>
					)}
				</div>
			</div>
		</div>
	);
}
