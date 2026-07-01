import type Data from "../../types/Data";
import styles from "./QAViewer.module.css";

interface QAViewerProps {
	data: Data;
	answerText: string;
	onAnswerChange: (value: string) => void;
}

export default function QAViewer({
	data,
	answerText,
	onAnswerChange,
}: QAViewerProps) {
	return (
		<div className={styles.container}>
			<div className={styles.section}>
				<div className={styles.label}>Question</div>
				<div className={styles.text}>{data.question}</div>
			</div>
			<div className={styles.section}>
				<div className={styles.label}>Answer</div>
				<textarea
					className={styles.answerTextarea}
					value={answerText}
					onChange={(e) => onAnswerChange(e.target.value)}
					rows={6}
				/>
			</div>
		</div>
	);
}
