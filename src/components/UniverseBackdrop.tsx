import { useId } from 'react';

export function UniverseBackdrop() {
  const uid = useId().replace(/:/g, '');
  const darkStarsAId = `stars-dark-a-${uid}`;
  const darkStarsBId = `stars-dark-b-${uid}`;
  const lightStarsAId = `stars-light-a-${uid}`;
  const lightStarsBId = `stars-light-b-${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Light mode: very subtle cosmic sky + faint indigo/violet glow + easy-to-read veil */}
      <div
        className="absolute inset-0 block dark:hidden"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 18% 22%, rgba(99, 91, 214, 0.13), transparent 70%), radial-gradient(ellipse 65% 50% at 84% 76%, rgba(139, 92, 246, 0.11), transparent 70%), linear-gradient(160deg, #F6F6FD 0%, #EFEFFA 52%, #E9E8F8 100%)',
        }}
      >
        <svg className="kagaz-star-layer-a absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={lightStarsAId} width="260" height="260" patternUnits="userSpaceOnUse">
              <circle cx="24" cy="38" r="1.1" fill="#2B2A6F" fillOpacity="0.22" />
              <circle cx="96" cy="22" r="0.9" fill="#5B4FD9" fillOpacity="0.18" />
              <circle cx="178" cy="64" r="1.3" fill="#2B2A6F" fillOpacity="0.20" />
              <circle cx="232" cy="30" r="0.8" fill="#6D4AFF" fillOpacity="0.22" />
              <circle cx="58" cy="128" r="1.2" fill="#2B2A6F" fillOpacity="0.18" />
              <circle cx="144" cy="148" r="0.9" fill="#7C5CFF" fillOpacity="0.20" />
              <circle cx="218" cy="176" r="1.4" fill="#2B2A6F" fillOpacity="0.18" />
              <circle cx="42" cy="222" r="1" fill="#5B4FD9" fillOpacity="0.22" />
              <circle cx="164" cy="236" r="1.1" fill="#2B2A6F" fillOpacity="0.16" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${lightStarsAId})`} />
        </svg>

        <svg className="kagaz-star-layer-b absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={lightStarsBId} width="320" height="320" patternUnits="userSpaceOnUse">
              <circle cx="72" cy="82" r="1.2" fill="#6D4AFF" fillOpacity="0.18" />
              <circle cx="204" cy="112" r="1.5" fill="#2B2A6F" fillOpacity="0.16" />
              <circle cx="288" cy="96" r="1" fill="#5B4FD9" fillOpacity="0.20" />
              <circle cx="116" cy="214" r="1.3" fill="#2B2A6F" fillOpacity="0.18" />
              <circle cx="256" cy="264" r="1.1" fill="#6D4AFF" fillOpacity="0.18" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${lightStarsBId})`} />
        </svg>

        {/* Soft mist overlay keeps foreground text contrast high */}
        <div className="absolute inset-0 bg-[#F4F4FC]/35" />
      </div>

      {/* Dark mode: deep space with indigo/violet nebula glow, soft stars, and soft dark overlay */}
      <div
        className="absolute inset-0 hidden dark:block"
        style={{
          background:
            'radial-gradient(ellipse 68% 54% at 18% 24%, rgba(67, 63, 178, 0.44), transparent 70%), radial-gradient(ellipse 62% 52% at 82% 74%, rgba(124, 58, 237, 0.28), transparent 72%), radial-gradient(ellipse 50% 42% at 54% 48%, rgba(43, 42, 111, 0.42), transparent 75%), linear-gradient(165deg, #09081A 0%, #14132E 52%, #191642 100%)',
        }}
      >
        <svg className="kagaz-star-layer-a absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={darkStarsAId} width="260" height="260" patternUnits="userSpaceOnUse">
              <circle cx="22" cy="36" r="1.1" fill="#FFFFFF" fillOpacity="0.62" />
              <circle cx="94" cy="24" r="0.8" fill="#E0DEFF" fillOpacity="0.45" />
              <circle cx="176" cy="66" r="1.3" fill="#FFFFFF" fillOpacity="0.72" />
              <circle cx="234" cy="32" r="0.9" fill="#C4B5FD" fillOpacity="0.52" />
              <circle cx="58" cy="126" r="1.0" fill="#FFFFFF" fillOpacity="0.48" />
              <circle cx="142" cy="148" r="0.8" fill="#DDD6FE" fillOpacity="0.58" />
              <circle cx="218" cy="178" r="1.4" fill="#FFFFFF" fillOpacity="0.68" />
              <circle cx="44" cy="224" r="0.9" fill="#E0DEFF" fillOpacity="0.50" />
              <circle cx="162" cy="234" r="1.1" fill="#FFFFFF" fillOpacity="0.44" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${darkStarsAId})`} />
        </svg>

        <svg className="kagaz-star-layer-b absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={darkStarsBId} width="320" height="320" patternUnits="userSpaceOnUse">
              <circle cx="74" cy="84" r="1.5" fill="#F5F3FF" fillOpacity="0.64" />
              <circle cx="204" cy="112" r="1.1" fill="#C4B5FD" fillOpacity="0.52" />
              <circle cx="288" cy="96" r="0.9" fill="#FFFFFF" fillOpacity="0.46" />
              <circle cx="116" cy="214" r="1.6" fill="#EDE9FE" fillOpacity="0.62" />
              <circle cx="256" cy="264" r="1.2" fill="#FFFFFF" fillOpacity="0.54" />
              <circle cx="38" cy="296" r="0.8" fill="#C4B5FD" fillOpacity="0.42" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${darkStarsBId})`} />
        </svg>

        {/* Soft dark overlay so text and buttons stay high-contrast */}
        <div className="absolute inset-0 bg-[#0A091B]/30" />
      </div>
    </div>
  );
}
