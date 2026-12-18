import { AppRoot } from "@/components/app-root";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppRoot>{children}</AppRoot>;
}
