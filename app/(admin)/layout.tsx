import { Providers } from "./providers";
import { Sidebar } from "./Sidebar";
import { getMeta } from "@/app/lib/get-meta";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const meta = await getMeta();
  return (
    <Providers>
      {/* The page scrolls inside <main>, so the users split view can fill the height below the mobile nav. */}
      <div className="h-dvh flex flex-col md:flex-row">
        <Sidebar meta={meta} />
        <main className="relative flex-1 min-w-0 min-h-0 overflow-y-auto isolate">
          {/* Ambient glow and grid, as behind the portal's account page. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[480px] -z-10 overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-cyan-500/6 rounded-full blur-[140px]" />
            <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_60%)]" />
          </div>
          {children}
        </main>
      </div>
    </Providers>
  );
}
