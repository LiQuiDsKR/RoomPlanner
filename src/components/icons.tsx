import type { ReactNode } from 'react'

function Icon({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const SelectIcon = () => (
  <Icon>
    <path d="M5 3.5l13 7.2-6 1.6-2.6 5.9z" />
  </Icon>
)

export const WallIcon = () => (
  <Icon>
    <path d="M4 19V8h9v-4h7" strokeWidth={3.2} strokeLinecap="square" strokeLinejoin="miter" />
  </Icon>
)

export const RoomIcon = () => (
  <Icon>
    <rect x="4" y="5" width="16" height="14" strokeWidth={2.6} />
    <path d="M9 12h6" strokeWidth={1.2} />
  </Icon>
)

export const DoorIcon = () => (
  <Icon>
    <path d="M3 20h5M16 20h5" strokeWidth={3} strokeLinecap="square" />
    <path d="M8 20V8" />
    <path d="M8 8a12 12 0 0 1 8 12" strokeDasharray="2 2.4" />
  </Icon>
)

export const WindowIcon = () => (
  <Icon>
    <path d="M2 12h3M19 12h3" strokeWidth={3} strokeLinecap="square" />
    <rect x="5" y="9.5" width="14" height="5" />
    <path d="M5 12h14" />
  </Icon>
)

export const MeasureIcon = () => (
  <Icon>
    <path d="M3.5 15.5l12-12 5 5-12 12z" />
    <path d="M7 12l2 2M10 9l2 2M13 6l2 2" />
  </Icon>
)

export const UndoIcon = () => (
  <Icon>
    <path d="M9 7L4.5 11.5 9 16" />
    <path d="M5 11.5h9a5 5 0 0 1 0 10h-2" />
  </Icon>
)

export const RedoIcon = () => (
  <Icon>
    <path d="M15 7l4.5 4.5L15 16" />
    <path d="M19 11.5h-9a5 5 0 0 0 0 10h2" />
  </Icon>
)

export const FitIcon = () => (
  <Icon>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Icon>
)

export const MagnetIcon = () => (
  <Icon>
    <path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z" />
    <path d="M6 8h4M14 8h4" />
  </Icon>
)

export const DimensionIcon = () => (
  <Icon>
    <path d="M4 8v8M20 8v8M4 12h16" />
    <path d="M7 9.5L4 12l3 2.5M17 9.5l3 2.5-3 2.5" />
  </Icon>
)

export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)

export const MinusIcon = () => (
  <Icon>
    <path d="M5 12h14" />
  </Icon>
)

export const FileIcon = () => (
  <Icon>
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4M9 13h6M9 17h6" />
  </Icon>
)

export const TrashIcon = () => (
  <Icon size={18}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icon>
)

export const CopyIcon = () => (
  <Icon size={18}>
    <rect x="8" y="8" width="12" height="12" rx="1.5" />
    <path d="M16 8V4H4v12h4" />
  </Icon>
)

export const RotateLeftIcon = () => (
  <Icon size={18}>
    <path d="M4 4v6h6" />
    <path d="M4.5 10A8 8 0 1 1 6 16.5" />
  </Icon>
)

export const RotateRightIcon = () => (
  <Icon size={18}>
    <path d="M20 4v6h-6" />
    <path d="M19.5 10A8 8 0 1 0 18 16.5" />
  </Icon>
)

export const CheckIcon = () => (
  <Icon size={18}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)

export const ChevronIcon = ({ up }: { up?: boolean }) => (
  <Icon size={18}>
    <path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
  </Icon>
)

export function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="3" y="3" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3.4" />
      <rect x="3" y="15" width="3.4" height="10" fill="var(--chrome)" />
      <path d="M14.7 25 A10 10 0 0 0 4.7 15" fill="none" stroke="var(--cobalt)" strokeWidth="1.6" />
      <path d="M4.7 25 H14.7" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

export const EditIcon = () => (
  <Icon size={18}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Icon>
)

export const FlipIcon = ({ horizontal }: { horizontal?: boolean }) => (
  <Icon size={18}>
    {horizontal ? (
      <path d="M4 8h16l-4-4M20 16H4l4 4" />
    ) : (
      <path d="M8 4v16l-4-4M16 20V4l4 4" />
    )}
  </Icon>
)

export const InstallIcon = () => (
  <Icon>
    <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
    <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" />
  </Icon>
)
