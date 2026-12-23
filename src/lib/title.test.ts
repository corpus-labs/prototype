import { expect, it } from "vite-plus/test";

import { docsProjectNow } from "./pages";
import { titleOf } from "./title";

it("names every kind of screen", () => {
  const projects = [docsProjectNow("handbook"), docsProjectNow("help")];
  const title = (route: string) => titleOf(route, projects);
  expect(title("inbox-h-rollback")).toBe("Inbox");
  expect(title("agents")).toBe("Settings");
  expect(title("handbook")).toBe("Web team handbook");
  expect(title("handbook-deploying")).toBe("Deploying a site");
  expect(title("component-button")).toBe("Button");
  expect(title("guide-writing")).toBe("Writing for interfaces");
  expect(title("overview")).toBe("Charged UI");
});
