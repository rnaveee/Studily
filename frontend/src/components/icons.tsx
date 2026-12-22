import type { ReactNode, SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
export type IconType = (props: IconProps) => ReactNode;

function Icon({ size = 24, children, ...rest }: IconProps) {
  const labelled = rest["aria-label"] || rest["aria-labelledby"] || rest.role;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={labelled ? undefined : true}
      {...rest}
    >
      {children}
    </svg>
  );
}

export const AlertCircle = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v5" />
    <path d="M12 16.2h.01" />
  </Icon>
);

export const AlertTriangle = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5C13.2 3.5 13.9 4.2 14.5 5.3C16.6 9.3 18.9 13.2 21 17c.9 1.7 0 3.5-2 3.5H5c-2 0-2.9-1.8-2-3.5C5.1 13.2 7.4 9.3 9.5 5.3C10.1 4.2 10.8 3.5 12 3.5Z" />
    <path d="M12 9.5v4" />
    <path d="M12 17h.01" />
  </Icon>
);

export const ArrowDown = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(90 12 12)">
      <path d="M4 12h15.5" />
      <path d="M14.15 6.15C15.32 9.14 17.14 11.09 20 12C17.14 12.91 15.32 14.86 14.15 17.85" />
    </g>
  </Icon>
);

export const ArrowLeft = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(180 12 12)">
      <path d="M4 12h15.5" />
      <path d="M14.15 6.15C15.32 9.14 17.14 11.09 20 12C17.14 12.91 15.32 14.86 14.15 17.85" />
    </g>
  </Icon>
);

export const ArrowRight = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 12h15.5" />
    <path d="M14.15 6.15C15.32 9.14 17.14 11.09 20 12C17.14 12.91 15.32 14.86 14.15 17.85" />
  </Icon>
);

export const ArrowUp = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(-90 12 12)">
      <path d="M4 12h15.5" />
      <path d="M14.15 6.15C15.32 9.14 17.14 11.09 20 12C17.14 12.91 15.32 14.86 14.15 17.85" />
    </g>
  </Icon>
);

export const Atom = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 11l1 1-1 1-1-1Z" />
    <ellipse cx="12" cy="12" rx="9.8" ry="4.2" transform="rotate(40 12 12)" />
    <ellipse cx="12" cy="12" rx="9.8" ry="4.2" transform="rotate(-40 12 12)" />
  </Icon>
);

export const Bell = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5C8.2 3.5 6 6 6 9.5C6 13 5.2 14.8 3.5 17h17C18.8 14.8 18 13 18 9.5C18 6 15.8 3.5 12 3.5Z" />
    <path d="M10 20.5h4" />
  </Icon>
);

export const BellRing = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5C8.2 3.5 6 6 6 9.5C6 13 5.2 14.8 3.5 17h17C18.8 14.8 18 13 18 9.5C18 6 15.8 3.5 12 3.5Z" />
    <path d="M10 20.5h4" />
    <path d="M3.4 3.5C2.4 4.8 2 6.2 2 8" />
    <path d="M20.6 3.5C21.6 4.8 22 6.2 22 8" />
  </Icon>
);

export const BookOpen = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 7C10 5 7 4 3 4v14c4 0 7 .8 9 2.8C14 18.8 17 18 21 18V4c-4 0-7 1-9 3Z" />
    <path d="M12 11v5.5" />
  </Icon>
);

export const Bot = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 8.5h12V16a4 4 0 0 1-4 4H4v-7.5a4 4 0 0 1 4-4Z" />
    <path d="M12 8.5V6" />
    <path d="M12 2.6l0.9 0.9-0.9 0.9-0.9-0.9Z" />
    <path d="M9 13.3v1.5" />
    <path d="M15 13.3v1.5" />
  </Icon>
);

export const Brain = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10.5 4.5C8.5 3 5.8 4.2 5.8 6.8C3.6 7.5 2.8 10 4 12C2.8 14.2 4 16.8 6.2 17.2C6.6 19.8 9 20.8 10.5 19.5Z" />
    <path d="M10.5 10C8.8 10 7.8 10.8 7.5 12.3" />
    <g transform="matrix(-1 0 0 1 24 0)">
      <path d="M10.5 4.5C8.5 3 5.8 4.2 5.8 6.8C3.6 7.5 2.8 10 4 12C2.8 14.2 4 16.8 6.2 17.2C6.6 19.8 9 20.8 10.5 19.5Z" />
      <path d="M10.5 10C8.8 10 7.8 10.8 7.5 12.3" />
    </g>
  </Icon>
);

export const Calculator = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 3h10v14a4 4 0 0 1-4 4H5V7a4 4 0 0 1 4-4Z" />
    <path d="M9 7.5h6" />
    <path d="M9 12h.01" />
    <path d="M15 12h.01" />
    <path d="M9 16.5h.01" />
    <path d="M15 16.5h.01" />
    <path d="M12 12h.01" />
    <path d="M12 16.5h.01" />
  </Icon>
);

export const CalendarCheck = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 5h11v11a5 5 0 0 1-5 5H4V10a5 5 0 0 1 5-5Z" />
    <path d="M9 2.5V5" />
    <path d="M15.5 2.5V5" />
    <path d="M4 10h16" />
    <path d="M8.5 15C9.9 15.5 10.7 16.3 11.3 17.6C12.3 15.3 13.7 13.9 15.7 12.9" />
  </Icon>
);

export const CalendarClock = (props: IconProps) => (
  <Icon {...props}>
    <path d="M20 9V5H9a5 5 0 0 0-5 5v11h5.5" />
    <path d="M9 2.5V5" />
    <path d="M15.5 2.5V5" />
    <path d="M4 10h7" />
    <circle cx="16.7" cy="16.7" r="4.8" />
    <path d="M16.7 14.5v2.4l1.5.9" />
  </Icon>
);

