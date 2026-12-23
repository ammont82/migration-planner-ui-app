# Local Development Guide

This guide provides instructions for setting up the Migration Planner UI to work with a local migration-planner API backend for development and testing purposes.

## Prerequisites

Before proceeding, ensure you have the following:

- **Node.js**: Version 18 or higher
- **npm**: Version 8 or higher
- **Migration-Planner API**: Running locally on your machine
- **Git**: For cloning and managing repositories

## Setting Up the Migration-Planner API

You need to have the Migration Planner installed and running locally.
Please follow the instructions in this guide:
https://github.com/kubev2v/migration-planner/blob/main/doc/run-locally.md

## Running the UI locally for Development

Run the UI in standalone mode with local development settings:

```bash
# Start the UI in standalone mode with local API
make run-standalone
```

## Testing Your Changes

### 1. Access the Application

Once started, the application will be available at:

- **URL**: `http://localhost:3000`
- **Console**: Check browser console for any errors

### 2. Navigate Through the Wizard

1. **Start Migration Journey**: Click "Start your migration journey"
2. **Connect Step**: Create or select a discovery source
3. **Discovery Step**: View inventory data and test new features

### 3. Testing discovery appliance UI without the API

You can exercise most **Discovery appliances** table and agent-version popover states with **no** migration-planner process running (the Vite dev server proxies to `localhost:3443` by default; if nothing listens there, the UI uses dev stubs).

1. Ensure nothing is bound to the API port (default **3443**), or stop the planner API.
2. Run `make run-standalone` and open `http://localhost:3000`.
3. Open the **Discovery appliances** tab.

In the browser console you should see warnings that stub data is in use (`[SourcesStore]` and `[VersionsStore]`). Useful stub rows:

| Row                                   | Agent version column                                                                 |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| **Remote vCenter (update available)** | **Update available** — version summary uses served **1.4.0** vs downloaded **1.2.0** |
| **Test vCenter (image downloaded)**   | **Image version 1.4.0 downloaded** — re-download link in the popover                 |

**Download agent image** / **Download update image** still call the real download URL API; without a backend you will see the inline error state in the popover (expected). Full download and stamping `agentVersion` require the local API.

Stub definitions: `src/data/stubs/stubSources.ts`, `src/data/stubs/stubApiInfo.ts`.

### 4. Debugging API Calls

Use browser DevTools to monitor API requests:

1. **Open DevTools**: Press F12 or right-click → Inspect
2. **Network Tab**: Monitor all network requests
3. **Filter by API**: Look for calls to `/planner/api/v1`
4. **Check Status**: Ensure 200 OK responses (not 404 or CORS errors)

### 5. Legacy Report (optional)

The assessment report at `/assessments/:id/report` uses the current report UI. To open the previous report implementation for comparison, navigate to `/assessments/:id/oldreport` (replace `:id` with the assessment ID).
