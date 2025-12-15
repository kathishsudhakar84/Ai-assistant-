
import React from 'react';

const SpeakerIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 9v6h4l5 5V4L7 9H3z" />
    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM19 12c0 2.21-.89 4.21-2.35 5.65l1.42 1.42C19.61 17.53 21 14.96 21 12s-1.39-5.53-3.93-7.07l-1.42 1.42C18.11 7.79 19 9.79 19 12z" />
  </svg>
);

export default SpeakerIcon;
