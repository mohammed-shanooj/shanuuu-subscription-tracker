# Architecture

The documented iOS implementation uses a native WKWebView shell, web application logic, local subscription records and Supabase authentication. Native services handle notifications and screenshot OCR. Authentication does not itself imply cross-device synchronization.

```mermaid
flowchart TD
 A[iOS native shell] --> B[Tracker interface]
 B --> C[Local subscription records]
 B --> D[Supabase authentication]
 A --> E[iOS notifications]
 A --> F[On-device OCR]
```

See [build documentation](../BUILD.md) for implementation details. Android and web deployments should be documented separately as their architecture is verified.
