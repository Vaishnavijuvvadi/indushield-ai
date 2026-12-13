import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/ids/AuthForm";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Get started — InduShield AI" },
      { name: "description", content: "Create an operator account for the InduShield AI intrusion detection console." },
      { property: "og:title", content: "Get started — InduShield AI" },
      { property: "og:description", content: "Create an operator account for IIoT network monitoring." },
    ],
  }),
  component: () => <AuthForm mode="signup" />,
});
