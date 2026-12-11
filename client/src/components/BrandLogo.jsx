export default function BrandLogo({ size = 42, showSub = true, dark = false, subtitle = 'Health for Healthy Villages' }) {
  return (
    <span className="brand-wrap-inline">
      <span
        className="brand-logo-box"
        style={{ width: size, height: size }}
      >
        <img src="/swasthya-logo.jpg" alt="Swasthya Setu logo" />
      </span>
      <span className="brand-text-col">
        <span className="brand" style={{ color: dark ? '#FFFFFF' : '#1b1b3a' }}>Swasthya Setu</span>
        {showSub && (
          <span className="brand-sub" style={{ color: dark ? '#B8D4CC' : '#002a22' }}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
