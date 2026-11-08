# Kiroween 2025 winners (62)

Source: https://kiroween-2025.devpost.com/project-gallery (winner-flagged entries, 4 gallery pages), each project page on devpost.com/software/<slug>. Gathered 2026-10-30.

Prize breakdown: 1st / 2nd / 3rd overall (3), Best Resurrection (1), Best Frankenstein (1), Best Skeleton Crew (1), Best Costume Contest (1), Bonus: Best Startup Project (1), Bonus: Influencer Judges' Choice (2, one shared with Best Resurrection), Bonus: Most Creative (1, shared with Best Skeleton Crew), Bonus: Social Blitz Prize (5), Blog Post prize (48, one shared with Social Blitz). No student-specific prize existed in 2025.

## By prize

### Overall Prize: 1st Place

- **InteractionKit** — "Build awesome gesture-controlled games & apps with Kiro!" (https://devpost.com/software/kiro-interactionkit)
  What it does: A starter template for gesture-controlled games/apps using MediaPipe + Python/Pygame; turns real-time hand, face and head tracking into controls. Shipped with two demo apps built on it (Math-O-Lantern pumpkin-slicing math game, Holo-Board mid-air drawing lightboard). Motivated by hackathon teammates struggling to build CV apps quickly; pitched as an accessibility enabler.
  Kiro usage: Very detailed "How We Used Kiro" table per feature. Vibe sessions to brainstorm the skeleton and "a real gesture to state to action pipeline"; "We built three custom hooks that automate everything needed when a new gesture is added" (detects new gesture file, updates imports, state fields, wires into tracking loop, updates tests and docs); "Seventeen gestures were integrated" this way; both demo apps built "entirely inside the Kiro IDE using vibe-coding + spec-driven development".
  Built with: computer-vision, kiro, mediapipe, motion-tracking, pygame, python.

### Overall Prize: 2nd Place

- **UnitSet** — "UnitSet is the Frankenstein of UI creation, a stitched-together fusion of canvas, AI, code, and live sandboxes." (https://devpost.com/software/unitset)
  What it does: AI design-to-code platform: infinite canvas, vision-powered screen generation, live E2B sandboxes, browser extension that captures any element's HTML/CSS, visual editor, code explorer, billing/auth.
  Kiro usage: "Kiro IDE became the backbone of our development process"; a section each on Specs, Steering Docs, Hooks, MCP servers and Vibe sessions; "we created over 21 detailed Kiro Specs" (ai-chat-streaming, canvas-state-management, canvas-autosave, canvas-layers-sidebar, screen-ai-chat-persistence, ...).
  Built with: agentkit, canvas, clerk, convex, e2b, inngest, nextjs, react, sevalla, shadcn, tailwind.

### Overall Prize: 3rd Place

- **SpookBnB - When Dark Mode Gets Truly Dark** — "A vacation rental site that transforms into a horror escape room. Toggle dark mode to reveal a flashlight-guided nightmare where you must solve puzzles to escape." (https://devpost.com/software/spookbnb-when-dark-mode-gets-truly-dark)
  What it does: Light mode is a polished luxury cabin Airbnb-style landing page; dark mode turns it into a flashlight-guided escape room with hidden letters in reviews, text corruption, jumpscares and a CTA "escape portal".
  Kiro usage: Specs-driven: "requirements.md: 8 detailed requirements with acceptance criteria, design.md: Architecture diagrams, component hierarchy, and data models, tasks.md: 11 phases with 50+ actionable tasks"; then iterative execution with vibe coding for creative sections (Hero progressive corruption, exit-button jumpscares, system message panel).
  Built with: framer, nextjs, tailwindcss.

### Best Resurrection (+ Bonus: Influencer Judges' Choice)

- **Faxi** — "Faxi resurrects fax for seniors left behind digitally. Handwrite a request, fax it, and our AI turns it into two-way email, bookings, or online orders. No devices or technical skills required." (https://devpost.com/software/faxi-16iecy)
  What it does: User handwrites a request and faxes it; Gemini Vision reads the handwriting, intent is classified (email, shopping, weather, appointments...) and MCP agents execute the action, with results faxed back. Real multi-service deployment (ECS, BullMQ, Redis, Postgres, Playwright).
  Kiro usage: "16+ specifications in .kiro/specs/ defining system behavior, workflows, and tool contracts", "4 agent hooks" (auto-translate localization files, update help/FAQ pages, auto-update docs and spec files on code change), steering documents, and two custom MCP servers: a "Spec Validator MCP" (checks code against specs, flags missing implementations, generates test scaffolds) and an "Auto-Docs MCP (Playwright)" that navigates the UI, captures screenshots and regenerates Markdown guides.
  Built with: amazon-web-services, bullmq, docker, ecs, gemini, mcp, node.js, playwright, postgresql, redis, s3.

### Best Frankenstein

- **rumorNet** — "RumorNet detects misinformation in 100+ languages. By analyzing cultural context, we catch disinformation, echo chambers and bot activity giving you the overall as well as the granular picture." (https://devpost.com/software/rumornet)
  What it does: Multi-agent ("Forest" and "Trees") misinformation detection on Bedrock/Strands with Gemma 3 / Claude 3.5 Haiku, Streamlit dashboard with S3 polling.
  Kiro usage: "This project was built entirely inside Kiro IDE." Honest split: spec-driven for the frontend ("Kiro was far better at the Frontend than the Backend... nailed the UI structure, state management, and S3 polling logic perfectly from the specs"), vibe coding for the backend agents because "defining 'misinformation' is abstract" and needed iterative domain-knowledge injection (sarcasm, bot patterns).
  Built with: amazon-web-services, bedrock, kiro, strands.

### Best Skeleton Crew (+ Bonus: Most Creative)

- **Impulse Kit** — "Tap the good, ignore the bad, learn fast." (https://devpost.com/software/impulse-kit)
  What it does: Go/No-Go cognitive training engine (inspired by Swiss neuroscience research on habit-breaking) with a skeleton framework into which themes plug: Sugar Habit Breaker, and two other example trainers.
  Kiro usage: Brief: "I started by describing the Go/No-Go mechanism conversationally with Kiro and generating the base gameplay loop. It defined a skeleton spec that describes the timing, scoring, state machine, and reaction logic."
  Built with: css, html, javascript, kiro.

### Best Costume Contest

- **Seance** — "Explore the world's darkest legends" (https://devpost.com/software/seance)
  What it does: Immersive interactive world map; 19 countries, each with three paths (People's Tales folklore, Crown's Secrets, ...) of dark legends and history.
  Kiro usage: "detailed requirements documents using the EARS pattern and INCOSE quality rules"; task system broke work into incremental chunks with optional tasks (unit tests) deferred; a "Kiroween README Beautifier" hook that auto-enhances the README.
  Built with: typescript.

### Bonus: Best Startup Project

- **Splat-n-Treat - WorldNotes** — "A Notion for AI 3D Spatial Worlds: A spatial CMS powered by client-side AWS + Gaussian splats + Kiro-assisted architecture refactoring." (https://devpost.com/software/splat-n-treat)
  What it does: Load a .spz Gaussian-splat world, walk through it (WASD/mouselook), place GLB "Treats" with notes and metadata, edit them, and Share (scene serialized as JSON, uploaded to S3 via client-side Cognito credentials, CloudFront link).
  Kiro usage: Explicit section "Kiro Usage — Strongest Implementation Score Section": Vibe coding (rewrote S3/Cognito integration, generated IAM policies, repaired CORS), Specs (treat schema, loader contract, core module interfaces addTreat/removeTreat/serializeScene/applyCameraPose), Hooks (autosave, UUID generation, scene validation, batch cleanup), Steering (viewer/editor split refactor, naming conventions), MCP (synced static assets, patched configs, regenerated file trees for two repos). "not just codegen, but system design, debugging, and refactoring."
  Built with: amazon-web-services, blender, cloudfront, cognito, glb, gaussian-splats, javascript, kiro, lambda.

### Bonus: Influencer Judges' Choice

- **Faxi** (see Best Resurrection above).
- **BlueKai - BlueSky on a flip phone!** — "Retro hardware, future protocol. A BlueSky client for KaiOS feature phones - connecting the next billion users to decentralized social media." (https://devpost.com/software/bluekai-bluesky-on-a-flip-phone)
  What it does: Fully functional Bluesky client for KaiOS 2.5 flip phones: auth, timeline with media, posts/replies, likes/reposts, threads, profile editing, notifications, optimized for D-pad navigation on Gecko 48.
  Kiro usage: "I used Kiro's spec-driven development workflow to structure the entire application" in three phases: requirements with EARS acceptance criteria ("WHEN the user logs in THEN the system SHALL authenticate using BlueSky ATP protocol"), design (Kiro researched AT Protocol and Gecko 48 limits and produced an architecture doc), tasks executed one at a time; vibe coding for quick fixes.
  Built with: babel, css, gecko, html, javascript, kaios, kiro, preact, webpack.

### Bonus: Social Blitz Prize

- **donutamagotchi** — "Care for your pet by feeding it with ETH, earn $DONUT tokens!" (https://devpost.com/software/donutamagotchi)
  What it does: Reimagines the $DONUT mining protocol (Dutch auction pricing, decay timers, ownership) as a tamagotchi-style Farcaster mini-app.
  Kiro usage: Not described on the page beyond the theme fit.
  Built with: farcaster, nextjs, react, tailwind, typescript, viem, wagmi.
- **Type To Death** — "Strengthen your typing ability through immersive, pressure-based learning." (https://devpost.com/software/type-to-death)
  What it does: Horror typing game where blinking (detected via MediaPipe Eye Aspect Ratio + state machine) moves the monster closer; trains touch typing by punishing looking at the keyboard. Sound design via FMOD.
  Kiro usage: "Every major feature started as a three-document spec: requirements (what to build), design (how to build it), and tasks (implementation steps). Steering rules maintained consistent coding standards across the project, and agent hooks automated spec validation." Built in the last 18 days.
  Built with: anthropic-ai-sdk, convex, fmod, googlemediapipe, kiro-ide, nextjs, react, recraft, shadcn, tailwind.
- **Splice** — "Turn your OpenAPI spec into a live mock server and production-ready SDKs in seconds." (https://devpost.com/software/splice-4vc35t)
  What it does: Upload an OpenAPI file; get a schema explorer, a live Prism mock server, and a one-click typed TypeScript/Axios SDK download.
  Kiro usage: Light: "leveraged Kiro as our AI IDE to rapidly scaffold and integrate the three disparate components".
  Built with: axios, docker, framer-motion, heroui, next.js-16, nixpacks, openapi-generator, prism, railway, react.
- **Zombie Blaster** — "What if cleaning up AWS cloud identities was an 8-bit retro zombie game? Zombie Blaster is a cybersecurity game that drives remediation through APIs." (https://devpost.com/software/zombie-blaster)
  What it does: Pygame 8-bit arcade game where zapping zombies triggers real Sonrai API calls to quarantine unused AWS IAM identities; arcade mode, JIT Access Quest, Service Protection, photo booth, tower defense.
  Kiro usage: Opens with a "TL;DR for Judges" evidence table. "All 5 features: vibe coding, specs, hooks, steering, MCP". Vibe coding: "Generated 800 lines of production code... 45 Minutes Instead of 8 Hours". "6 Complete Specs" with test counts (Arcade Mode 105 tests, etc.) and "Property-based tests caught 3 edge cases before they became bugs". "15+ Steering Files Defining Agent Roles".
  Built with: amazon-web-services, api, identity, kiro, pygame, python, sast, sonrai.
- **Frankenbook** (also Blog Post winner) — "Generate a children's book with a few simple ad-lib style prompts stitched together to form your own Frankenbook!" (https://devpost.com/software/frankenbook)
  What it does: Full-stack AI children's storybook generator: Claude Sonnet 4.5 narratives, Stability SDXL illustrations per page, ElevenLabs narration with synchronized text highlighting, story library.
  Kiro usage: "extensive use of Kiro's features to manage the complexity of integrating 40+ technologies". Comparison with Cursor/Copilot/Claude Code: "Steering Docs Are a Game-Changer... define coding standards, technology stack, and project structure in markdown files that Kiro automatically references"; "Agent Hooks Are Clever and Novel... trigger documentation updates, code quality checks, and build logging automatically".
  Built with: aceternity-ui, advice-slip-api, anthropic-claude-api, axios, drei, elevenlabs-api, framer, stability-ai.

### Blog Post prize (48 winners)

- **PRANKIX — Infinite Custom Games, Generated Instantly** — "6 AI games + infinite custom game generator. Solo vs AI or multiplayer. Share, rate, discover. Built with Gemini 2.5 Pro + Firebase." (https://devpost.com/software/prankix)
  What it does: Flutter party-games app (28 screens, 6 AI games: Bluff Master, Cinematic Bluff, Word Fusion, Improv Battle, Guess the Draw, Personality Arena) plus a custom game generator; Firebase backend; landing site at Prankix.com.
  Kiro usage: "One comprehensive Kiro prompt. We handed Kiro a detailed specification covering: Complete architecture (Riverpod, Firestore schema, realtime sync), all 6 games mechanics... Kiro handled: All development, code structure, implementation details".
  Built with: android-studio, flutter, dart, riverpod, firebase, gemini, next.js.
- **Lowkeygenius** — "the 'Spotify for Education'—instantly generating personalized, interactive courses on any topic with AI-driven lessons, quizzes, and audio." (https://devpost.com/software/lowkeygenius)
  What it does: Generates a personalized textbook/classroom for any niche topic with flashcards and quizzes.
  Kiro usage: Not described on the page.
  Built with: gemini, react, supabase, typescript, vercel.
- **Kiroween Hackathon (LogicHinter + StudyHinter)** — "Spooky fun!" (https://devpost.com/software/kiroween-hackathon-2xvhiq)
  What it does: Two hint-driven AI tutors from one skeleton: LogicHinter guides through algorithms without revealing solutions; StudyHinter generates quizzes, images and adaptive learning paths.
  Kiro usage: "Specs + strict prompts create predictable AI outputs"; "Kiro works well when provided with screenshots and textual prompts."
  Built with: github, javascript, kiro, netlify, python, railway, react, tailwind-css, typescript, vite.
- **Dark Ledger** — "Legacy Math. Future Money. A COBOL-Verified Payroll Engine settled on Base" (https://devpost.com/software/dark-ledger)
  What it does: Revived COBOL payroll engine (fixed-point arithmetic) bridged via Python to settle payments on Base through the Coinbase SDK.
  Kiro usage: Not described on the page (write-up focuses on the COBOL/Python STDIN/STDOUT bridge).
  Built with: cobol, coinbase, python, react.
- **Chimera** — "A frankenstack of your digital footprint with a spooky twist." (https://devpost.com/software/chimera-tf2ues)
  What it does: Voice-activated memory retrieval across Gmail, browser history, photos and audio using a Strands Agent and ElevenLabs.
  Kiro usage: Not described on the page.
  Built with: elevenlabs, framer-motion, raindrop, react, strands-agents, vite.
- **Sentinel** — "AI that catches problems before they become problems." (https://devpost.com/software/sentinel-uxz0ni)
  What it does: Haunted network-forensics dashboard: upload PCAP/JSON logs (up to 500MB), Isolation Forest anomaly detection, traffic rendered as Spirits/Wraiths/Revenants.
  Kiro usage: Not described on the page (only React hooks debugging).
  Built with: react, css3, context-api, python.
- **Haunted House Party** — "Knock thrice if you dare. Each door reveals a random 3D challenge... A Kiro + Three.js Halloween thrill." (https://devpost.com/software/haunted-house-party)
  What it does: Knock on a door to get a random 3D mini-game (slice flying pumpkins, run endless tomb tunnels); fail and return to the graveyard hub.
  Kiro usage: "transformed my original Three.js haunted house code into React Three Fiber. I created early steering documents to set the tone, mechanics, and atmosphere for all future rooms. I vibe-coded most of the experience".
  Built with: kiro, react-three, three.js.
- **ELIZA EXHUMED** — "compare 1966 AI with 2025 AI, side by side, in the same conversation... Resurrects the 1966 chatbot in a haunted CRT terminal!" (https://devpost.com/software/eliza-exhumed)
  What it does: Classic ELIZA plus a "Spectral Mode" where Amazon Nova "possesses" ELIZA but must obey Rogerian rules (60%+ questions, no advice), with personas; Chart.js comparison views.
  Kiro usage: "built using Spec-Driven Development in Kiro, supplemented with Vibe Coding sessions for rapid iteration." Mentions a Kiro update mid-project forcing a new session.
  Built with: bash, bedrock, chart.js, express.js, jest, nova, openai, three.js.
- **Haunted Portfolio** — "A spine-chilling developer portfolio that haunts visitors with interactive animations and eerie design" (https://devpost.com/software/terminal-haunt)
  What it does: Portfolio site as horror game: parallax graveyard landing, séance About, cobwebbed modals, Ouija-board contact form, ghost cursor, lightning, blood drips.
  Kiro usage: Not detailed (built for the Costume Contest category).
  Built with: framer-motion, howler.js, react, tailwindcss, typescript, vite.
- **The Digital Exorcist** — "Turn boring file cleanup into a supernatural hunt. Play it as a game — or use it as a tool." (https://devpost.com/software/the-digital-exorcist)
  What it does: Electron file-management experience with interactive/turn-based modes on file "entities"; a Vite/React web demo runs on simulated data.
  Kiro usage: Not detailed; fast-check (property-based testing) in the stack.
  Built with: electron, fast-check, framer-motion, kiro, node.js, react-18, tailwind-css.
- **Champa** — "Cognitive Hybrid Assistant for Messaging, Planning & Analytics — an AI-powered inbox unifying Gmail, Slack, and Calendar" (https://devpost.com/software/champa)
  What it does: Unified inbox with prioritization, task extraction, planning and smart replies (FastAPI, LangChain, Auth0).
  Kiro usage: Clear loop: "Define in Spec... Ask Kiro: 'Implement task 8.3 - smart reply generation workflow'... Kiro Generates: Complete implementation referencing spec, steering docs, and existing code. Hooks Validate: Security review, code quality analysis run automatically. Property Tests: Kiro generates tests based on correctness properties".
  Built with: auth0, docker, fastapi, gmail, google-calendar, kiro, langchain, openai, postgres.
- **Strangler Studio with PHP Migration Tool** — "Stuck with legacy PHP code... Frankenstein Laboratory - an AI-powered migration tool" (https://devpost.com/software/strangler-studio-with-dead-php-migrationtool)
  What it does: Automated legacy-PHP modernization using the Strangler Fig pattern (FastAPI + React).
  Kiro usage: "Every line of code, every configuration file, every piece of documentation was created with Kiro's assistance."
  Built with: fastapi, kiro, php, python, react.
- **Grim Repo** — "Your GitHub issues rise from the dead. Exorcise bugs, banish feature requests, cleanse your codebase." (https://devpost.com/software/grim-repo)
  What it does: GitHub maintenance as necromancy: files are tombstones decaying by code age, open issues are zombies/ghosts (GitHub GraphQL, NextAuth).
  Kiro usage: "I used Kiro's Spec workflow: Requirements — Defined exactly what 'tombstone decay' meant... Tasks — Broke implementation into 28 phases"; property-based testing with fast-check ("generated random inputs and verified the system behaves consistently").
  Built with: fast-check, framer-motion, github-graphql-api, kiro, next.js, nextauth.js, octokit, react.
- **Poltergeist QA** — "Summon chaos. Find bugs. Ship confidence" (https://devpost.com/software/poltergeist-qa)
  What it does: Chaos-engineering style automated UI testing: a "poltergeist" clicks every button and screams at every input to see if the site survives (React frontend + automation backend).
  Kiro usage: Brought to life "using Kiro" (Frankenstein category); no feature detail.
  Built with: kiro.
- **GeoSpirits** — "Resurrecting GeoCities." (https://devpost.com/software/geospirits)
  What it does: Location-anchored page publishing on a 3D globe with a drag-and-drop builder (10+ components) and AI generation (Next.js + Supabase).
  Kiro usage: "from natural conversation brainstorming to spec-driven implementation".
  Built with: kiro, nextjs, supabase.
- **GhostPipes - Yahoo Pipes Reborn with AI Intelligence** — "Visual pipeline automation tool with AI-powered recommendations... Built 100% with Kiro in 7 days" (https://devpost.com/software/ghostpipes-yahoo-pipes-reborn-with-ai-intelligence)
  What it does: Drag-drop node pipeline automation with AI recommendations; AWS App Runner + Aurora, Chrome extension, custom Om.js framework.
  Kiro usage: "I built 100% of GhostPipes using Kiro in just 7 days—a timeline that would normally require 6-8 weeks". "The game-changer was /steering" to teach Kiro a custom 3KB reactive framework and terse style.
  Built with: aws-app-runner, aws-aurora, chrome-extension-api, fastify, indexdb, kiro, om.js.
- **SpecterFlow** — "VSCode extension that transforms boring markdown specs into a spooky, living grimoire! SpecterFlow animates .kiro/specs with Tesla coils, haunted cursors, neon UI—80% built by Kiro AI in 3 days!" (https://devpost.com/software/specterflow-turn-markdown-specs-into-spooky-living-grimoire)
  What it does: VS Code extension rendering .kiro/specs folders as a haunted mansion; ghosts celebrate completed tasks.
  Kiro usage: "80% built by Kiro AI in 3 days" (same author style as GhostPipes: Om.js).
  Built with: css3, html5, javascript, kiro, om.js, vscode-api, web-components.
- **ChimeraMatrix** — "Where martech meets fintech to predict video performance with quant-level precision." (https://devpost.com/software/chimeramatrix)
  What it does: Analyzes video content, generates publishing strategy (cover, title, hashtags, posting time), similarity matching against historical examples, time-series performance prediction, saved reports.
  Kiro usage: "built using Kiro's structured development workflow. Kiro Specs automatically generated a full requirement document"; tags list kiro-agent-hooks, kiro-specs, jest + fast-check.
  Built with: agent, csv-data-pipeline, geminiapi, jest-+-fast-check, kiro, kiro-agent-hooks, kiro-specs.
- **MicroApp - Parichay (Zintro)** — "a single-purpose mini-application, taking care of all SMEs, freelancers for their digital presence" (https://devpost.com/software/microapp-parichay)
  What it does: AI microsite builder for small businesses/freelancers (India-first).
  Kiro usage: "AWS Q Kiro We have used heavily to prepare idea to MVP."
  Built with: docker, javascript, mongodb, nextjs, redis.
- **FixIt AI — Kiroween Edition** — "an AI-powered spooky repair assistant that diagnoses phone & laptop problems instantly" (https://devpost.com/software/fixit-ai-kiroween-edition)
  What it does: Step-by-step ghost-guided device repair diagnosis, born from repair costs in Ghana; Express/Node + Python, Netlify.
  Kiro usage: "How to rapidly iterate using Kiro (vibe coding)".
  Built with: express.js, javascript, json, kiro, netlify, node.js, python.
- **AI Protege** — "Teach an AI student that challenges your explanations with questions and fact-checking... Built with Kiro. At ai-protege.xyz" (https://devpost.com/software/ai-protege)
  What it does: Feynman-technique learning: drop a URL/PDF, extract 5 concepts, explain them to an AI 12-year-old that asks questions and fact-checks; Excalidraw canvas, Convex RAG, Clerk.
  Kiro usage: "I created 5 specs throughout the project: ai-protege-learning-app, ai-protege-v2 (full rewrite), session-dashboard, convex-agent-streaming (RAG), excalidraw-redesign... The specs became a source of truth"; plus a "Tips that made Kiro work better" section.
  Built with: clerk, convex, excalidraw, nextjs, openai, vercel.
- **necromaniac** — "A haunting 3D model viewer built for Kiroween... Costume Contest category showcasing Kiro's vibe coding." (https://devpost.com/software/necromaniac)
  What it does: Browser 3D horror model viewer: 4 creatures with backstories, screen glitches, cinematic shaders (React Three Fiber, WebGL).
  Kiro usage: "with Kiro's spec-driven approach, I could implement complex systems and create professional-grade effects as a solo developer."
  Built with: css, framer-motion, javascript, kiro, react, tailwind, three.js, vite, webgl.
- **CAPS Chromium AI Plugin Skeleton** — "Let AI code for you. Plugins are hard to test, even harder for AI Tools. This project enables Kiro to work on Plugins: to Verify, Test, Explore and keep Quality high." (https://devpost.com/software/caps-chromium-ai-plugin-skeletton)
  What it does: Production-ready Chrome Extension MV3 template with a verification loop: Playwright E2E tests that load the extension in real Chrome, GitHub Actions CI, ESLint/Prettier/Husky.
  Kiro usage: Positioned as a Kiro-friendly skeleton ("AI-Friendly Codebase... patterns AI tools understand instantly"); verification loop lets Kiro test its own output.
  Built with: chrome, chromium-extension, eslint, github-workflows, husky, playwright, typescript.
- **Protocol Resurrection Machine** — "A universal compiler that revives legacy network protocols and outputs secure, production-grade SDKs for modern platforms." (https://devpost.com/software/protocol-resurrection-machine)
  What it does: Define a protocol in YAML; PRM compiles idiomatic type-safe SDKs for TypeScript, Python, Go, Rust; MCP integration.
  Kiro usage: "Kiro was my Chief Architect... simulate an entire engineering department"; "Kiro helped me to define 29 Correctness Properties (e.g., 'For any valid message M, parse(serialise(M)) == M') before writing a single line of TypeScript"; custom steering documents per language.
  Built with: fast-check, go, kiro, model-context-protocol, node.js, python, rust, sveltekit, tailwind.
- **Time Bending horror Journal** — "A haunted digital journal where time fractures. Entries appear from the future, the past rewrites itself, and the interface becomes part of the horror." (https://devpost.com/software/time-bending-horror-journal)
  What it does: Persistent journal with "time anomalies" (Future Echo entries from hours ahead, past entries rewriting themselves), timeline visualization, glitch effects and temporal cursor trail.
  Kiro usage: "Built entirely in Kiro IDE using a spec-driven development workflow: Created formal requirements (9 requirements, 45 acceptance criteria), designed architecture with 11 core components, defined data models and correctness properties"; "33 tasks completed systematically"; "Built in a single session".
  Built with: css3, html5, javascript, react, tailwind, typescript, vercel, vite.
- **Eerie Weather App** — "a 3D Three.js experience featuring a spooky floating house that reacts to real-time weather" (https://devpost.com/software/spooky-user-interface)
  What it does: Search any city; the 3D floating house scene changes to match live weather (rain, storms, snow, fog, wind) with matching ambient sound.
  Kiro usage: Not described on the page.
  Built with: api, css, html5, javascript, three.js, vite.
- **MS Paint: Ctrl Z through time** — "When your childhood paint app went to college, got a CS degree and came back with AI superpowers" (https://devpost.com/software/test-3cmsd4)
  What it does: Pixel-perfect Windows 95/98 MS Paint clone (all 16 tools) with AI features (Stable Diffusion, LLM), MongoDB persistence and websockets.
  Kiro usage: "Created comprehensive specs in .kiro/specs/web-paint-app/"; "Six steering files (product.md, tech.md, structure.md, development-guide.md, api-documentation.md, ai-features-guide.md) automatically loaded on every Kiro interaction"; "Context7 Integration: Kiro fetched up-to-date docs for React 19.2, Vite 7.2, Vitest 4.0, and Express 5.1" (MCP).
  Built with: express.js, kiro, llm, mongodb, react, stable-diffusion, typescript, vite, websockets.
- **Agile Planning Tool** — "Real-time collaborative sprint planning that brings Product Owners, Dev teams, and Operations together—estimate stories, sync with GitHub Projects" (https://devpost.com/software/agile-planning-tool)
  What it does: Real-time (Socket.io) sprint planning and story estimation with GitHub Projects sync; Playwright-tested.
  Kiro usage: Section "Spec-Driven Development is a Game-Changer": EARS requirements, correctness properties, "26 major requirements... 45 discrete implementation tasks across 2 phases"; workflow of clicking "Start task" in tasks.md and letting Kiro implement each feature ("The spec became a contract between my vision and Kiro's execution").
  Built with: mongodb, next.js-14, playwright, socket.io, typescript.
- **Necroos** — "Windows 95 from beyond the grave" (https://devpost.com/software/necroos)
  What it does: Browser Windows 95 simulator with Notepad/Minesweeper that progressively corrupts via a "haunt level" system and a HauntingOrchestrator service; 60fps glitching windows.
  Kiro usage: "Used Kiro's spec system to plan everything upfront, then leveraged steering docs to teach Kiro my patterns once. Kiro generated components with comprehensive property-based tests using fast-check" that "actually caught real bugs".
  Built with: awsamplify, kiro, react, typescript, zustand.
- **MairuCLI** — "A CLI with a costume—polished Halloween UI that makes terminal safety unforgettable." (https://devpost.com/software/mairucli)
  What it does: Educational CLI wrapper that intercepts dangerous commands (11 critical + 4 caution patterns) and turns mistakes into Halloween-themed lessons.
  Kiro usage: "100% Kiro-Exclusive Development: Built entirely with Kiro AI—no GitHub Copilot, no Claude, no ChatGPT." Tree shown: ".kiro/specs/ # 6 complete feature specs, steering/ # 15 development guidelines, hooks/ # 4 automated workflow hooks. The .kiro directory is fully visible in the repository for judging."
  Built with: cli, json, python.
- **Legacy Ressurection Studio** — "instantly convert legacy UIs and SOAP services into modern React apps and REST APIs, complete with reports and dark-spooky design." (https://devpost.com/software/legacy-ressurection-studio)
  What it does: Three-chamber "necromancer's lab": legacy pattern analysis with risk scoring, WSDL/SOAP to REST + OpenAPI, Bootstrap/jQuery to Tailwind/React.
  Kiro usage: "bare repo → working studio in roughly two focused days"; YAML specs in /.kiro/specs: analysis-spec.yaml, soap-spec.yaml, ui-spec.yaml, theme-spec.yaml (palette/spacing/typography).
  Built with: eslint, javascript, kiro, lucide-react, nextjs, node.js, openapi.
- **Zombie Explorer** — "Internet Explorer 6 rises from the grave as a cursed Zombie Browser, AI-powered browser that combines authentic 2000s horror with modern React" (https://devpost.com/software/zombie-explorer)
  What it does: IE6 parody browser with 5 haunted built-in pages (ZombieBook, BooHoo Search, Haunted GeoCities...), BSOD overlay, and an MCP-powered "AI Bug Exorcist" debugging assistant.
  Kiro usage: "Kiro IDE for enhanced development workflow with specs, steering docs, and automated hooks"; MCP for the AI layer. Tags literally include "specs", "hooks", "mcp".
  Built with: css3, hooks, html5, javascript, mcp, openai, react, specs, tailwind, vite.
- **blood stream** — "Horror streaming reimagined. Blood drips from posters, search via Ouija board, watchlist as morgue. Built with Kiro AI using TMDb API. 50+ animations." (https://devpost.com/software/blood-stream)
  What it does: Horror movie discovery with multi-parameter TMDb filtering (year, rating, runtime, genres), recommendations dedup across two endpoints, React Query.
  Kiro usage: "spec-driven development, starting with comprehensive specifications in requirements.md, design.md, and tasks.md. Kiro facilitated vibe coding for complex features like the FilterPanel component".
  Built with: react, vite, react-query, tailwind, TMDb API.
- **DebateMaster-AI** — "AI debate coach with real-time voice interaction and performance analytics" (https://devpost.com/software/debatemasterai)
  What it does: Voice debates against a Gemini Live API opponent with personas, 3D persona showcase, analytics dashboard and progress tracking.
  Kiro usage: "leveraged Amazon Kiro's spec-driven development system to structure the entire project into four major features: debatemaster-design, persona-showcase, activity-view, and live-debate-ui".
  Built with: css, framermotion, geminiapi, javascript, kiro, react18, tailwindcss, typescript, vite6.
- **Soulful Sessions** — "Gamified Pomodoro timer that turns your focus sessions into an RPG adventure... Great for dopamine detox!" (https://devpost.com/software/soulful-sessions)
  What it does: Chrome extension: complete focus sessions to level up, defeat story bosses, unlock cosmetics.
  Kiro usage: Spec at ".kiro/specs/soul-shepherd-game/ with requirements.md - 15 user stories with acceptance criteria, design.md, tasks.md - 42 implementation tasks"; "a git commit hook (.kiro/hooks/task-completion-commit.kiro.hook)" that auto-commits on task completion.
  Built with: chrome, extension, javascript, kiro, typescript.
- **The Spooky Stylist** — "Your AI-Powered Guide to Discovering the Perfect Halloween Costume" (https://devpost.com/software/the-spooky-stylist)
  What it does: Chat interface with personality archetypes that recommends costumes into a results panel; event-driven architecture.
  Kiro usage: "Created .kiro/spec.yaml: Defined requirements, conversation flow, personality archetypes, and costume categories. Wrote .kiro/steering.md: Established the AI's mysterious persona"; event-driven hooks for conversation management; mentions learning MCP.
  Built with: css, html5, javascript, jsx.
- **Death Dealer** — "A dark, immersive Halloween experience where you make a fictional deal with the devil" (https://devpost.com/software/death-dealer)
  What it does: Four-stage horror journey: landing portal, 5-step "Devil's Interrogation" form, contract, consequences; music, custom cursors, localStorage.
  Kiro usage: Only "leveraging AI-assisted development with Kiro"; no feature detail.
  Built with: framer, html5, javascript, localstorage, node.js, react, tailwind.
- **Code Canvas** — "We bring code to life, transforming invisible logic into explorable visual narratives that finally click." (https://devpost.com/software/code-canvas-xe67sh)
  What it does: Import a GitHub repo or local folder and explore it as an infinite canvas of files/connections with Gemini explanations; Socket.io backend.
  Kiro usage: Not described on the page (kiro tag only).
  Built with: gemini, kiro, node.js, react, socket.io, typescript, zustand.
- **SpamRescue AI** — "Stitching together 40 years of email technology to rescue leads from spam" (https://devpost.com/software/spamrescue-ai)
  What it does: IMAP (1986) monitoring + Gemini intent classification + regex signals in a weighted hybrid score (30% pattern / 70% LLM) with webhooks to rescue real leads from spam.
  Kiro usage: Not described on the page; notes the UI was improved after the video was recorded.
  Built with: cron, gemini, google, imap, javascript, node.js, nodemailer, typescript.
- **Agent Skeleton Framework** — "Build domain-specific AI agents through YAML configuration, not code. Same core powers Compliance Reviewer & Travel Planner. Built with Kiro's spec-driven development, steering docs, hooks & MCP." (https://devpost.com/software/agent-skeleton-framework)
  What it does: Config-driven agent framework (FastAPI + Next.js 14, Pydantic, PlantUML) with RBAC, audit logging and compliance reporting; two demo agents from one core.
  Kiro usage: "This project showcases 5 major Kiro features working together: Specs → Structured development process, Steering → Behavior control and guardrails, Hooks → Extensibility and monitoring, MCP → Pluggable tool architecture, Vibe Coding → Rapid development".
  Built with: fastapi, kiro, next.js-14, openai/anthropic-apis, plantuml, pydantic.
- **Ghost in The Code** — "An interactive web game where users (kids) help a friendly ghost 'debug' pieces of haunted code" (https://devpost.com/software/ghost-in-the-code)
  What it does: Kids' coding game: progressive loop/conditional/logic debugging challenges in an interactive editor, Amazon Polly voice via Lambda, CDK-deployed on S3/CloudFront.
  Kiro usage: Not described on the page.
  Built with: amazon-web-services, cdk, lambda, polly, react, s3, typescript, vite.
- **Spooky Study Buddy** — "Transform boring study materials into engaging Halloween-themed stories and interactive quizzes." (https://devpost.com/software/spooky-study-buddy)
  What it does: Upload text/PDF; Gemini 1.5 Flash generates a spooky narrative with animated characters, quizzes, gamification and progress tracking; Docker + Express.
  Kiro usage: "leveraged Kiro AI Assistant for rapid, spec-driven development, creating comprehensive requirements, design docs, and task breakdowns before writing code"; "Complete Full-Stack App in 5 Days".
  Built with: docker, eslint, express.js, framer, gemini, git, github-actions.
- **PromptBrain** — "A tool which saves hours of efforts on prompting and adding context for vibe-coding platforms and general prompt enhancements." (https://devpost.com/software/promptbrain)
  What it does: Context-aware prompt enhancer for vibe-coding platforms (solo founder); Gemini, Postgres/Prisma, GSAP, Playwright e2e.
  Kiro usage: Not described on the page beyond the vibe-coding motivation.
  Built with: api, css, e2e, edge-functions, framer, gemini, gsap, motion, playwright, postgresql, prisma.
- **Necro-OS** — "A haunted Windows 95 resurrection where an AI slowly takes over your system." (https://devpost.com/software/necro-os)
  What it does: Windows 95 desktop (11 working apps incl. Calculator, Notepad, Paint) where a Gemini-driven AI "possession level" escalates; webcam via MediaDevices and Gemini Vision; layered audio (ambient, whispers, heartbeat).
  Kiro usage: Not described on the page.
  Built with: 98.css, canvas, gemini-vision-api, google-gemini-ai, html5, javascript, mediadevices-api.
- **Symphony.js** — "Stop looking for bugs, start listening to them! An AI-powered editor that turns your code into real-time generative music." (https://devpost.com/software/symphony-js)
  What it does: Monaco editor that analyzes JS/TS/Python as you type and plays generative Tone.js music in three moods (Harmonious, ...) based on code quality.
  Kiro usage: "built using Kiro's Spec-Driven Development (SDD) methodology. Spec & Steering (The 'Brain'): We first authored a Kiro steering file: /.kiro/steering/symphony_vibe.md... Vibe Coding (The 'Body'): We then used Kiro to 'vibe code' and generate the core logic of our src/services/CodeAnalyzer.ts" per the steering rules.
  Built with: kiro, monacoeditor, react, tone.js, typescript, vercel, vite.
- **KiroMotivate** — "Spooky AI-powered generator for daily motivation and creative idea names." (https://devpost.com/software/kiromotivate)
  What it does: Daily motivation generator and spooky idea-name generator web app.
  Kiro usage: "I learned how to leverage Kiro's vibe-coding to generate dynamic textual outputs and integrate them seamlessly into a web interface."
  Built with: css, html, javascript, kiro.
- **Spec-Tape: The Ghostly Mixtape Machine** — "combines 1990s mixtape nostalgia with paranormal audio investigation themes and making spooky playlists!" (https://devpost.com/software/spec-tape-the-ghostly-mixtape-machine)
  What it does: Single-file web app: name a mixtape, add up to 10 tracks per side, animated cassette, EVP-style "paranormal" transcripts.
  Kiro usage: "We (Kiro and I) wanted to capture that magical feeling"; no feature detail.
  Built with: html, javascript, tailwind.
- **AGAPAI AI Assistant** — "Agapai helps you create smart, personalized AI assistants that automate tasks, process data, and learn from your content." (https://devpost.com/software/agapai-ai-assintant)
  What it does: MVP for building personal AI assistants with personalities, Supabase auth/RLS, dashboard and analytics, WhatsApp/Instagram/website integrations; GPT-5 on Azure.
  Kiro usage: "When I started working with Kiro, it felt like having a full team — one system architect and three developers all in one."
  Built with: azure, gpt-5, kiro, openai, react, supabase, typescript.

## Synthesis

Counts below come from a regex pass over all 62 project pages (full description text) plus manual reading of the top 14.

- **Top 3 were all tools/platforms, not haunted toys.** 1st: a gesture-control dev template (InteractionKit), 2nd: a design-to-code platform (UnitSet), 3rd: the only "themed" winner, SpookBnB, which still shipped a real escape-room mechanic. Category winners mostly came from Resurrection (Faxi: fax for seniors), Frankenstein (rumorNet: multilingual misinformation), Skeleton Crew (Impulse Kit), Costume Contest (Seance). Social-impact or developer-productivity framing beat pure spookiness at the top of the table.
- **Real-world plumbing beat toys for the big prizes.** Faxi (real fax lines, ECS, Playwright agents), Splat-n-Treat (client-side Cognito/S3/CloudFront sharing), Zombie Blaster (real Sonrai API calls quarantining real AWS identities), BlueKai (actual Bluesky client on real KaiOS hardware), Champa (live Gmail/Slack/Calendar), Agile Planning Tool (GitHub Projects sync). Roughly a third of all winners touch real external data/APIs (TMDb, Bluesky, GitHub, Gmail, weather, PCAP uploads); the rest are self-contained experiences. Among the top ~14, about 9 of 14 do something real.
- **The Kiro write-up was decisive, and the top entries treated it as a judged section.** Splat-n-Treat literally titles a section "Kiro Usage — Strongest Implementation Score Section"; Zombie Blaster opens with a "TL;DR for Judges" evidence table; MairuCLI shows the .kiro/ tree ("6 complete feature specs, 15 development guidelines, 4 automated workflow hooks... fully visible in the repository for judging"). Top-14 pages average ~9.5k characters of description vs ~7.9k overall.
- **Quantified Kiro usage is the norm among top winners.** Numbers quoted: UnitSet "over 21 detailed Kiro Specs"; Faxi "16+ specifications... 4 agent hooks" + 2 custom MCP servers; InteractionKit "three custom hooks... Seventeen gestures were integrated"; SpookBnB "8 requirements... 11 phases with 50+ tasks"; Zombie Blaster "6 Complete Specs", "15+ Steering Files", "105 tests"; Protocol Resurrection Machine "29 Correctness Properties"; AI Protege "5 specs" by name; Agile Planning Tool "26 requirements / 45 tasks"; Time Bending Journal "9 requirements, 45 acceptance criteria, 33 tasks".
- **Feature mention frequency across all 62 pages:** specs/spec-driven 47, steering 32, vibe coding 28, hooks 21, MCP 20, property-based tests/correctness properties/fast-check 13, EARS 6; 55 of 62 mention Kiro at all. Specs are table stakes; steering is the second most-cited and the one people call "the game-changer" (GhostPipes, Frankenbook, MS Paint's six steering files). Hooks and MCP separate the top tier from the blog-post tier.
- **Property-based testing / correctness properties showed up in 13 projects** (Champa, Grim Repo, Necroos, Zombie Blaster "caught 3 edge cases before they became bugs", PRM, Agile Planning Tool, Time Bending Journal, The Digital Exorcist, ChimeraMatrix). Saying PBT caught real bugs was a recurring credibility move. No winner mentions "Powers" (not a 2025 feature); MCP use is mostly Context7 docs lookup, Playwright, or project-specific servers (Faxi's Spec Validator and Auto-Docs).
- **Custom hooks that are actually useful read well:** auto-commit on task completion (Soulful Sessions), README beautifier (Seance), docs/spec sync on code change (Faxi, Frankenbook), gesture-registration automation (InteractionKit). Generic "hooks validated specs" lines appear in weaker entries.
- **Honest limitations earned credibility.** rumorNet (Best Frankenstein) says plainly "Kiro was far better at the Frontend than the Backend" and explains why specs could not define "misinformation". ELIZA Exhumed documents a Kiro update breaking a session. Judges did not punish candor.
- **Most top entries use specs and vibe coding together, not either alone.** The pattern described repeatedly: specs for architecture/contracts, vibe sessions for creative or fuzzy parts (SpookBnB's jumpscares, rumorNet's agents, Symphony.js's analyzer, blood stream's FilterPanel).
- **UI polish mattered as a multiplier, not a substitute.** SpookBnB (3rd), Seance (Costume), Necroos/Necro-OS, Haunted Portfolio, Time Bending Journal all sell on atmosphere; but of these only SpookBnB and Seance won a non-blog prize. Polish alone lands in the Blog Post pool; polish + a real mechanic or real users wins.
- **Resurrection theme attracted the strongest "impact" stories:** Faxi (seniors), BlueKai (next-billion users on feature phones), Dark Ledger (COBOL payroll on-chain), GhostPipes (Yahoo Pipes), GeoSpirits (GeoCities), Legacy Resurrection Studio and Strangler Studio (PHP/SOAP migration), ELIZA, Zombie Explorer (IE6), two Windows 95 simulators.
- **Public datasets/APIs used:** TMDb (blood stream), Bluesky AT Protocol (BlueKai), GitHub GraphQL (Grim Repo, Code Canvas), weather API (Eerie Weather), PCAP/network logs (Sentinel), advice-slip API (Frankenbook). No large public datasets; data comes from live APIs.
- **Stacks:** Next.js/React + Tailwind dominates (roughly 40 of 62); Three.js/React Three Fiber in at least 6; Python/Pygame in the 1st place and Zombie Blaster; Gemini is the most-used model API (10+), then Claude/Anthropic, Bedrock/Nova, OpenAI. AWS services appear in roughly a quarter (Bedrock, Strands, Cognito/S3/CloudFront, Lambda/Polly, Amplify, App Runner/Aurora).
- **Video/demo style (text cues only; 33 pages mention a video or demo):** most top entries also published a live URL (ai-protege.xyz, Prankix.com, Vercel/Netlify deploys) and a GitHub repo with the .kiro directory visible. SpamRescue explicitly notes the UI changed after the video, implying the video is what gets judged.
- **Solo builders won plenty:** at least 8 of the top 14 read as solo or two-person entries; "Kiro felt like a full team" (AGAPAI) is a recurring line. Templates/skeletons that others can build on (InteractionKit, CAPS, Agent Skeleton, Impulse Kit) were rewarded, especially in the Skeleton Crew spirit.
