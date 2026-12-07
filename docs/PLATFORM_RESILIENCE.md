# Platform Resilience & Store Compliance

> **Operational Status:** Post-v2 Verification Requirement & Architecture Guide  
> **Important Notice:** This document does **not** serve as proof of current compliance; it establishes the mandatory verification checklist and architectural principles to be verified following Acrylic v2 development.

---

## 1. Core Philosophy: Channel vs. Foundation
- **Distribution Channel Only:** The Chrome Web Store (CWS) is one distribution channel among several (alongside Firefox Add-ons, Edge Add-ons, GitHub Releases, and direct zip downloads). It must never be treated as the foundation of Acrylic.
- **Decoupled Architecture:** Acrylic's long-term existence, feature set, user relationships, and roadmap must remain resilient against single-store policy volatility, automated delistings, or review delays.

---

## 2. Store Compliance & Identity Integrity
- **Single Legitimate Publisher Identity:** Maintain exactly one legitimate Chrome Web Store publisher identity. Never attempt to create "backup accounts," burner developer accounts, or parallel shell profiles to circumvent enforcement, suspensions, or policy audits.
- **Organic Store Engagement:** Strictly avoid fake, incentivized, or coordinated reviews, artificial rating manipulation, simulated install velocity, or duplicate product listings. Store ranking and reviews must reflect genuine user feedback.

---

## 3. Code Security & Permission Boundaries
- **Minimal Permissions:** Manifest permissions must strictly remain minimal, least-privileged, and directly justified by active, observable user features. Avoid speculative or future-proofing permissions.
- **Zero Remote Code Execution (RCE):** Never execute remotely downloaded JavaScript, dynamic scripts, or remote code strings. All executable extension logic must remain packaged entirely within the local extension bundle per Manifest V3 security boundaries.
- **Hosted Checkout Architecture:** Payment SDKs (such as Dodo Payments scripts) must never be loaded into extension pages or popups. All checkout and payment flows must launch in external hosted browser tabs (`chrome.tabs.create`), ensuring zero remote payment code runs within the extension context.

---

## 4. Independent Infrastructure & Decoupled Systems
- **Decoupled Operations:** Keep Acrylic's primary website, backend APIs, user account infrastructure, subscription management, documentation, and user support systems fully independent of CWS or browser-vendor ecosystems.
- **Authoritative Pro Entitlement:** Pro entitlement status must ultimately treat Acrylic's independent backend database (e.g., Supabase / serverless validation) as the authoritative source of truth. The extension's `chrome.storage.local` functions strictly as a fast local cache, validated via cryptographic token/key checks.
- **Self-Reliant Distribution & Support:** Maintain independent, versioned release archives, public source repositories, direct user support communication channels (email/GitHub discussions), and customer self-service billing portals that operate regardless of store availability.

---

## 5. User Data Sovereignty & Portability
- **Storage Independence:** User preferences, tasks, notes, and custom assets must not rely exclusively or irreversibly on browser-managed extension storage (`chrome.storage.local` or `chrome.storage.sync`), which can be purged if an extension is uninstalled or removed.
- **Portability & Recovery:** Evaluate and support optional cloud backup/sync mechanisms for authenticated users, alongside frictionless local export (JSON/CSV) and import/recovery tools so users always retain full ownership of their data.

---

## 6. Transparency & Store-to-Code Parity
- **Behavioral Parity:** Extension manifest permissions, UI presentation, store listing descriptions, website claims, promotional screenshots, and privacy policy disclosures must remain 100% synchronized and truthful at all times.
- **Accurate Privacy Documentation:** Maintain explicit, accurate data-flow documentation. If the extension remains local-first and zero-telemetry, all CWS privacy disclosures and external documentation must accurately reflect this without ambiguous statements.

---

## 7. Post-v2 Verification

> [!NOTE]
> The following checklist must be systematically audited and verified following Acrylic v2 development. Items are flagged with their required verification action and must not be marked complete without explicit audit.

- [ ] **[Requires Architectural Review]** Chrome Web Store is maintained strictly as a distribution channel, not the foundational dependency of Acrylic.
- [ ] **[Requires Policy Audit]** Single legitimate CWS publisher identity maintained; no duplicate or backup accounts created for enforcement circumvention.
- [ ] **[Requires Manifest Audit]** Manifest permissions remain minimal, least-privileged, and justified by active features.
- [ ] **[Requires Code Audit]** Zero remote code execution (RCE); no dynamically fetched scripts, external iframes, or injected payment SDKs in the extension context.
- [ ] **[Requires Post-v2 Implementation & Review]** Website, backend, account system, subscription system, documentation, and customer support operate completely independent of CWS.
- [ ] **[Requires Post-v2 Implementation & Verification]** Pro entitlement architecture treats Acrylic's independent backend as the source of truth, with local storage functioning only as a validated cache.
- [ ] **[Requires Post-v2 Implementation & Audit]** User data does not depend exclusively on local extension storage; optional cloud sync/backup and manual export/recovery options are evaluated and implemented.
- [ ] **[Requires Release Parity Review]** CWS listing text, manifest permissions, UI elements, website copy, promotional screenshots, and privacy disclosures are completely synchronized.
- [ ] **[Requires Documentation Audit]** Privacy policy and internal data-flow documentation accurately mirror actual extension behavior.
- [ ] **[Requires Operational Verification]** Zero incentivized reviews, artificial install generation, duplicate listings, or store ranking manipulation.
- [ ] **[Requires Infrastructure Review]** Independent release archives, source code repositories, communication channels, and export facilities are fully maintained.
- [ ] **[Operational Notice]** Verified that this checklist is treated as a post-v2 audit requirement, not false proof of prior compliance.