export const CalendarDays = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 5h11v11a5 5 0 0 1-5 5H4V10a5 5 0 0 1 5-5Z" />
    <path d="M9 2.5V5" />
    <path d="M15.5 2.5V5" />
    <path d="M4 10h16" />
    <path d="M8.5 15.5h.01" />
    <path d="M14.5 14.3l1.2 1.2-1.2 1.2-1.2-1.2Z" />
  </Icon>
);

export const CalendarPlus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 5h11v11a5 5 0 0 1-5 5H4V10a5 5 0 0 1 5-5Z" />
    <path d="M9 2.5V5" />
    <path d="M15.5 2.5V5" />
    <path d="M4 10h16" />
    <path d="M12 13v5" />
    <path d="M9.5 15.5h5" />
  </Icon>
);

export const CalendarSync = (props: IconProps) => (
  <Icon {...props}>
    <path d="M20 9V5H9a5 5 0 0 0-5 5v11h5.5" />
    <path d="M9 2.5V5" />
    <path d="M15.5 2.5V5" />
    <path d="M4 10h7" />
    <path d="M12.6 15.4A4.3 4.3 0 0 1 20.2 14.2" />
    <path d="M20.7 11.6v2.8h-2.8" />
    <g transform="rotate(180 16.5 16.7)">
      <path d="M12.6 15.4A4.3 4.3 0 0 1 20.2 14.2" />
      <path d="M20.7 11.6v2.8h-2.8" />
    </g>
  </Icon>
);

export const Camera = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 7.5l1.8-3h6.4l1.8 3h4V16a4 4 0 0 1-4 4H3v-8.5a4 4 0 0 1 4-4Z" />
    <circle cx="12" cy="13.3" r="3.2" />
  </Icon>
);

export const CameraOff = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 4.5h5.7l1.8 3h4V16" />
    <path d="M5.5 7.8A4 4 0 0 0 3 11.5V20h13.5" />
    <path d="M9.6 11.2a3.2 3.2 0 0 0 4.5 4.5" />
    <path d="M3.5 3.5l17 17" />
  </Icon>
);

export const Check = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.5 12.5C7 13.6 8.6 15.4 9.6 18C11.6 12.6 15 8.6 19.5 6" />
  </Icon>
);

export const CheckCircle = (props: IconProps) => (
  <Icon {...props}>
    <path d="M16.25 4.64A8.5 8.5 0 1 0 19.36 7.75" />
    <path d="M8 12.2C9.5 12.8 10.5 13.8 11.2 15.3C12.4 12.4 14.2 10.4 16.5 9" />
  </Icon>
);

export const CheckSquare = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.5 4.5h11v11a4 4 0 0 1-4 4h-11v-11a4 4 0 0 1 4-4Z" />
    <path d="M8 12.2C9.5 12.8 10.5 13.8 11.2 15.3C12.4 12.4 14.2 10.4 16.5 9" />
  </Icon>
);

export const ChevronDown = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(90 12 12)">
      <path d="M9 5.5C10.4 8.4 12.6 10.6 15.5 12C12.6 13.4 10.4 15.6 9 18.5" />
    </g>
  </Icon>
);

export const ChevronLeft = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(180 12 12)">
      <path d="M9 5.5C10.4 8.4 12.6 10.6 15.5 12C12.6 13.4 10.4 15.6 9 18.5" />
    </g>
  </Icon>
);

export const ChevronRight = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 5.5C10.4 8.4 12.6 10.6 15.5 12C12.6 13.4 10.4 15.6 9 18.5" />
  </Icon>
);

export const ChevronUp = (props: IconProps) => (
  <Icon {...props}>
    <g transform="rotate(-90 12 12)">
      <path d="M9 5.5C10.4 8.4 12.6 10.6 15.5 12C12.6 13.4 10.4 15.6 9 18.5" />
    </g>
  </Icon>
);

export const Circle = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
  </Icon>
);

export const CircleCheck = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8 12.2C9.5 12.8 10.5 13.8 11.2 15.3C12.4 12.4 14.2 10.4 16.5 9" />
  </Icon>
);

export const CircleHelp = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.3 9.2C9.5 7.6 10.6 6.8 12.1 6.8c1.6 0 2.7 1 2.7 2.4C14.8 11 12 11.3 12 13.6" />
    <path d="M12 16.8h.01" />
  </Icon>
);

export const CirclePlus = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 8.2v7.6" />
    <path d="M8.2 12.5C10.7 12.5 13.3 11.5 15.8 11.5" />
  </Icon>
);

export const CircleX = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9 9l6 6" />
    <path d="M15 9C12.6 10.4 10.4 12.6 9 15" />
  </Icon>
);

export const Clapperboard = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 13h16.5v4a4 4 0 0 1-4 4H4Z" />
    <path d="M3.4 7l15.4-4 .8 3.1-15.4 4Z" />
    <path d="M9 5.6l2 2.7" />
    <path d="M14 4.3l2 2.7" />
  </Icon>
);

export const ClipboardPaste = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4.5H5V17a4 4 0 0 0 4 4h10V4.5h-3" />
    <path d="M9.3 3h5.4v3.2H9.3Z" />
    <path d="M12 10v7" />
    <path d="M9.07 14.38C10.57 14.96 11.54 15.87 12 17.3C12.46 15.87 13.43 14.96 14.93 14.38" />
  </Icon>
);

export const ClipboardType = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4.5H5V17a4 4 0 0 0 4 4h10V4.5h-3" />
    <path d="M9.3 3h5.4v3.2H9.3Z" />
    <path d="M9.5 11h5" />
    <path d="M12 11v6" />
  </Icon>
);

export const Clock = (props: IconProps) => (
  <Icon {...props}>
    <path d="M16.25 4.64A8.5 8.5 0 1 0 19.36 7.75" />
    <path d="M12 7.5V12l3 2" />
  </Icon>
);

