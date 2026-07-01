import { useState, useEffect, useMemo } from "react";
import styles from "./App.module.css";
import Gallery from "./components/VideoGallery/Gallery";
import CategoryGrid, {
  type Category,
} from "./components/CategorySelector/CategoryGrid";
import QuestionPanel from "./components/QuestionPanel/QuestionPanel";
import { getMenu } from "./service/GetMenuService";
import type { MenuItem } from "./types/MenuItem";

/** Insert spaces before capital letters so "SemanticReasoning" reads as
 *  "Semantic Reasoning" while keeping the raw value for lookups. */
function humanize(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
}

function App() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchId, setSearchId] = useState("");

  const [selectedDimension, setSelectedDimension] = useState<string | null>(
    null
  );
  const [selectedSubdimension, setSelectedSubdimension] = useState<
    string | null
  >(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  useEffect(() => {
    const handle = getMenu({
      onLoading: () => setLoading(true),
      onError: (err) => {
        setError(err.message);
        setLoading(false);
      },
      onComplete: (items) => {
        setMenuItems(items);
        setLoading(false);
      },
    });
    return () => handle.cancel();
  }, []);

  // Dimension cards, derived from the full menu.
  const dimensions = useMemo<Category[]>(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of menuItems) {
      const list = map.get(item.dimension) ?? [];
      list.push(item);
      map.set(item.dimension, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, list]) => ({
        value,
        label: humanize(value),
        count: list.length,
        thumbnail: list[0]?.image_url,
      }));
  }, [menuItems]);

  // Sub-dimension cards for the currently selected dimension.
  const subdimensions = useMemo<Category[]>(() => {
    if (!selectedDimension) return [];
    const map = new Map<string, MenuItem[]>();
    for (const item of menuItems) {
      if (item.dimension !== selectedDimension) continue;
      const list = map.get(item.subdimension) ?? [];
      list.push(item);
      map.set(item.subdimension, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, list]) => ({
        value,
        label: humanize(value),
        count: list.length,
        thumbnail: list[0]?.image_url,
      }));
  }, [menuItems, selectedDimension]);

  // Items belonging to the selected (dimension, subdimension), sorted by id.
  const galleryItems = useMemo<MenuItem[]>(() => {
    if (!selectedDimension || !selectedSubdimension) return [];
    return menuItems
      .filter(
        (item) =>
          item.dimension === selectedDimension &&
          item.subdimension === selectedSubdimension
      )
      .sort((a, b) => a.id - b.id);
  }, [menuItems, selectedDimension, selectedSubdimension]);

  function handleSearch() {
    const trimmed = searchId.trim();
    if (!trimmed) return;

    // Try exact video_id match first (within the current sub-dimension)
    const videoMatch = galleryItems.find((item) => item.video_id === trimmed);
    if (videoMatch) {
      scrollToBlock(videoMatch.id);
      return;
    }

    // Try numeric ID match
    const id = parseInt(trimmed, 10);
    if (!isNaN(id)) {
      let targetId = id;
      const el = document.getElementById(`image-block-${id}`);
      if (!el) {
        if (galleryItems.length === 0) return;
        targetId = galleryItems.reduce(
          (nearest, item) =>
            Math.abs(item.id - id) < Math.abs(nearest - id) ? item.id : nearest,
          galleryItems[0].id
        );
      }
      scrollToBlock(targetId);
    }
  }

  function scrollToBlock(id: number) {
    const targetEl = document.getElementById(`image-block-${id}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      targetEl.classList.add(styles.highlightBlock);
      setTimeout(() => targetEl.classList.remove(styles.highlightBlock), 1500);
    }
  }

  // Breadcrumb: which stage are we on?
  const inGallery = selectedDimension && selectedSubdimension && !selectedItem;

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div>
            <h1 className={styles.title}>MarineEVT</h1>
            <p className={styles.subtitle}>
              Marine Event Video Tracking Dataset
            </p>
          </div>
          {inGallery && (
            <div className={styles.search}>
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
                placeholder="Search by ID (#) or Video ID..."
                className={styles.searchInput}
              />
              <button className={styles.searchBtn} onClick={handleSearch}>
                Go
              </button>
            </div>
          )}
        </div>
      </header>

      <main className={styles.main}>
        {selectedItem ? (
          <QuestionPanel
            item={selectedItem}
            items={galleryItems}
            onBack={() => setSelectedItem(null)}
            onNavigate={setSelectedItem}
          />
        ) : (
          <>
            {loading && (
              <div className={styles.status}>
                <span className={styles.statusDot} />
                Loading dataset…
              </div>
            )}
            {error && (
              <div className={`${styles.status} ${styles.statusError}`}>
                {error}
              </div>
            )}
            {!loading && !error && (
              <>
                {/* Stage 1: pick a dimension */}
                {!selectedDimension && (
                  <>
                    <div className={styles.count}>
                      {dimensions.length} dimension
                      {dimensions.length !== 1 ? "s" : ""}
                    </div>
                    <CategoryGrid
                      categories={dimensions}
                      onSelect={setSelectedDimension}
                      emptyMessage="No dimensions found in the dataset."
                    />
                  </>
                )}

                {/* Stage 2: pick a sub-dimension */}
                {selectedDimension && !selectedSubdimension && (
                  <>
                    <div className={styles.breadcrumb}>
                      <button
                        className={styles.crumbBtn}
                        onClick={() => setSelectedDimension(null)}
                      >
                        ← Dimensions
                      </button>
                      <span className={styles.crumbSep}>/</span>
                      <span className={styles.crumbCurrent}>
                        {humanize(selectedDimension)}
                      </span>
                    </div>
                    <div className={styles.count}>
                      {subdimensions.length} sub-dimension
                      {subdimensions.length !== 1 ? "s" : ""}
                    </div>
                    <CategoryGrid
                      categories={subdimensions}
                      onSelect={setSelectedSubdimension}
                      emptyMessage="No sub-dimensions found for this dimension."
                    />
                  </>
                )}

                {/* Stage 3: pick an item to annotate */}
                {selectedDimension && selectedSubdimension && (
                  <>
                    <div className={styles.breadcrumb}>
                      <button
                        className={styles.crumbBtn}
                        onClick={() => {
                          setSelectedDimension(null);
                          setSelectedSubdimension(null);
                        }}
                      >
                        ← Dimensions
                      </button>
                      <span className={styles.crumbSep}>/</span>
                      <button
                        className={styles.crumbBtn}
                        onClick={() => setSelectedSubdimension(null)}
                      >
                        {humanize(selectedDimension)}
                      </button>
                      <span className={styles.crumbSep}>/</span>
                      <span className={styles.crumbCurrent}>
                        {humanize(selectedSubdimension)}
                      </span>
                    </div>
                    <div className={styles.count}>
                      {galleryItems.length} sequence
                      {galleryItems.length !== 1 ? "s" : ""}
                    </div>
                    <Gallery items={galleryItems} onSelect={setSelectedItem} />
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
