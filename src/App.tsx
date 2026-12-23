import { AppShell } from "@/components/app-shell";
import { SectionLanding } from "@/components/page-rail";
import { toast } from "@/components/ui/toast";
import { useDocsProjects } from "@/lib/pages";
import { useAddress } from "@/lib/router";
import { titleOf, useTitle } from "@/lib/title";
import { ComponentDetail, ComponentsIndex } from "@/pages/components";
import { GuideReader, GuidelinesIndex } from "@/pages/guidelines";
import { DocsOverview, DocsPage } from "@/pages/handbook";
import { Inbox } from "@/pages/inbox";
import { Overview } from "@/pages/overview";
import { guidelineFiles } from "@/data/workspace";
import { PublishedSite, useSite } from "@/pages/site";
import { Projects } from "@/pages/projects";
import { WorkspaceSettings } from "@/pages/settings";
import { Tokens } from "@/pages/tokens";

function Page({ route }: { route: string }) {
  const projects = useDocsProjects();
  if (route === "inbox") return <Inbox id={null} />;
  if (route.startsWith("inbox-")) return <Inbox id={route.slice("inbox-".length)} />;
  if (route === "projects") return <Projects />;
  // Agents, plugins, and integrations are sections of the one Settings screen now.
  if (route === "plugins" || route === "agents" || route === "integrations")
    return <WorkspaceSettings focus={route} />;
  const docs = projects.find((p) => route === p.id || route.startsWith(`${p.id}-`));
  if (docs) {
    if (route === docs.id) return <DocsOverview project={docs} />;
    return <DocsPage project={docs} id={route.slice(docs.id.length + 1)} />;
  }
  if (route === "components") return <ComponentsIndex />;
  if (route.startsWith("component-"))
    return <ComponentDetail id={route.slice("component-".length)} />;
  if (route === "tokens") return <Tokens />;
  if (route === "guidelines") return <GuidelinesIndex />;
  if (route.startsWith("guide-")) return <GuideReader id={route.slice("guide-".length)} />;
  if (route === "workspace") return <WorkspaceSettings />;
  return <Overview />;
}

/** Every page is edited where it's read now. Links to the old editing screen open the page. */
function pageOf(route: string) {
  const id = route.match(/^edit-(.+)$/)?.[1];
  if (!id) return route;
  return `${guidelineFiles.some((g) => g.id === id) ? "guide" : "component"}-${id}`;
}

/** A link can outlive the heading it was made for. The page is still the right one. */
function sayMissing() {
  if (!document.querySelector("[data-docs-editor]")) return;
  toast.add({
    title: "That section isn’t on this page",
    description: "Its heading may have changed since the link was made.",
  });
}

export default function App() {
  const address = useAddress();
  const route = pageOf(address.route);
  // The published site is what readers see, so it has none of Corpus's own chrome.
  const site = useSite(route);
  const projects = useDocsProjects();
  useTitle(site ? null : `${titleOf(route, projects)}, Corpus`);
  if (site) return <PublishedSite {...site} section={address.section} />;
  // The inbox keeps its list while the item beside it changes; every other screen starts fresh.
  const screen = route.startsWith("inbox") ? "inbox" : route;
  return (
    <AppShell route={route}>
      <Page key={screen} route={route} />
      <SectionLanding
        key={`${route}--${address.section}`}
        section={address.section}
        onMissing={sayMissing}
      />
    </AppShell>
  );
}