export const CloudOff = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 5.4a6.5 6.5 0 0 1 8.3 5.7A4 4 0 0 1 21 16" />
    <path d="M6 8.8A5.2 5.2 0 0 0 7 19h10" />
    <path d="M3.5 3.5l17 17" />
  </Icon>
);

export const Coffee = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9h13v5a6 6 0 0 1-6 6H8a4 4 0 0 1-4-4Z" />
    <path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17" />
    <path d="M8.5 2.5c-.9 1.2.9 2.2 0 3.5" />
    <path d="M12.5 2.5c-.9 1.2.9 2.2 0 3.5" />
  </Icon>
);

export const Coins = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="15.3" cy="15.3" r="5.7" />
    <path d="M13.6 6.3A5.7 5.7 0 1 0 6.3 13.6" />
    <path d="M15.3 14.1l1.2 1.2-1.2 1.2-1.2-1.2Z" />
  </Icon>
);

export const Compass = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M15.8 8.2l-2 5.6-5.6 2 2-5.6Z" />
  </Icon>
);

export const Copy = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 8.5h8.5v8a4 4 0 0 1-4 4h-8V12A3.5 3.5 0 0 1 12 8.5Z" />
    <path d="M5 15.5H3.5V7A3.5 3.5 0 0 1 7 3.5h8.5V5" />
  </Icon>
);

export const CopyPlus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 8.5h8.5v8a4 4 0 0 1-4 4h-8V12A3.5 3.5 0 0 1 12 8.5Z" />
    <path d="M5 15.5H3.5V7A3.5 3.5 0 0 1 7 3.5h8.5V5" />
    <path d="M14.5 12v5" />
    <path d="M12 14.5h5" />
  </Icon>
);

export const CornerUpLeft = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.5 9H15a5 5 0 0 1 5 5v5.5" />
    <path d="M8.5 4.5C7.7 6.7 6.3 8.2 4 9C6.3 9.8 7.7 11.3 8.5 13.5" />
  </Icon>
);

export const Delete = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.5 5.5H21v9a4 4 0 0 1-4 4H8.5l-6-6.5Z" />
    <path d="M11.5 9.7l4.6 4.6" />
    <path d="M16.1 9.7l-4.6 4.6" />
  </Icon>
);

export const Dices = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 9.5H14V17a3.5 3.5 0 0 1-3.5 3.5H3V13a3.5 3.5 0 0 1 3.5-3.5Z" />
    <path d="M6.5 13h.01" />
    <path d="M10.5 17h.01" />
    <path d="M11 6.2l3.5-3.5 6.8 6.8-3.8 3.8" />
    <path d="M15.7 8h.01" />
  </Icon>
);

export const DoorClosed = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 20.5v-14A3.5 3.5 0 0 1 9.5 3H18v17.5" />
    <path d="M3 20.5h18" />
    <path d="M14.3 12h.01" />
  </Icon>
);

export const Download = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5V15" />
    <path d="M7.05 10.55C9.58 11.54 11.23 13.08 12 15.5C12.77 13.08 14.42 11.54 16.95 10.55" />
    <path d="M4 17c.3 2.4 1.6 3.5 4 3.5h8c2.4 0 3.7-1.1 4-3.5" />
  </Icon>
);

export const Edit2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 20C4 15.5 5 13.5 7 11.5L14.5 4C17.5 4 20 6.5 20 9.5L12.5 17C10.5 19 8.5 20 4 20Z" />
    <path d="M4 20l6.5-6.5" />
  </Icon>
);

export const Eye = (props: IconProps) => (
  <Icon {...props}>
    <path d="M2.5 12C5.5 7.5 8.5 5.5 12 5.5S18.5 7.5 21.5 12C18.5 16.5 15.5 18.5 12 18.5S5.5 16.5 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </Icon>
);

export const EyeOff = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 9.5C5.5 13 8.5 14.5 12 14.5S18.5 13 21 9.5" />
    <path d="M12 14.5v4" />
    <path d="M6.4 13.2l-2 3" />
    <path d="M17.6 13.2l2 3" />
  </Icon>
);

export const FileText = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 3h7l5 5v9a4 4 0 0 1-4 4H4V7a4 4 0 0 1 4-4Z" />
    <path d="M8.5 12h7" />
    <path d="M8.5 16h4" />
  </Icon>
);

export const Film = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 4h14v12a4 4 0 0 1-4 4H3V8a4 4 0 0 1 4-4Z" />
    <path d="M8 4v16" />
    <path d="M16 4v16" />
    <path d="M3 12h5" />
    <path d="M16 12h5" />
  </Icon>
);

export const Flag = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 21V4.5C9 2.5 12 7 19 4.5C18 8 18 10.5 19 14C12 16.5 9 12 5 14" />
  </Icon>
);

export const Flame = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 2.5C13 6.5 18.5 9 18.5 14.5C18.5 18.3 15.7 21 12 21S5.5 18.3 5.5 14.5C5.5 12 6.8 10.2 8.2 8.8C8.5 10.5 9.2 11.5 10.2 12C10 8.5 10.5 5.2 12 2.5Z" />
  </Icon>
);

export const FlaskConical = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 3.5v6L4.8 18c-.9 1.5 0 3 1.7 3h11c1.7 0 2.6-1.5 1.7-3L14 9.5v-6" />
    <path d="M8.5 3.5h7" />
    <path d="M8 15.5C10.5 14 13.5 17 16 15.5" />
  </Icon>
);

export const Folder = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 19.5V7.5A3 3 0 0 1 6 4.5h3.5l2.5 3H21v8a4 4 0 0 1-4 4Z" />
  </Icon>
);

export const FolderInput = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 19.5V7.5A3 3 0 0 1 6 4.5h3.5l2.5 3H21v8a4 4 0 0 1-4 4Z" />
    <path d="M8 13.5h7" />
    <path d="M13.1 10.8C13.64 12.18 14.48 13.08 15.8 13.5C14.48 13.92 13.64 14.82 13.1 16.2" />
  </Icon>
);

