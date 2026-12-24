import { AppNavigation } from "@/components/AppNavigation";
import { PullToSearch } from "@/components/PullToSearch";
import { ThemePreferenceSync } from "@/components/ThemeToggle";
import { requireContext } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const context = await requireContext();

  return (
    <div className="app-shell min-h-dvh">
      <AppNavigation
        userName={context.user.displayName}
        userEmail={context.user.email}
        householdName={context.household.name}
        avatarUrl={
          context.user.avatarMediaId ? `/api/media/${context.user.avatarMediaId}/thumb` : null
        }
      />
      <ThemePreferenceSync visualStyle={context.user.visualStyle as "editorial" | "memphis" | "pop-art" | "clay" | "swiss"} appearanceMode={context.user.appearanceMode as "light" | "dark" | "system"} />
      <PullToSearch />
      <div className="lg:pl-[254px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 pt-[max(22px,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10">
          <div className="page-pad">{children}</div>
        </div>
      </div>
    </div>
  );
}
