import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AuthForm } from "@/components/ids/AuthForm";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — InduShield AI" },
      { name: "description", content: "Sign in to the InduShield AI intrusion detection console." },
      { property: "og:title", content: "Sign in — InduShield AI" },
      { property: "og:description", content: "Operator sign-in for the IIoT intrusion detection console." },
    ],
  }),
  component: () => <AuthForm mode="login" redirectTo={Route.useSearch().redirect} />,
});
