import type { MenuItem } from "../../types/MenuItem";
import ImageBlock from "./ImageBlock";
import styles from "./Gallery.module.css";

interface GalleryProps {
  items: MenuItem[];
  onSelect: (item: MenuItem) => void;
}

export default function Gallery({ items, onSelect }: GalleryProps) {
  if (items.length === 0) {
    return <p className={styles.empty}>No sequences found in the dataset.</p>;
  }

  return (
    <div className={styles.grid}>
      {items.map((item) => (
        <ImageBlock key={item.id} {...item} onClick={() => onSelect(item)} />
      ))}
    </div>
  );
}