export const FolderPlus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 19.5V7.5A3 3 0 0 1 6 4.5h3.5l2.5 3H21v8a4 4 0 0 1-4 4Z" />
    <path d="M12 11v5" />
    <path d="M9.5 13.5h5" />
  </Icon>
);

export const Gift = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 8h17v4h-17Z" />
    <path d="M5.5 15v2a4 4 0 0 0 4 4h9v-6" />
    <path d="M12 8v13" />
    <path d="M12 8C8 8 6.5 6.5 6.5 4.2C9.5 3.2 11.5 5 12 8C12.5 5 14.5 3.2 17.5 4.2C17.5 6.5 16 8 12 8" />
  </Icon>
);

export const Globe = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5C8 8.5 8 15.5 12 20.5C16 15.5 16 8.5 12 3.5Z" />
    <path d="M3.6 11C8.5 13.6 15.5 13.6 20.4 11" />
  </Icon>
);

export const GraduationCap = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 4L22 9l-10 5L2 9Z" />
    <path d="M6 14.5V17c0 1.8 2.6 3 6 3s6-1.2 6-3v-2.5" />
    <path d="M22 13v4" />
  </Icon>
);

export const HardDrive = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 13l3-8h11l3 8v3a4 4 0 0 1-4 4h-13Z" />
    <path d="M3.5 13h17" />
    <path d="M7.5 16.5h.01" />
    <path d="M11 16.5h.01" />
  </Icon>
);

export const Heart = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 20.5C6 16.5 3 13 3 9C3 6 5.2 4 7.6 4C9.6 4 11.2 5.2 12 7.2C12.8 5.2 14.4 4 16.4 4C18.8 4 21 6 21 9C21 13 18 16.5 12 20.5Z" />
  </Icon>
);

export const History = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.9 14.4A7.5 7.5 0 1 0 5.2 8.8" />
    <path d="M4.5 4C4.3 6 4.5 7.5 5.2 8.8C6.6 8.9 8 8.7 9.8 8" />
    <path d="M12 8v4.3l2.8 1.7" />
  </Icon>
);

export const Hourglass = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 3.5h12C18 8 15.5 10 12 12C8.5 10 6 8 6 3.5Z" />
    <path d="M6 20.5h12C18 16 15.5 14 12 12C8.5 14 6 16 6 20.5Z" />
  </Icon>
);

export const Image = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h13v12a4 4 0 0 1-4 4H3V9a5 5 0 0 1 5-5Z" />
    <path d="M3.5 17.5C6 14.5 7.5 13 9 12.5C11.5 14 14 17 16 20" />
    <path d="M15.7 7.6l1.2 1.2-1.2 1.2-1.2-1.2Z" />
  </Icon>
);

export const ImageDown = (props: IconProps) => (
  <Icon {...props}>
    <path d="M13 20H3V9a5 5 0 0 1 5-5h13v7.5" />
    <path d="M3.5 17C6 14 7.5 12.5 9 12.5C10.5 13.2 11.8 14.2 13 15.4" />
    <path d="M15.7 7.3l1.2 1.2-1.2 1.2-1.2-1.2Z" />
    <path d="M18.5 14.5V21" />
    <path d="M15.57 18.57C17.07 19.16 18.05 20.07 18.5 21.5C18.95 20.07 19.93 19.16 21.43 18.57" />
  </Icon>
);

export const ImageOff = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 4H21v11.5" />
    <path d="M5 5a5 5 0 0 0-2 4v11h14.5" />
    <path d="M3.5 17.5C6 14.5 7.5 13 9 12.5" />
    <path d="M3.5 3.5l17 17" />
  </Icon>
);

export const ImagePlus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M13 4H8a5 5 0 0 0-5 5v11h14a4 4 0 0 0 4-4v-4" />
    <path d="M3.5 17.5C6 14.5 7.5 13 9 12.5C11.5 14 14 17 16 20" />
    <path d="M19 2.5v6" />
    <path d="M16 5.5h6" />
  </Icon>
);

export const Images = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 3.5h11V13a4 4 0 0 1-4 4H6V7.5a4 4 0 0 1 4-4Z" />
    <path d="M2.8 8v12.5H16" />
    <path d="M6.5 14.5C8.5 12 10 11 11.5 11C13.5 12.5 14.8 14.5 16 17" />
    <path d="M16.7 6.5l1 1-1 1-1-1Z" />
  </Icon>
);

export const Inbox = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 13.5L6.5 5h11l3 8.5V16a4 4 0 0 1-4 4h-13Z" />
    <path d="M3.5 13.5H8c.5 2 2 3 4 3s3.5-1 4-3h4.5" />
  </Icon>
);

export const Info = (props: IconProps) => (
  <Icon {...props}>
    <path d="M16.25 4.64A8.5 8.5 0 1 0 19.36 7.75" />
    <path d="M12 11.5v5" />
    <path d="M12 7.8h.01" />
  </Icon>
);

export const Layers = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3l9 4.5-9 4.5L3 7.5Z" />
    <path d="M4 12.3c2.5 1.6 5 2.9 8 4 3-1.1 5.5-2.4 8-4" />
    <path d="M4 16.8c2.5 1.6 5 2.9 8 4 3-1.1 5.5-2.4 8-4" />
  </Icon>
);

export const LayoutDashboard = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 3.5H10V12H3.5V6.5a3 3 0 0 1 3-3Z" />
    <path d="M14 3.5h6.5V8H14Z" />
    <path d="M14 12h6.5v5.5a3 3 0 0 1-3 3H14Z" />
    <path d="M3.5 16H10v4.5H3.5Z" />
  </Icon>
);

export const LayoutGrid = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 3.5H10V10H3.5V6.5a3 3 0 0 1 3-3Z" />
    <path d="M14 3.5h6.5V10H14Z" />
    <path d="M14 14h6.5v3.5a3 3 0 0 1-3 3H14Z" />
    <path d="M3.5 14H10v6.5H3.5Z" />
  </Icon>
);

