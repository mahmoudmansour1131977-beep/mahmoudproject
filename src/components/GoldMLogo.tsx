import { useId, useState } from 'react';

const GENERATED_LOGO_SRC = '/src/assets/images/app_gold_logo_1797642201449.jpg';

interface GoldMLogoProps {
  className?: string;
}

/**
 * Geometric metallic gold monogram featuring a horizontal (standard) M
 * alongside a vertical (90-degree rotated) M.
 */
export function GoldMLogoMark({ className = 'w-10 h-10' }: GoldMLogoProps) {
  const gradId = useId().replace(/:/g, '');
  const shineId = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 220 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="220" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9A711D" />
          <stop offset="30%" stopColor="#E6C35C" />
          <stop offset="52%" stopColor="#F8E7A2" />
          <stop offset="76%" stopColor="#C99A2E" />
          <stop offset="100%" stopColor="#8C6314" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="110" x2="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B88B22" />
          <stop offset="50%" stopColor="#F3DC8D" />
          <stop offset="100%" stopColor="#D4A63B" />
        </linearGradient>
      </defs>

      {/* Horizontal M */}
      <path
        d="M14 92V18H30L60 60L90 18H106V92H90V44L60 84L30 44V92H14Z"
        fill={`url(#${gradId})`}
        stroke="#8F6715"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      <rect x="117" y="49" width="6" height="12" rx="3" fill={`url(#${shineId})`} opacity="0.85" />

      {/* Vertical M (rotated 90° beside the horizontal M) */}
      <path
        d="M134 14H208V29H161L200 55L161 81H208V96H134V81L175 55L134 29V14Z"
        fill={`url(#${gradId})`}
        stroke="#8F6715"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Refined top-right brand logo badge using the generated luxury metallic gold crest,
 * with a clean SVG fallback to guarantee zero broken images.
 */
export function AppBrandLogo({
  size = 'md',
}: {
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'sm'
      ? 'w-9 h-9'
      : 'w-11 h-11';

  return (
    <div
      className={`${dims} rounded-xl bg-[#4E1015] border-2 border-[#D4A635] shadow-[0_3px_12px_rgba(78,16,21,0.28)] overflow-hidden flex items-center justify-center shrink-0`}
    >
      {imgFailed ? (
        <GoldMLogoMark className="w-4/5 h-4/5" />
      ) : (
        <img
          src={GENERATED_LOGO_SRC}
          alt="شعار برنامج المبيعات ومراقبة المخزون"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}

/**
 * Full-screen fixed background emblem rendered behind the workspace and auth view.
 */
export function GoldMBackgroundWatermark() {
  const gradId = useId().replace(/:/g, '');
  const ringGradId = useId().replace(/:/g, '');

  return (
    <div
      className="fixed inset-0 pointer-events-none select-none z-0 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 640 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[82vw] max-w-[780px] h-auto opacity-[0.22]"
      >
        <defs>
          <linearGradient id={gradId} x1="40" y1="20" x2="600" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8E6412" />
            <stop offset="30%" stopColor="#D4A62F" />
            <stop offset="50%" stopColor="#F5DC86" />
            <stop offset="72%" stopColor="#C18F1E" />
            <stop offset="100%" stopColor="#7C540B" />
          </linearGradient>
          <linearGradient id={ringGradId} x1="0" y1="0" x2="640" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B8871B" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#F0D06B" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#8E6412" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        <rect
          x="18"
          y="18"
          width="604"
          height="284"
          rx="28"
          stroke={`url(#${ringGradId})`}
          strokeWidth="3.5"
        />

        {/* Horizontal M */}
        <path
          d="M64 252V68H106L182 174L258 68H300V252H258V135L182 238L106 135V252H64Z"
          fill={`url(#${gradId})`}
        />

        <line
          x1="336"
          y1="68"
          x2="336"
          y2="252"
          stroke={`url(#${gradId})`}
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.75"
        />

        {/* Vertical M (rotated 90° upright beside the horizontal M) */}
        <path
          d="M372 68H572V108H446L548 160L446 212H572V252H372V212L478 160L372 108V68Z"
          fill={`url(#${gradId})`}
        />
      </svg>
    </div>
  );
}
