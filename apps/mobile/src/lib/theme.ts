// Visual tokens per the native design doc §5 (carry-over from
// apps/web/app/globals.css): neutral canvas, emerald brand, 10pt radius,
// light + dark from day one. Pure by the repo convention — the useTheme hook
// (which needs react-native's useColorScheme) lives in theme-io.ts.

export interface Tokens {
  canvas: string;
  card: string;
  border: string;
  text: string;
  sub: string;
  green: string;
  onGreen: string;
  tint: string;
  danger: string;
}

export const themes: Record<"light" | "dark", Tokens> = {
  light: {
    canvas: "#f4f7f5",
    card: "#ffffff",
    border: "#dbe5df",
    text: "#142820",
    sub: "#53655e",
    green: "#007554",
    onGreen: "#ffffff",
    tint: "#e1f4eb",
    danger: "#dc2626",
  },
  dark: {
    canvas: "#0d0f0d",
    card: "#161a16",
    border: "#262b26",
    text: "#f1f3f0",
    sub: "#a7ada5",
    green: "#34d399",
    onGreen: "#06281b",
    tint: "#16382c",
    danger: "#f87171",
  },
};

export const RADIUS = 10;