export const Lightbulb = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 17C9 14.5 6 13 6 9a6 6 0 0 1 12 0C18 13 15 14.5 15 17Z" />
    <path d="M10 20.8h4" />
  </Icon>
);

export const LineChart = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 4v12a4 4 0 0 0 4 4h12.5" />
    <path d="M8.5 14.5C10 11 11.5 10 13 11.5C15 13.5 17.5 10 19.5 6" />
  </Icon>
);

export const Link2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 7h-3a4 4 0 0 0-4 4v6h7" />
    <path d="M14.5 17h3a4 4 0 0 0 4-4V7h-7" />
    <path d="M8.5 12h7" />
  </Icon>
);

export const Link2Off = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 7h-3a4 4 0 0 0-4 4v6h7" />
    <path d="M14.5 17h3a4 4 0 0 0 4-4V7h-7" />
    <path d="M13.6 3.5l-3.2 17" />
  </Icon>
);

export const ListChecks = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 6.8C4.2 7.2 5 7.9 5.5 9C6.3 7 7.4 5.7 9 4.6" />
    <path d="M3 16.3C4.2 16.7 5 17.4 5.5 18.5C6.3 16.5 7.4 15.2 9 14.1" />
    <path d="M13 7h7.5" />
    <path d="M13 16.5h7.5" />
  </Icon>
);

export const Loader2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" />
    <path d="M12 20.5A8.5 8.5 0 0 1 3.5 12" />
  </Icon>
);

export const Lock = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.5 11H19v6a4 4 0 0 1-4 4H5v-6.5A3.5 3.5 0 0 1 8.5 11Z" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    <path d="M12 15v2" />
  </Icon>
);

export const LogIn = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5h8v13a4 4 0 0 1-4 4h-4" />
    <path d="M3.5 12H14" />
    <path d="M10.23 7.73C11.08 9.91 12.41 11.34 14.5 12C12.41 12.66 11.08 14.09 10.23 16.27" />
  </Icon>
);

export const LogOut = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5H8a4 4 0 0 0-4 4v13h8" />
    <path d="M9.5 12H20" />
    <path d="M16.23 7.73C17.08 9.91 18.41 11.34 20.5 12C18.41 12.66 17.08 14.09 16.23 16.27" />
  </Icon>
);

export const MailWarning = (props: IconProps) => (
  <Icon {...props}>
    <path d="M21 11V5H7a4 4 0 0 0-4 4v10h11.5" />
    <path d="M4 6.8L12 12.5l8.5-6.5" />
    <path d="M18.7 14.5V18" />
    <path d="M18.7 21h.01" />
  </Icon>
);

export const Maximize2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M14.5 3.8C16.8 4.3 18.6 4.2 20.2 3.8C19.8 5.4 19.7 7.2 20.2 9.5" />
    <path d="M20 4l-6 6" />
    <g transform="rotate(180 12 12)">
      <path d="M14.5 3.8C16.8 4.3 18.6 4.2 20.2 3.8C19.8 5.4 19.7 7.2 20.2 9.5" />
      <path d="M20 4l-6 6" />
    </g>
  </Icon>
);

export const Megaphone = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9h4.5C12.5 9 16 7 19.5 4v13.5C16 14.5 12.5 13.5 8.5 13.5H4Z" />
    <path d="M7 17l1.2 4h3l-1-3.7" />
  </Icon>
);

export const Menu = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 6.5h16" />
    <path d="M4 12h10" />
    <path d="M4 17.5h16" />
  </Icon>
);

export const MessageCircle = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5a8.5 8.5 0 1 1-4 16l-4.5 1 1-4.5A8.5 8.5 0 0 1 12 3.5Z" />
  </Icon>
);

export const MessageSquare = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h12.5v9a5 5 0 0 1-5 5H9l-5.5 3V8.5A4.5 4.5 0 0 1 8 4Z" />
  </Icon>
);

export const MessagesSquare = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 3.5H15V9a3.5 3.5 0 0 1-3.5 3.5H7L3 15V7a3.5 3.5 0 0 1 3.5-3.5Z" />
    <path d="M18.5 9H21v12l-3.5-2.5H12A3 3 0 0 1 9 16" />
  </Icon>
);

export const Minimize2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M13.8 4.5C14.3 6.8 14.2 8.6 13.8 10.2C15.4 9.8 17.2 9.7 19.5 10.2" />
    <path d="M14 10l6.5-6.5" />
    <g transform="rotate(180 12 12)">
      <path d="M13.8 4.5C14.3 6.8 14.2 8.6 13.8 10.2C15.4 9.8 17.2 9.7 19.5 10.2" />
      <path d="M14 10l6.5-6.5" />
    </g>
  </Icon>
);

export const Minus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12.5C9.5 12.5 14.5 11.5 19 11.5" />
  </Icon>
);

export const MonitorDown = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 3.5h14v9a4 4 0 0 1-4 4H3v-9a4 4 0 0 1 4-4Z" />
    <path d="M8.5 20.5h7" />
    <path d="M12 6.7V13" />
    <path d="M9.21 10.61C10.64 11.17 11.57 12.04 12 13.4C12.43 12.04 13.36 11.17 14.79 10.61" />
  </Icon>
);

export const Moon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M19.5 15A8.5 8.5 0 1 1 10 3.8C8.5 9.5 12.5 15.2 19.5 15Z" />
  </Icon>
);

export const MoreHorizontal = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="5" cy="12" r="0.8" />
    <path d="M12 10.7l1.3 1.3-1.3 1.3-1.3-1.3Z" />
    <circle cx="19" cy="12" r="0.8" />
  </Icon>
);

