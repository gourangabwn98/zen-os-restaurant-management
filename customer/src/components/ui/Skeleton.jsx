export default function Skeleton({ width = "100%", height = 16, radius, style }) {
  return <div className="skeleton" style={{ width, height, borderRadius: radius, ...style }} />;
}

/** Placeholder matching the product grid while the menu loads. */
export function MenuSkeleton({ withHero = false }) {
  return (
    <div role="status" aria-label="Loading menu">
      {withHero && <Skeleton height={168} radius={22} />}
      {withHero && (
        <div style={{ display: "flex", gap: 10, margin: "16px 0 20px", overflow: "hidden" }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} width={60} height={60} radius="50%" style={{ flex: "none" }} />)}
        </div>
      )}
      <div className="grid">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={218} radius={18} />)}
      </div>
    </div>
  );
}
