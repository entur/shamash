import React from 'react';

// Line icons drawn to match GraphiQL's activity bar (1.5px stroke, currentColor).
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    height="1em"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ExamplesIcon = () => (
  <Svg>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
    <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
    <path d="M9 8h6" />
  </Svg>
);

export const MapIcon = () => (
  <Svg>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z" />
    <path d="M9 4v14M15 6v14" />
  </Svg>
);

export const FindIdIcon = () => (
  <Svg>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 1-.2 2-.6 3" />
    <circle cx="12" cy="10" r="2.25" />
    <circle cx="17.5" cy="17.5" r="2.75" />
    <path d="m19.5 19.5 2 2" />
  </Svg>
);
