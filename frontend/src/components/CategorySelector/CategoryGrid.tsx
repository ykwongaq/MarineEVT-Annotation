import { useState } from "react";
import { API_BASE } from "../../service/ApiClient";
import styles from "./CategoryGrid.module.css";

export interface Category {
	/** The raw value used for lookups (e.g. the dimension/subdimension string). */
	value: string;
	/** Human-friendly label shown on the card. */
	label: string;
	/** Number of items in this category. */
	count: number;
	/** Representative thumbnail URL (first item's image), if any. */
	thumbnail?: string;
}

interface CategoryCardProps {
	category: Category;
	onSelect: (value: string) => void;
}

function CategoryCard({ category, onSelect }: CategoryCardProps) {
	const [imgError, setImgError] = useState(false);

	return (
		<div className={styles.card} onClick={() => onSelect(category.value)}>
			<div className={styles.thumbnail}>
				{imgError || !category.thumbnail ? (
					<div className={styles.placeholder}>
						<span className={styles.placeholderIcon}>▶</span>
					</div>
				) : (
					<img
						src={`${API_BASE}${category.thumbnail}`}
						alt={category.label}
						className={styles.image}
						onError={() => setImgError(true)}
					/>
				)}
			</div>
			<div className={styles.body}>
				<span className={styles.label} title={category.label}>
					{category.label}
				</span>
				<span className={styles.countBadge}>
					{category.count} item{category.count !== 1 ? "s" : ""}
				</span>
			</div>
		</div>
	);
}

interface CategoryGridProps {
	categories: Category[];
	onSelect: (value: string) => void;
	emptyMessage?: string;
}

export default function CategoryGrid({
	categories,
	onSelect,
	emptyMessage = "Nothing to show.",
}: CategoryGridProps) {
	if (categories.length === 0) {
		return <p className={styles.empty}>{emptyMessage}</p>;
	}

	return (
		<div className={styles.grid}>
			{categories.map((category) => (
				<CategoryCard
					key={category.value}
					category={category}
					onSelect={onSelect}
				/>
			))}
		</div>
	);
}
