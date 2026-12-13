import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Activity,
  BarChart3,
  Bell,
  Cpu,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
} from "lucide-react";
import { getSession, signOutDemo } from "@/lib/auth";
import { api, isDemoMode } from "@/lib/api";
import { Logo } from "@/components/ids/Logo";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: ({ location }) => {
    if (!getSession()) throw redirect({ to: "/login", search: { redirect: location.href } });
  },
  component: AppLayout,
});

const NAV = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/alerts", label: "Security alerts", icon: Bell },
  { to: "/app/devices", label: "Device inventory", icon: Cpu },
  { to: "/app/lab", label: "Traffic analysis lab", icon: FlaskConical },
  { to: "/app/model", label: "Model performance", icon: BarChart3 },
  { to: "/app/audit", label: "Activity log", icon: ScrollText },
  { to: "/app/settings", label: "Settings", icon: Settings },
] as const;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map((n) => {
        const active = path === n.to || path.startsWith(n.to + "/");
        return (
          <Link
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-primary/25"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <n.icon className={cn("h-4 w-4", active && "text-primary")} aria-hidden />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function AppLayout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const user = getSession();
  const newCount = useQuery({ queryKey: ["new-alert-count"], queryFn: api.countNewAlerts, refetchInterval: 30_000 });
  const signOut = () => {
    signOutDemo();
    navigate({ to: "/login", replace: true });
  };

  const footer = (
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2 px-1">
        <p className="truncate text-sm font-medium text-sidebar-foreground">{user?.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user?.role}</p>
      </div>
      <Button variant="ghost" size="sm" className="w-full justify-start" onClick={signOut}>
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="p-4">
          <Link to="/app/dashboard"><Logo /></Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3">
          <NavList />
        </div>
        {footer}
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-72 flex-col bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="p-4"><Logo /></div>
          <div className="flex-1 px-3"><NavList onNavigate={() => setOpen(false)} /></div>
          {footer}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <span className="lg:hidden"><Logo compact /></span>
          <span className="hidden font-display text-sm font-semibold text-foreground lg:inline">InduShield AI</span>
          <div className="ml-auto flex min-w-0 items-center gap-2 text-xs">
            <span className="hidden rounded-full border border-border px-2.5 py-1 text-muted-foreground md:inline">
              Env: <span className="font-medium text-foreground">{isDemoMode ? "Demo" : "Connected"}</span>
            </span>
            {isDemoMode ? (
              <span className="hidden rounded-full border border-medium/40 bg-medium/10 px-2.5 py-1 font-medium text-medium sm:inline">
                Data: simulated · no live network
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-low"><Activity className="h-3.5 w-3.5" /> Backend connected</span>
            )}
            <Button asChild variant="ghost" size="icon" className="relative" aria-label={`${newCount.data ?? 0} new alerts`}>
              <Link to="/app/alerts">
                <Bell className="h-5 w-5" />
                {!!newCount.data && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-semibold text-background">
                    {newCount.data > 99 ? "99+" : newCount.data}
                  </span>
                )}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2" aria-label="User menu">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {(user?.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[120px] truncate md:inline">{user?.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate">{user?.name}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">{user?.email} · {user?.role}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/app/settings"><Settings className="mr-2 h-4 w-4" /> Settings</Link></DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}><LogOut className="mr-2 h-4 w-4" /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
