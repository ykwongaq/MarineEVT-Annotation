import { useState } from "react";
import type { MenuItem } from "../../types/MenuItem";
import { API_BASE } from "../../service/ApiClient";
import styles from "./ImageBlock.module.css";

interface ImageBlockProps extends MenuItem {
  onClick: () => void;
}

export default function ImageBlock({ id, video_id, image_url, onClick }: ImageBlockProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div id={`image-block-${id}`} className={styles.card} onClick={onClick}>
      <div className={styles.thumbnail}>
        {imgError ? (
          <div className={styles.placeholder}>
            <span className={styles.placeholderIcon}>▶</span>
          </div>
        ) : (
          <img
            src={`${API_BASE}${image_url}`}
            alt={video_id}
            className={styles.image}
            onError={() => setImgError(true)}
          />
        )}
      </div>
      <div className={styles.body}>
        <span className={styles.videoId} title={video_id}>
          {video_id}
        </span>
        <span className={styles.idBadge}>#{id}</span>
      </div>
    </div>
  );
}
