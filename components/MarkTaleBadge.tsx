const MARKTALE_URL = 'https://www.marktaleworld.com/';

// Under the live chat: "Brand created by" and the MarkTale logo, which turns over every few
// seconds into a link to the MarkTale World website (and turns at once on hover or focus).
export function MarkTaleBadge() {
  return (
    <div className="mt">
      <span className="mt-label">Brand created by</span>
      <a className="mt-flip" href={MARKTALE_URL} target="_blank" rel="noopener" aria-label="Brand created by MarkTale World. Visit marktaleworld.com">
        <span className="mt-face mt-front">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/marktale.png" alt="" width={86} height={30} />
        </span>
        <span className="mt-face mt-back">
          marktaleworld.com
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
            <path fill="currentColor" d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
          </svg>
        </span>
      </a>
    </div>
  );
}

export { MARKTALE_URL };
