import { SvgIcon, type IconProps } from '@/components/Icons/IconBase';

export function FilterIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3.5 5.5H16.5" />
      <path d="M6 10H14" />
      <path d="M8.5 14.5H11.5" />
    </SvgIcon>
  );
}

export function SortIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M6.5 4.5V15.5M6.5 4.5L4 7M6.5 4.5L9 7" />
      <path d="M13.5 15.5V4.5M13.5 15.5L11 13M13.5 15.5L16 13" />
    </SvgIcon>
  );
}

export function WindIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3 7.5H12.5C13.88 7.5 15 6.38 15 5C15 3.62 13.88 2.5 12.5 2.5" />
      <path d="M3 11H15C16.38 11 17.5 12.12 17.5 13.5C17.5 14.88 16.38 16 15 16" />
      <path d="M3 14.5H9.5" />
    </SvgIcon>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" />
    </SvgIcon>
  );
}

export function WaterDropIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M10 3C10 3 5 8.6 5 12.2C5 14.96 7.24 17.2 10 17.2C12.76 17.2 15 14.96 15 12.2C15 8.6 10 3 10 3Z" />
      <path d="M8.2 12.8C8.4 13.9 9.2 14.6 10.3 14.7" />
    </SvgIcon>
  );
}

export function BatteryIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="2.5" y="6" width="13.5" height="8" rx="1.4" />
      <path d="M17.5 8.5V11.5" />
      <path d="M6 9V11M9.5 9V11" />
    </SvgIcon>
  );
}

export function BoltIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M11 2.8L5.2 10.8H10L9 17.2L14.8 9.2H10L11 2.8Z" />
    </SvgIcon>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6V10L12.8 11.6" />
    </SvgIcon>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M11 4H16V9" />
      <path d="M16 4L9.5 10.5" />
      <path d="M14 11.5V15C14 15.83 13.33 16.5 12.5 16.5H5C4.17 16.5 3.5 15.83 3.5 15V7.5C3.5 6.67 4.17 6 5 6H8.5" />
    </SvgIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M10 4.5V15.5M4.5 10H15.5" />
    </SvgIcon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4.5 10H15.5" />
    </SvgIcon>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M10 3L16 5.5V9.8C16 13.4 13.45 16.35 10 17.3C6.55 16.35 4 13.4 4 9.8V5.5L10 3Z" />
      <path d="M7.6 10.2L9.4 12L12.8 8.4" />
    </SvgIcon>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M10 2.5L11.7 8.3L17.5 10L11.7 11.7L10 17.5L8.3 11.7L2.5 10L8.3 8.3L10 2.5Z" />
    </SvgIcon>
  );
}