export const MoreVertical = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="5" r="0.8" />
    <path d="M12 10.7l1.3 1.3-1.3 1.3-1.3-1.3Z" />
    <circle cx="12" cy="19" r="0.8" />
  </Icon>
);

export const PanelLeftClose = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h13v12a4 4 0 0 1-4 4H3V9a5 5 0 0 1 5-5Z" />
    <path d="M9 4v16" />
    <path d="M16.8 9C16.2 10.5 15.2 11.4 13.6 12C15.2 12.6 16.2 13.5 16.8 15" />
  </Icon>
);

export const PanelLeftOpen = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h13v12a4 4 0 0 1-4 4H3V9a5 5 0 0 1 5-5Z" />
    <path d="M9 4v16" />
    <path d="M13.6 9C14.2 10.5 15.2 11.4 16.8 12C15.2 12.6 14.2 13.5 13.6 15" />
  </Icon>
);

export const PanelRightClose = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h13v12a4 4 0 0 1-4 4H3V9a5 5 0 0 1 5-5Z" />
    <path d="M15 4v16" />
    <path d="M7.4 9C8 10.5 9 11.4 10.6 12C9 12.6 8 13.5 7.4 15" />
  </Icon>
);

export const Paperclip = (props: IconProps) => (
  <Icon {...props}>
    <path d="M19.5 11l-7.8 7.8a4.6 4.6 0 0 1-6.5-6.5L13 4.5a3.1 3.1 0 0 1 4.4 4.4L9.8 16.5a1.5 1.5 0 0 1-2.2-2.2L14 7.9" />
  </Icon>
);

export const PartyPopper = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 9L3.5 20.5L15 16C13.5 12.5 11 10 8 9Z" />
    <path d="M12.5 7C12.5 5 13.3 3.8 15 3" />
    <path d="M17 11.5C18.5 10.6 20 10.6 21 11.5" />
    <path d="M18.7 5.0l1.2 1.2-1.2 1.2-1.2-1.2Z" />
  </Icon>
);

export const Pause = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4.5h2v13a2 2 0 0 1-2 2H6v-13a2 2 0 0 1 2-2Z" />
    <path d="M16 4.5h2v13a2 2 0 0 1-2 2h-2v-13a2 2 0 0 1 2-2Z" />
  </Icon>
);

export const Pencil = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.8 20.2C3.6 16.7 4.6 14.7 6.3 13L15.5 3.8C18.4 4 20 5.6 20.2 8.5L11 17.7C9.3 19.4 7.3 20.4 3.8 20.2Z" />
    <path d="M12.6 9.2l2.2 2.2" />
  </Icon>
);

export const PencilLine = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.8 20.2C3.6 16.7 4.6 14.7 6.3 13L15.5 3.8C18.4 4 20 5.6 20.2 8.5L11 17.7C9.3 19.4 7.3 20.4 3.8 20.2Z" />
    <path d="M12.6 9.2l2.2 2.2" />
    <path d="M15 20.5h6" />
  </Icon>
);

export const Percent = (props: IconProps) => (
  <Icon {...props}>
    <path d="M18.5 5C13.5 8.5 8.5 13.5 5.5 19" />
    <circle cx="7" cy="7" r="2.3" />
    <circle cx="17" cy="17" r="2.3" />
  </Icon>
);

export const Pin = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 3.5h8L15 10c2 1 3 2.5 3 4.5H6C6 12.5 7 11 9 10Z" />
    <path d="M12 18v3.5" />
  </Icon>
);

export const Play = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 5.6C6.5 4 8 3.2 9.3 3.9C13.5 6.2 17 8.8 20 12C17 15.2 13.5 17.8 9.3 20.1C8 20.8 6.5 20 6.5 18.4Z" />
  </Icon>
);

export const Plus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 5v14" />
    <path d="M5 12.9C9.5 12.9 14.5 11.1 19 11.1" />
  </Icon>
);

export const RefreshCw = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 9.6A7.4 7.4 0 0 1 18.8 9" />
    <path d="M19.4 4C19.7 6 19.5 7.6 18.8 9C17.3 9.2 15.8 9 14 8.4" />
    <g transform="rotate(180 12 12)">
      <path d="M5 9.6A7.4 7.4 0 0 1 18.8 9" />
      <path d="M19.4 4C19.7 6 19.5 7.6 18.8 9C17.3 9.2 15.8 9 14 8.4" />
    </g>
  </Icon>
);

export const Repeat = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 11v-1a3.5 3.5 0 0 1 3.5-3.5H19" />
    <path d="M16.2 2.9C16.92 4.74 18.04 5.94 19.8 6.5C18.04 7.06 16.92 8.26 16.2 10.1" />
    <g transform="rotate(180 12 12)">
      <path d="M5 11v-1a3.5 3.5 0 0 1 3.5-3.5H19" />
      <path d="M16.2 2.9C16.92 4.74 18.04 5.94 19.8 6.5C18.04 7.06 16.92 8.26 16.2 10.1" />
    </g>
  </Icon>
);

export const Reply = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 5l-6.5 6.5L10 18v-4C14.5 14 18 15.5 20.5 19C20.5 13 16.5 9.3 10 9Z" />
  </Icon>
);

export const Rocket = (props: IconProps) => (
  <Icon {...props}>
    <path d="M20.5 3.5C15 3.5 10.5 6 7.5 11.5L12.5 16.5C18 13.5 20.5 9 20.5 3.5Z" />
    <circle cx="14.7" cy="9.3" r="1.4" />
    <path d="M9 9.3C6.2 8.8 4.3 10 3 12.5L7.5 11.5" />
    <path d="M14.7 15C15.2 17.8 14 19.7 11.5 21L12.5 16.5" />
    <path d="M7.2 16.8C5 16.8 4 18.3 3.5 20.5C5.7 20 7.2 19 7.2 16.8Z" />
  </Icon>
);

