import { SvgIcon, type IconProps } from '@/components/Icons/IconBase';

export function DashboardIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="3" y="3" width="6" height="6" rx="1.2" />
      <rect x="11" y="3" width="6" height="4" rx="1.2" />
      <rect x="11" y="9" width="6" height="8" rx="1.2" />
      <rect x="3" y="11" width="6" height="6" rx="1.2" />
    </SvgIcon>
  );
}

export function MarketIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3 14.5L7.5 10L10.5 12.5L16.5 6" />
      <path d="M12.5 6H16.5V10" />
      <path d="M3 17H17" />
    </SvgIcon>
  );
}

export function ListingsIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4 5.5H16" />
      <path d="M4 10H16" />
      <path d="M4 14.5H11.5" />
    </SvgIcon>
  );
}

export function RentalsIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="3.5" y="4.5" width="13" height="12" rx="1.5" />
      <path d="M3.5 8.5H16.5" />
      <path d="M7 2.5V5.5" />
      <path d="M13 2.5V5.5" />
    </SvgIcon>
  );
}

export function WalletIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.8" />
      <path d="M13 10H17.5" />
      <circle cx="13.5" cy="10" r="0.75" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 3V4.6M10 15.4V17M3 10H4.6M15.4 10H17M5.05 5.05L6.2 6.2M13.8 13.8L14.95 14.95M14.95 5.05L13.8 6.2M6.2 13.8L5.05 14.95" />
    </SvgIcon>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4 10H16" />
      <path d="M11.5 5.5L16 10L11.5 14.5" />
    </SvgIcon>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M5.5 14.5L14.5 5.5" />
      <path d="M8 5.5H14.5V12" />
    </SvgIcon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="7" y="7" width="9.5" height="9.5" rx="1.4" />
      <path d="M13 7V4.9C13 4.13 12.37 3.5 11.6 3.5H4.9C4.13 3.5 3.5 4.13 3.5 4.9V11.6C3.5 12.37 4.13 13 4.9 13H7" />
    </SvgIcon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4.5 10.5L8.2 14.2L15.5 6" />
    </SvgIcon>
  );
}

export function XIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M5 5L15 15M15 5L5 15" />
    </SvgIcon>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 9.2V13.5" />
      <circle cx="10" cy="6.6" r="0.7" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M5.5 7.75L10 12.25L14.5 7.75" />
    </SvgIcon>
  );
}
