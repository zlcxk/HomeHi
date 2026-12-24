import { requireContext } from "@/lib/auth";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function AppearanceSettingsPage() {
  const context = await requireContext();
  return (
    <div className="space-y-4">
      <ThemeToggle
        initialStyle={context.user.visualStyle as "editorial" | "memphis" | "pop-art" | "clay" | "swiss"}
        initialMode={context.user.appearanceMode as "light" | "dark" | "system"}
      />
    </div>
  );
}