export const RotateCcw = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.9 14.4A7.5 7.5 0 1 0 5.2 8.8" />
    <path d="M4.5 4C4.3 6 4.5 7.5 5.2 8.8C6.6 8.9 8 8.7 9.8 8" />
  </Icon>
);

export const RotateCw = (props: IconProps) => (
  <Icon {...props}>
    <g transform="matrix(-1 0 0 1 24 0)">
      <path d="M4.9 14.4A7.5 7.5 0 1 0 5.2 8.8" />
      <path d="M4.5 4C4.3 6 4.5 7.5 5.2 8.8C6.6 8.9 8 8.7 9.8 8" />
    </g>
  </Icon>
);

export const Save = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 4h11.5L20 8.5V16a4 4 0 0 1-4 4H4Z" />
    <path d="M8.5 4v4H14" />
    <path d="M8 20v-6h8v6" />
  </Icon>
);

export const School = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 20.5V10.5L12 5.5l8 5v10Z" />
    <path d="M10 20.5V18a2 2 0 0 1 4 0v2.5" />
    <path d="M12 10.7l1.1 1.1-1.1 1.1-1.1-1.1Z" />
    <path d="M12 5.5v-3h3" />
  </Icon>
);

export const Search = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M17.4 17.4L20.5 20.5" />
  </Icon>
);

export const Send = (props: IconProps) => (
  <Icon {...props}>
    <path d="M21 3L3 10.5C6 11.3 8.5 12.3 10.5 13.5C11.7 15.5 12.7 18 13.5 21Z" />
    <path d="M14.5 9.5l-4 4" />
  </Icon>
);

export const Settings = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10.52 5.57L10.71 2.79L13.29 2.79L13.48 5.57L15.50 6.40L17.60 4.57L19.43 6.40L17.60 8.50L18.43 10.52L21.21 10.71L21.21 13.29L18.43 13.48L17.60 15.50L19.43 17.60L17.60 19.43L15.50 17.60L13.48 18.43L13.29 21.21L10.71 21.21L10.52 18.43L8.50 17.60L6.40 19.43L4.57 17.60L6.40 15.50L5.57 13.48L2.79 13.29L2.79 10.71L5.57 10.52L6.40 8.50L4.57 6.40L6.40 4.57L8.50 6.40Z" />
    <circle cx="12" cy="12" r="2.6" />
  </Icon>
);

export const Share = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 10.5H5V17a4 4 0 0 0 4 4h10V10.5h-3" />
    <path d="M12 15V3.5" />
    <path d="M8.18 6.82C10.13 6.06 11.4 4.87 12 3C12.6 4.87 13.87 6.06 15.82 6.82" />
  </Icon>
);

export const Share2 = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="6" cy="12" r="2.6" />
    <circle cx="18" cy="5.5" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="M8.6 11C11 9.9 13.4 8.4 15.7 6.6" />
    <path d="M8.6 13C11 14.1 13.4 15.6 15.7 17.4" />
  </Icon>
);

export const ShieldCheck = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3C9.5 5 7 6 4 6.2V11.5C4 16 7 19 12 21C17 19 20 16 20 11.5V6.2C17 6 14.5 5 12 3Z" />
    <path d="M8.5 12C9.9 12.5 10.7 13.3 11.3 14.6C12.3 12.3 13.7 10.9 15.7 9.7" />
  </Icon>
);

export const ShieldPlus = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3C9.5 5 7 6 4 6.2V11.5C4 16 7 19 12 21C17 19 20 16 20 11.5V6.2C17 6 14.5 5 12 3Z" />
    <path d="M12 9v6" />
    <path d="M9 12h6" />
  </Icon>
);

export const ShoppingBag = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 8h14l1 9a4 4 0 0 1-4 4H4Z" />
    <path d="M8.5 11.5V7a3.5 3.5 0 0 1 7 0v4.5" />
  </Icon>
);

export const Shuffle = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 7H6c4.5 0 6.5 10 11 10h3" />
    <path d="M3.5 17H6c1.6 0 2.9-1.2 4-2.9" />
    <path d="M13 9.9C14.1 8.2 15.4 7 17 7h3" />
    <path d="M17.74 3.94C18.35 5.5 19.3 6.52 20.8 7C19.3 7.48 18.35 8.5 17.74 10.06" />
    <path d="M17.74 13.94C18.35 15.5 19.3 16.52 20.8 17C19.3 17.48 18.35 18.5 17.74 20.06" />
  </Icon>
);

export const Sigma = (props: IconProps) => (
  <Icon {...props}>
    <path d="M17.5 7V4.5h-11C9 7.5 11 9.7 12.5 12C11 14.3 9 16.5 6.5 19.5h11V17" />
  </Icon>
);

export const SkipForward = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5.5 6C5.5 4.6 6.8 4 8 4.7C11 6.6 13.5 9 15.5 12C13.5 15 11 17.4 8 19.3C6.8 20 5.5 19.4 5.5 18Z" />
    <path d="M19.5 5v14" />
  </Icon>
);

export const SlidersHorizontal = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 7.5h7" />
    <path d="M16 7.5h4.5" />
    <circle cx="13.3" cy="7.5" r="2.5" />
    <path d="M3.5 16.5H7" />
    <path d="M12.5 16.5h8" />
    <circle cx="9.7" cy="16.5" r="2.5" />
  </Icon>
);

export const Smartphone = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 2.5h8V18a3.5 3.5 0 0 1-3.5 3.5H6v-15a4 4 0 0 1 4-4Z" />
    <path d="M11 17.8h2" />
  </Icon>
);

export const Sparkles = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 5C10.7 10.5 12.5 12.3 18 13C12.5 13.7 10.7 15.5 10 21C9.3 15.5 7.5 13.7 2 13C7.5 12.3 9.3 10.5 10 5Z" />
    <path d="M19 3l1.8 2.3L19 7.6l-1.8-2.3Z" />
  </Icon>
);

