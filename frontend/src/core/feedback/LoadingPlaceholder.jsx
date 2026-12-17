/** Segnaposto di caricamento accessibile con blocchi "scheletro". */
export function LoadingPlaceholder({ lines = 3, label = 'Caricamento…', className = '' }) {
  return (
    <div role="status" aria-busy="true" className={`fb-loading ${className}`.trim()}>
      <span className="fb-sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="fb-skeleton" aria-hidden="true" style={{ width: `${100 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function Skeleton({ width = '100%', height = '1rem', className = '' }) {
  return <div className={`fb-skeleton ${className}`.trim()} aria-hidden="true" style={{ width, height }} />;
}

export default LoadingPlaceholder;
