import styles from "./QAViewer.module.css";

interface QAViewerProps {
	questionText: string;
	onQuestionChange: (value: string) => void;
	answerText: string;
	onAnswerChange: (value: string) => void;
}

export default function QAViewer({
	questionText,
	onQuestionChange,
	answerText,
	onAnswerChange,
}: QAViewerProps) {
	return (
		<div className={styles.container}>
			<div className={styles.section}>
				<div className={styles.label}>Question</div>
				<textarea
					className={styles.answerTextarea}
					value={questionText}
					onChange={(e) => onQuestionChange(e.target.value)}
					rows={4}
				/>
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