export const Square = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.5 4.5h11v11a4 4 0 0 1-4 4h-11v-11a4 4 0 0 1 4-4Z" />
  </Icon>
);

export const Sun = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2" />
    <path d="M12 19.5v2" />
    <path d="M2.5 12h2" />
    <path d="M19.5 12h2" />
    <path d="M18.2 5.8h.01" />
    <path d="M5.8 5.8h.01" />
    <path d="M18.2 18.2h.01" />
    <path d="M5.8 18.2h.01" />
  </Icon>
);

export const Table2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 4h13v12a4 4 0 0 1-4 4H3V9a5 5 0 0 1 5-5Z" />
    <path d="M3 9.5h18" />
    <path d="M3 14.7h18" />
    <path d="M11 9.5V20" />
  </Icon>
);

export const Target = (props: IconProps) => (
  <Icon {...props}>
    <path d="M16.25 4.64A8.5 8.5 0 1 0 19.36 7.75" />
    <circle cx="12" cy="12" r="4.6" />
    <path d="M12 11.4l0.6 0.6-0.6 0.6-0.6-0.6Z" />
  </Icon>
);

export const Timer = (props: IconProps) => (
  <Icon {...props}>
    <path d="M15.75 7A7.5 7.5 0 1 0 18.5 9.75" />
    <path d="M10 2.5h4" />
    <path d="M12 13.5V9.8" />
  </Icon>
);

export const Trash2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 7h16" />
    <path d="M9 3.2h6" />
    <path d="M6 11l.7 6.8A3.5 3.5 0 0 0 10.2 21H17l1-10" />
    <path d="M12 12v4.5" />
  </Icon>
);

export const Trophy = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 4h10v5.5C17 13 15 15 12 15S7 13 7 9.5Z" />
    <path d="M7 6H3.5C3.5 9 4.8 11 7.2 11.5" />
    <path d="M17 6h3.5c0 3-1.3 5-3.7 5.5" />
    <path d="M12 15v2.5" />
    <path d="M8 20.5h8" />
  </Icon>
);

export const Undo2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" />
    <path d="M8.5 4.5C7.7 6.7 6.3 8.2 4 9C6.3 9.8 7.7 11.3 8.5 13.5" />
  </Icon>
);

export const Upload = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 15V4" />
    <path d="M7.05 8.45C9.58 7.46 11.23 5.92 12 3.5C12.77 5.92 14.42 7.46 16.95 8.45" />
    <path d="M4 17c.3 2.4 1.6 3.5 4 3.5h8c2.4 0 3.7-1.1 4-3.5" />
  </Icon>
);

export const User = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="7.5" r="4" />
    <path d="M4.5 20.5c0-4.2 2.8-6.3 7.5-6.3s7.5 2.1 7.5 6.3Z" />
  </Icon>
);

export const UserMinus = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="9" cy="7.5" r="3.5" />
    <path d="M3 20c0-3.8 2.3-5.8 6-5.8s6 2 6 5.8Z" />
    <path d="M16 11h6" />
  </Icon>
);

export const UserPlus = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="9" cy="7.5" r="3.5" />
    <path d="M3 20c0-3.8 2.3-5.8 6-5.8s6 2 6 5.8Z" />
    <path d="M19 8v6" />
    <path d="M16 11h6" />
  </Icon>
);

export const UserRound = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="8" r="4.3" />
    <path d="M4 20.5C4.8 17 7.8 15.2 12 15.2S19.2 17 20 20.5" />
  </Icon>
);

export const Users = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="8.5" cy="7.5" r="3.5" />
    <circle cx="17.8" cy="9.2" r="2.2" />
    <path d="M2 20c0-3.8 2.5-5.8 6.5-5.8s6.5 2 6.5 5.8Z" />
    <path d="M18.4 15c2.2.4 3.6 2.2 3.6 5" />
  </Icon>
);

export const Users2 = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="7.5" r="3.3" />
    <path d="M6.5 20c0-3.7 2-5.6 5.5-5.6s5.5 1.9 5.5 5.6Z" />
    <circle cx="4.6" cy="10.3" r="1.6" />
    <circle cx="19.4" cy="10.3" r="1.6" />
    <path d="M2 18c.1-1.3.6-2.2 1.5-2.8" />
    <path d="M22 18c-.1-1.3-.6-2.2-1.5-2.8" />
  </Icon>
);

export const Video = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 6H15v8.5a3.5 3.5 0 0 1-3.5 3.5H3V9.5A3.5 3.5 0 0 1 6.5 6Z" />
    <path d="M18.2 10.2L21.5 8v8l-3.3-2.2Z" />
  </Icon>
);

export const Volume1 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9.5h3C9.2 9 11 7.3 12.5 4.5v15C11 16.7 9.2 15 7 14.5H4Z" />
    <path d="M16 9c1.3 1.8 1.3 4.2 0 6" />
  </Icon>
);

export const Volume2 = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9.5h3C9.2 9 11 7.3 12.5 4.5v15C11 16.7 9.2 15 7 14.5H4Z" />
    <path d="M16 9c1.3 1.8 1.3 4.2 0 6" />
    <path d="M19 6c2.7 3.6 2.7 8.4 0 12" />
  </Icon>
);

export const VolumeX = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9.5h3C9.2 9 11 7.3 12.5 4.5v15C11 16.7 9.2 15 7 14.5H4Z" />
    <path d="M16.5 9.5l5 5" />
    <path d="M21.5 9.5l-5 5" />
  </Icon>
);

export const X = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 6l12 12" />
    <path d="M18 6C13.2 8.8 8.8 13.2 6 18" />
  </Icon>
);

export const Zap = (props: IconProps) => (
  <Icon {...props}>
    <path d="M13.5 2.5C10.5 6 7.5 9.8 5 14h6.2L10 21.5C13.3 18 16.5 14 19 10h-6.4Z" />
  </Icon>
);

export const CheckCircle2 = CircleCheck;

export const XCircle = CircleX;
