# Sentinel Forge Network Watch

Build a professional, responsive cybersecurity web application named ** AI-Driven Intrusion Detection System for Industrial IoT Networks**.
The purpose of the platform is to help authorized industrial security operators monitor network activity, identify suspicious behavior using an AI/ML detection engine, and investigate security alerts.
**Design requirements**
- Create a premium cybersecurity SaaS interface with a dark navy and slate theme, tasteful cyan accents, clear typography, accessible contrast, subtle transitions, and a clean visual hierarchy.
- Use a responsive sidebar dashboard layout on desktop and a usable navigation menu on mobile.
- Create reusable UI components, consistent spacing, loading states, empty states, error messages, and accessible form controls.
- Avoid excessive neon effects, distracting animations, and cluttered dashboards.
**Pages**
1. Landing page explaining the problem, proposed solution, key features, workflow, and Sign In / Get Started actions.
2. Login and signup pages.
3. Main security dashboard with network status, traffic processed, monitored devices, suspicious events, severity breakdown, and recent alerts.
4. Security alerts list with search, filters, pagination, severity labels, timestamps, and status.
5. Alert details page showing the reason for detection, supporting traffic features, detection method, score, timeline, and recommended investigation steps.
6. Industrial device inventory.
7. Traffic analysis lab with CSV upload and analysis-result layout.
8. AI model performance page with precision, recall, F1-score, confusion matrix, and false-positive metrics.
9. Activity/audit log and Settings pages.
Use realistic but clearly labelled **simulated demo data** during initial UI development. Never label mock data as live network traffic, real attacks, actual AI predictions, or real connected devices.
Keep all demo data and API access in separate modules so that the UI can later connect to a Python FastAPI backend. Do not implement the ML logic in browser JavaScript.
Use React, TypeScript, Tailwind CSS, and suitable reusable chart and table components. Build a coherent, fully navigable first version with polished responsive layouts and functional UI interactions. Do not expose secrets or add unnecessary dependencies.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3fde20fc-f0f6-49ff-a7a5-25ab59dfe243).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
