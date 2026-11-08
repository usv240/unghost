# Code with Kiro Hackathon 2025 winners (94)

Source: https://kiro.devpost.com/project-gallery (winner-flagged entries on gallery pages 1-4; pages 5+ contain no winners), each project page on devpost.com/software/<slug>. Hackathon ran Jul-Sep 2025, winners announced Oct 28 2025. Gathered 2026-10-30.

Prize breakdown as shown on the project pages: 1st / 2nd / 3rd Place (3); Best Productivity & Workflow Tools (1); Best Games & Entertainment (1); Best Educational Apps (1); Best Wildcard / Freestyle (1); Most Innovative Use of Kiro (5); Influencer Judge's Choice (4); Social Blitz Prize (5); Bonus Blog Prize (84, many overlapping with the above). Total 94 distinct winning projects.

## By prize

### 1st Place ($30k)

- **Upload Drive-In** (also Bonus Blog) — "a self-hosted web service that makes accepting files of any size for your organization an easy and robust process for both your team and your clients." (https://devpost.com/software/upload-drive-in)
  What it does: Laravel app that lets companies receive client files straight into their own cloud storage (Google Drive now; S3/OneDrive on the roadmap) via OAuth 2.0, a drag-and-drop chunked uploader for huge files, and automatic folder organization. A real, self-hostable product by a solo PHP veteran.
  Kiro usage: Modest and candid: "Making the existing Google Drive scripts a generic interface for future cloud providers was a big lift, and I couldn't have done it without Kiro"; "Kiro helped me transform a hacked-together solution into a slick app. It took several weeks of work with Kiro. It would have taken many months without Kiro... In retrospect, I should have trashed that version entirely and had Kiro create the cloud storage interface from scratch." No spec/hook counts given.
  Built with: css, html, javascript, laravel, php.

### 2nd Place ($15k)

- **Denarii** — "Denarii is your AI financial advisor, helping you make smart purchase decisions and guiding you toward your first million. Weighted Decision Matrix combined with Multi-Criteria Decision Analysis." (https://devpost.com/software/denarii)
  What it does: Scores potential purchases with a Weighted Decision Matrix + MCDA across affordability, utility, risk and opportunity cost, outputs a recommendation with strengths/concerns, and has an AI voice advisor; Firebase + Next.js.
  Kiro usage: "Started each major feature in spec mode, generating EARS-style user stories, design documents, and implementation tasks"; "Kiro generated scoring functions and weighting logic based on my requirements"; "Created a hook that triggers on edits to decision-model files, updating tests and README documentation automatically". "it felt like having a professional engineering team".
  Built with: firebase, github, javascript, json, kiro, next.js, react, tailwind-css, typescript.

### 3rd Place

- **cleanclik** — "Sick of litter? Turn cleanup into a game! Scan trash with your cam, our app sorts it from recyclables to e-waste. Earn points for disposal, compete on leaderboards, share eco-badges" (https://devpost.com/software/trashypal)
  What it does: Flutter mobile app: point the camera at litter, ML Kit classifies the waste category, pick it up for points, leaderboards and eco-badges; Supabase backend.
  Kiro usage: "We successfully built a feature-rich, complex mobile application from scratch, almost exclusively using Kiro." No feature-level detail.
  Built with: flutter, mlkit, python, supabase.

### Best Productivity & Workflow Tools

- **Healthcare Worker Burnout Prevention & Wellness Platform** — "AI-driven platform that predicts healthcare worker burnout risk, sends early alerts to managers, and prevents costly turnover" (https://devpost.com/software/healthcare-worker-burnout-prevention-wellness-platform)
  What it does: Dashboard of staff burnout-risk distribution by department, automated email alerts at high risk, work-hours tracking, JWT auth; React + Node + SQLite.
  Kiro usage: "Kiro translated business needs into 10 detailed technical requirements with acceptance criteria... Generated a comprehensive 20-task development roadmap (streamlined to 8 core tasks for hackathon timeline)... Used Kiro's agents to automatically update related code when specifications changed."
  Built with: bcrypt, chart.js, express.js, jwt, kiro.dev, node.js, nodemailer.

### Best Games & Entertainment (+ Influencer Judge's Choice + Bonus Blog)

- **Mirae Legends** — "Mirae creates personalized storybooks where your child is apart of every adventure." (https://devpost.com/software/mirae)
  What it does: Generates complete interactive storybooks for ages 6-12 with the child as protagonist, custom art/writing styles, illustrations, vocabulary support; React Native mobile app.
  Kiro usage: "architected using Kiro's planning tools, which generated detailed implementation plans for both the glass UI system and the conversion of core features to React Native (.kiro/specs/modern-glass-ui/tasksglass.md, tasksmiraeconversion.md)".
  Built with: amazon-web-services, google-cloud, nextjs, react-native, supabase, vercel.

### Best Educational Apps (+ Bonus Blog)

- **BlueandCosmos: Exploring the Cosmos. Protecting the Earth.** — "Real-time space education platform combining satellite intelligence, lunar data, and virtual telescopes into personalized learning experiences" (https://devpost.com/software/astrointellect-ai-driven-space-missions)
  What it does: Aggregates NASA/ESA/ISRO satellite feeds (MODIS, Copernicus, INSAT) to show live and forecast celestial events, weather/disasters and climate trends on OpenLayers/CesiumJS globes; PostGIS; heavy AWS stack (DynamoDB, Cognito, ECS, EventBridge, Kinesis).
  Kiro usage: Thin: "Kiro (AWS-based AI framework) for celestial event detection and scheduling... Integrated with GitHub Actions and .kiro specs/hooks for reproducible AI workflows".
  Built with: amazon-dynamodb, amazoncognito, amazonec2, amazonecs, amazoneventbridge, amazonkinesis, openlayers, cesiumjs, postgis.

### Best Wildcard / Freestyle (+ Bonus Blog)

- **NetCraft AI** — "Analyze your data smarter with NetCraft AI — neural networks, clustering, Random Forest, and forecasting, all in a secure lightweight client-side browser app." (https://devpost.com/software/netcraft-ai)
  What it does: Client-side ML workbench for non-programmer scientists: neural nets, clustering, Random Forest, time-series forecasting, bilingual UI; no data leaves the browser.
  Kiro usage: A one-line-per-feature map: "Vibes → skeleton app, QA tests, targeted improvements. Steering → steering docs & roadmap. Specs → rebranding, UI design, added ML models, bilingual support. Hooks → auto docs update & cleanup after testing".
  Built with: css, react-18, tailwind, typescript-5.2+.

### Most Innovative Use of Kiro (5)

- **Kiro's Halloween Night** (+ Bonus Blog) — "A gentle roguelike game set on Halloween night starring Kiro" (https://devpost.com/software/kiro-s-halloween-night)
  What it does: Flutter GPU (Metal) roguelike: arrow keys to move/attack ("peaceful damage"), candy as items you can use or give away.
  Kiro usage: "First, before starting development, I prepared a minimal system for rendering with Flutter GPU. We created a spec in Kiro, then created a task list and implemented them in order. Since the spec is the most important thing in Kiro, we used Claude Opus 4."
  Built with: dart, flutter, fluttergpu, macos, metal.
- **Elem Game** (+ Bonus Blog) — "a web3-based strategy game leveraging elemental battles and Mana management, with decentralized mechanics" (https://devpost.com/software/elemental-game-rhe65y)
  What it does: Pixi.js/React client and tutorial prototype for a future Web3 MMORPG; Solidity contracts, Symbiotic.
  Kiro usage: "Development was carried out entirely within the Kiro IDE, which served not just as an editor, but as a full-fledged development coordination platform... we used various Kiro modes: Vibe, Spec, Steering files, and ready-made MCP servers. This allowed us to avoid building a server from scratch".
  Built with: kiro, pixi.js, react, solidity, symbiotic, typescript.
- **Whisper** — "End-to-end encrypted messaging—no servers, no tracking, just pure privacy." (https://devpost.com/software/whisper-hd54xc)
  What it does: Serverless peer-to-peer encrypted messaging for iOS 15+: Curve25519 ECDH, ChaCha20-Poly1305, Ed25519 with biometric protection, custom "whisper1:" envelope format, Core Data + Keychain.
  Kiro usage: Not described on the page beyond the kiro tag; the write-up is a cryptography architecture document.
  Built with: ios, kiro, swift, swiftui, xcode.
- **Mindstamps** — "A journaling app that turns your memories into a GeoGuessr-style game to recall where that memory happened" (https://devpost.com/software/mindstamps)
  What it does: Journal with voice-to-text, photos and precise locations; memories replayed as a GeoGuessr-style quiz; React 18 + Firebase PWA.
  Kiro usage: Not described on the page (stack-only "How we built it").
  Built with: firebase, html, javascript, tailwind.
- **NeonQuest: Dynamic Cyberscapes with AI Agents** (+ Bonus Blog) — "Fuse Neon Underground with Kiro's AI hooks to procedurally generate dynamic layouts, lighting, and ambient effects" (https://devpost.com/software/neonquest-dynamic-cyberscapes-with-kiro-ai-agents)
  What it does: Unity (C#) cyberpunk environment package with procedurally generated layouts, "neural NPCs", adaptive weather/lighting and "biometric response" systems.
  Kiro usage: "Authored high-level YAML specs defining neural triggers, quantum lighting behaviors, and biometric response patterns. Neural Agent Hooks — AI systems monitor player biometrics..." Tags: kiro-agent-hooks-api, kiro-spec-language, inline-ai-coding. (Heavily buzzword-laden write-up.)
  Built with: c#, unity, kiro-agent-hooks-api, kiro-ide, kiro-spec-language, inline-ai-coding.

### Influencer Judge's Choice (4)

- **Mirae Legends** (see Best Games & Entertainment).
- **Why Should I Care (WSIC)** (+ Bonus Blog) — "helps users explore new topics and expand their knowledge through engaging, visually appealing format designed to spark curiosity" (https://devpost.com/software/why-should-i-care-wsic)
  What it does: Ed-tech + social feed that generates interactive learning modules on demand with a multi-agent architecture (Google ADK on Cloud Run, Exa search), Convex + Postgres, QStash queues.
  Kiro usage: "I built WSIC in 3 weeks... Spec-Driven Development (Kiro) – outline the initial plan and generate boilerplate code. Agent Steering (Kiro) – UI and coding style consistency. MCP Integration (Kiro) – connect to Convex DB for testing. Agent Hooks (Kiro) – generated comprehensive documentation automatically. Vibe Mode (Kiro) – My most heavily used feature. I even ran into overages on the Pro plan".
  Built with: azure-postgres, convex, exa-api, google-agent-development-kit, google-cloud-run, next.js.
- **Taptik Protocol** — "Sync and migrate AI IDE settings in seconds" (https://devpost.com/software/taptik-protocol)
  What it does: NestJS CLI that snapshots settings/keybindings/extensions/prompts into a portable .taptik package, sanitizes secrets, validates, transforms between vendor formats, and restores to Claude Code, Kiro and Cursor; Supabase RLS storage for team sharing.
  Kiro usage: Kiro is a target platform; the build write-up is about TDD, strict TS and quality gates rather than Kiro features.
  Built with: nestjs, pnpm, typescript, vitest.
- **Refbase - Vibe coding knowledgebase management** (+ Social Blitz) — "Refbase captures previous AI conversations, implemented features, provides context for future coding. Cross-project intelligence means every solution builds on past successes." (https://devpost.com/software/refbase-vibe-coding-knowledgebase-management)
  What it does: Project-management webapp (docs, features, bugs, Kanban, calendar) that stores AI conversations and exposes them via its own MCP server so future coding sessions get context.
  Kiro usage: Started on bolt.new, "fully ported it to Kiro IDE... I built features one by one using Kiro's spec sessions... created agent steering... I then created 5 agent hooks, including architecture review, code quality checker, security auditor, etc. Some of the agent hooks fire up after each file edit... Kiro created a massive 27-task implementation" plan for the MCP server.
  Built with: claude, kiro, react, supabase, tailwind, typescript.

### Social Blitz Prize (5)

- **Refbase** (see above).
- **LiverTracker.com** — "AI-powered app that helps liver disease patients track labs, trends & MELD score over time." (https://devpost.com/software/livertracker-com)
  What it does: Photograph/upload any lab report; it extracts bilirubin, INR, platelets etc., computes MELD score and trends. Built by a patient with 5 years of his own lab data, validated with 3 liver specialists.
  Kiro usage: Not described on the page; the story is about domain knowledge and learning to build.
  Built with: gmail-smtp, google-cloud, google-oauth, neon, next.js, nextauth.js, node.js, openai-api.
- **HackerDen** — "What do hackers want? Like all craftsmen, hackers like good tools." (https://devpost.com/software/hackerden)
  What it does: Hackathon team command centre: dashboard of hackathons, team formation, Kanban, chat, submissions; Appwrite + Gemini.
  Kiro usage: "Initially, communicating with Kiro was a significant challenge, and I had to restart the project multiple times."
  Built with: appwrite, canvasapi, gemini, kiro, netlify, oauth, radix/ui, react, shadcn/ui, tailwind.
- **Kiro and Smart Planner** (+ Bonus Blog) — "Planner that help you to do anything, built with cutting-edge IDE - Kiro!" (https://devpost.com/software/smart-planner)
  What it does: Local-first planner that turns natural language into actionable tasks via Ollama models; React 19 + FastAPI + SQLAlchemy, optional Google Calendar.
  Kiro usage: "Kiro IDE... helped: Requirements Analysis - Generated comprehensive project requirements and user stories; Architecture Design...; Task Planning...; Feature Development - Implemented most of the core application features".
  Built with: amazon, claude, fastapi, gpt-oss-20b, javascript, kiro, llm, ollama, python, react, tailwind.
- **Future Scenarios** (+ Bonus Blog) — "Explore plausible future developments through real-time, narrated simulations." (https://devpost.com/software/whatify-world)
  What it does: Narrated world-map simulations of future scenarios (GPT-4, ElevenLabs, D3/Three.js, Web Speech API); Next.js + Supabase.
  Kiro usage: Page body is essentially empty apart from tags "kiro (spec-to-code, vibe-coding)".
  Built with: bolt, d3.js, docker, elevenlabs-api, gsap, kiro, next.js, openai-api, react, supabase, three.js, typescript, vercel, web-speech-api.

### Bonus Blog Prize (remaining winners)

- **GitGovernance** — "Run your company like code. Every decision tracked, every action auditable, every agent accountable. The operating system for AI-native organizations." (https://devpost.com/software/gitgovernance)
  What it does: Protocol/CLI where every task, decision and piece of code is a verifiable Record in Git history, orchestrating humans and AI agents.
  Kiro usage: "We embraced a 'Kiro-native' approach from day one... Our 10 steering files defined the principles of our architecture... For each of our 17 critical components, we created a trio of requirements.md, design.md, and tasks.md files... With Hooks (.kiro/hooks/), we built automation foundations."
  Built with: ai, typescript.
- **KiroSpecGuard** — "Your security seatbelt for Kiro. Catches bugs as you code and creates audit docs automatically" (https://devpost.com/software/kirospecguard-txpju8)
  What it does: Security agent for Kiro that flags XSS/OWASP issues as you code and generates audit docs.
  Kiro usage: "I made a file called security_spec.kiro with just four lines: 'Prevent basic XSS vulnerabilities in all user input handling'..." inspired by a Kiro testimonial; hooks produce the audit docs.
  Built with: agent, javascript, kiroide, multimodal, node.js, xss.
- **Pictia** — "swipe-based photo organizer turns tedious digital decluttering into a fun experience." (https://devpost.com/software/pictia)
  What it does: Expo/React Native swipe-to-keep/delete organizer for Google Photos to cut storage waste.
  Kiro usage: Blog-style explainer of Kiro's Vibe vs Spec modes ("it makes you think first"); built in Spec mode.
  Built with: expo.io, google-photos, react, redux, typescript.
- **Get Donee (Android)** — "A simple and intuitive task management application built with Flutter" (https://devpost.com/software/get-donee-android)
  What it does: Flutter to-do app.
  Kiro usage: "I started with Kiro spec development, which felt magical — specs turned into code like a dream. I vibed with it, let the AI drive".
  Built with: flutter.
- **RateSheet** — "All-in-one, open-source production tracking and piece-rate payroll built for garment manufacturing." (https://devpost.com/software/ratesheet)
  What it does: Real-time production logging by style/section and piece-rate payroll for garment factories; Next.js 15 + Convex + Clerk.
  Kiro usage: Not described on the page (stack-only).
  Built with: clerk, convex, javascript, nextjs, react, typescript, vercel.
- **Credi** — "Credi helps you cut through the noise and find which voices are actually credible and worth trusting." (https://devpost.com/software/credi)
  What it does: Scrapes a social profile and runs a multi-agent consensus (LangChain, Zod-typed output) to score credibility, originality, intent.
  Kiro usage: Not described beyond the mcp tag.
  Built with: claude, langchain, llm, mcp, next.js, node-tap, sqlite, typescript.
- **AI Interviewer & Recruitment Platform** — "realistic, personalized interview experiences for both candidates and recruiters. Powered by Kiro" (https://devpost.com/software/ai-interviewer-recruitment-platform)
  What it does: Resume-based question generation (Llama 3.3 70B), live facial/eye-contact analysis (face-api.js), Murf voice synthesis, candidate and recruiter dashboards.
  Kiro usage: Multiple Kiro-titled sections ("How Kiro Transformed Our Development", "Why This Showcases Kiro's Power") but mostly marketing language: "Built entirely with Kiro's agentic IDE capabilities".
  Built with: face-api.js, jwt-authentication, kiro, llama3.3-70b, mongodb+mongoose, murfai, next.js.
- **Needu** — "Safety Feature for the loved ones" (https://devpost.com/software/needu)
  What it does: Silent SOS: 3-second hold records 30s audio, captures location, SMS-alerts 3 contacts; Flutter + Firebase.
  Kiro usage: "This project marked my first experience with Kiro... Despite initial debugging challenges with this emerging platform... The learning curve was steep".
  Built with: android, firebase, flutter, ios, javascript, kiro.
- **Tab Therapist** — "An AI-powered Chrome extension that curbs tab hoarding with tough-love reminders, smart sorting, and auto closing" (https://devpost.com/software/tab-therapist)
  What it does: Categorizes tabs (Priority, Time-Sinks, Research...), behavioral analytics, auto-close with reminders.
  Kiro usage: "I built this entirely with Kiro as my AI development partner... Kiro suggested a 4-category system... Kiro generated the complete Chrome extension structure".
  Built with: chrome-extensions-api, chrome-alarms-api, background-scripts, behavioral-analytics.
- **Call Summary AI - Professional Desktop Application** — "Transform 2+ hours of manual call documentation into 3 minutes of AI-powered insights." (https://devpost.com/software/call-summary-ai-professional-desktop-application)
  What it does: Desktop app: record calls, multi-provider transcription, template-based summaries and action items.
  Kiro usage: "I used Kiro's specification system to create comprehensive requirements covering 10 major functional areas, detailed system architecture, and 40+ specific implementation tasks... I also built a Kiro hook called 'Change Request Tracker' that monitors file changes" to log enhancements outside the spec and "prevent scope creep".
  Built with: ai, css3, html5, javascript, kiro, node.js.
- **Hindi Sign Language Recognition System Real Time** — "translates hand gestures into Hindi letters and phonetic English sounds" (https://devpost.com/software/hindi-sign-language-recognition-system-real-time)
  What it does: CNN on MediaPipe-skeletonized hand images, 92% accuracy, real-time OpenCV.
  Kiro usage: Not described on the page (CNN architecture write-up).
  Built with: keras, numpy, opencv, python, tensorflow.
- **KeyVault** — "A self-hosted key management platform that keeps your secrets on your infrastructure while providing enterprise-grade monitoring" (https://devpost.com/software/keyforge)
  What it does: Go vault agents with AES-256-GCM local storage, mTLS, pluggable SQLite/Postgres/MySQL backends, central dashboard; Docker/Kubernetes.
  Kiro usage: "We built KeyVault using a specification-driven development approach with Kiro, which allowed us to systematically implement a complex distributed system."
  Built with: docker, gin, go, kubernetes, postgresql, sqlite.
- **Firefly - ADHD focus app** — "turning goals into 60-second starter steps with AI guidance and a big visual timer" (https://devpost.com/software/firefly-adhd-focus-app)
  What it does: Gemini breaks a goal into an immediate under-a-minute first step and an editable plan; big timer; Next.js 14 + Supabase.
  Kiro usage: "A big shoutout to Kiro, the agentic IDE I used. Its structured workflow helped me stay on track and actually finish this within the hackathon window, even while working solo."
  Built with: bun, google-gemini-ai-api, next.js, postgresql, react, supabase, tailwind-css, typescript.
- **Bloxely** — "a simple focus dashboard where you add only the tools you need like a Kanban board, Pomodoro timer, notes, and habits" (https://devpost.com/software/bloxely)
  What it does: Block-based personal dashboard (to-do, Kanban, priority matrix, habits, notes).
  Kiro usage: "I began by describing my vision in plain language... Kiro transformed that rough idea into a structured specification with requirements, design notes, and tasks... From there, I used vibe coding with Kiro to bring features to life one by one".
  Built with: kiro, react, typescript.
- **DoraCodeLens** — "A VS Code super-power for Python devs. It builds mind maps of modules, classes, functions with complexity scores, sketches DB diagrams" (https://devpost.com/software/doracodelens)
  What it does: VS Code extension: Cytoscape mind maps with complexity scores, ORM-derived DB schema diagrams, git analytics, JSON tools.
  Kiro usage: Not detailed ("AI Pair Programming" mention); includes a note to judges about a marketplace packaging bug.
  Built with: chart.js, cytoscape, kiro, python, typescript, vscode-extension.
- **gitcom** — "Smarter commits, cleaner history" (https://devpost.com/software/gitcom)
  What it does: AI commit assistant: analyzes staged diffs with simple-git, suggests concise/normal/verbose commits, applies them from an interactive CLI or VS Code.
  Kiro usage: Not described on the page.
  Built with: node.js, openai, simple-git, typescript, vscode.
- **Terminal Dungeon** — "a text-based adventure game that teaches you real-world command-line skills" (https://devpost.com/software/terminal-dungeon)
  What it does: Python dungeon crawler where puzzles and monsters are solved with real shell commands.
  Kiro usage: "I built out a product development document and then asked Kiro to plan according to the details in the document."
  Built with: kiro, python.
- **ApplyNinja** — "saves your profile once and auto-fills job applications everywhere." (https://devpost.com/software/applyninja)
  What it does: Browser extension with local secure storage that auto-fills job portals.
  Kiro usage: Not described on the page.
  Built with: html, javascript, manifest, typescript, vite.
- **cotg-cli - coding on the go** — "use Claude Code and Gemini CLI from you mobile phone." (https://devpost.com/software/cotg-cli-coding-on-the-go)
  What it does: CLI exposing your project over a Cloudflare tunnel to a mobile UI with Agent-Client-Protocol agents, filesystem, git and terminal.
  Kiro usage: "I used all the features Kiro has to offer": specs for architecture, "Kiro Hooks automated commit message generation", Vibe for repetitive patterns and refactors.
  Built with: agent-client-protocol, node.js, react, typescript, websockets.
- **Peekberry** — "Devtools for non-devs!" (https://devpost.com/software/peekberry-xhczwf)
  What it does: Chrome extension: point at an element, say "make this blue and bigger", AI applies it; dashboard with screenshot gallery; Supabase + Clerk.
  Kiro usage: "Specs-driven development with .kiro/specs/ breaking down our entire vision. Steering files (.kiro/steering/) maintained coding standards automatically. AI generated project structure, components, and API endpoints".
  Built with: clerk, kiro, react, supabase, typescript, vite.
- **Playground for Atomic Ownership Blockchains** — "A web-based simulator that demonstrates how Atomic Ownership Blockchains operate" (https://devpost.com/software/playground-for-atomic-ownership-blockchains)
  What it does: D3 P2P network simulation where each blockchain is a digital banknote transferred by adding blocks.
  Kiro usage: "We leveraged Kiro's spec-to-code capabilities extensively... created detailed specifications for the user interface layout, interactive controls, and visual effects system. Kiro transformed these specs into working frontend code".
  Built with: d3.js, javascript.
- **2Truths-1Lie: A Kiro-Powered Social Video Game** — "mobile social game where players record and guess lies, brought from idea to production-ready open beta release in weeks" (https://devpost.com/software/2-truths-a-lie)
  What it does: React Native video-recording game with a FastAPI/JWT backend on AWS and Railway; open beta.
  Kiro usage: "we fully embraced Kiro's AI-powered, spec-driven development workflow from day one... detailed specifications for each core feature in our /.kiro/specs/ directory. We treated our specs as the single source of truth... Kiro automatically generated over 70% of our foundational code... accelerated our development velocity by an estimated 3x".
  Built with: amazon-web-services, javascript, kiro, python, railway, typescript.
- **solobase** — "What if deploying a backend was as simple as running a single file?" (https://devpost.com/software/suppers)
  What it does: Single Go binary backend: auth/RBAC, database, storage, admin UI (Svelte); Fly deploy.
  Kiro usage: Not described on the page.
  Built with: fly, golang, postgresql, sqlite, svelte.
- **Impromptu** — "An AI prompt guesser game. Turn words into art, art into points!" (https://devpost.com/software/impromptu-dkncpx)
  What it does: Multiplayer reverse-Pictionary: players write prompts, AI generates images (Together/Fal/Replicate), others guess the words; Socket.io rooms.
  Kiro usage: "I built Impromptu entirely with Kiro as my AI coding partner... Kiro helped me structure the entire project".
  Built with: express.js, javascript, kiro, node.js, openai, react, socket.io.
- **Agent Rules MCP Server** — "Your coding development rules, instantly accessible" (https://devpost.com/software/agent-rules-mcp-server)
  What it does: MCP server that pulls coding-rule files (.md etc.) from a GitHub folder on demand so they do not bloat the workspace.
  Kiro usage: "I used Kiro's Specs feature a lot to plan and design the project... Plan the MCP server structure, figure out how to connect with GitHub, design how to process rules, set up error handling".
  Built with: githubapi, kiro, mcp, node.js, typescript.
- **TypoMaster** — "Why practice with 'The quick brown fox' when you can practice with content you actually want to read?" (https://devpost.com/software/typomaster)
  What it does: Extension that turns any selected webpage text into a typing drill with WPM/accuracy metrics while preserving layout.
  Kiro usage: "Kiro helped me structure my vague idea into concrete specifications... breaking down user stories with clear acceptance criteria... detailed documentation in the .kiro/specs/ folder, defining clear interfaces between components".
  Built with: css3, html5, javascript, kiro.
- **Quizzy Story App** — "interactive storytelling app built with Kiro" (https://devpost.com/software/quizzy-story-app)
  What it does: Auto-detects keywords in a story paragraph and shows meanings in context.
  Kiro usage: "Kiro was used throughout the app development".
  Built with: kiro.
- **Verta** — "Verta takes information out of the Discord black hole! intelligent question-clustering, advanced RAG and realtime Discord interactions" (https://devpost.com/software/verta)
  What it does: Captures Discord conversations into a searchable knowledge base with embeddings, vector DB, background sync workers and a Q&A frontend.
  Kiro usage: "I used Kiro's spec-driven development approach with lightweight, focused specs instead of bloated documentation. The workflow involved writing specs, creating design proposals, iterating until solid, then implementing."
  Built with: kiro, nextjs, node.js.
- **Writely** — "AI-powered translation, rewriting, and tone adjustment, all without leaving your current webpage." (https://devpost.com/software/writely-udknmh)
  What it does: Chrome extension for in-field translation, rewriting and tone changes via Gemini.
  Kiro usage: Not described on the page.
  Built with: chrome, css, gemini, html, javascript, manifest.
- **GitDone** — "A GitHub-integrated deadline tracker that can be embedded into Notion" (https://devpost.com/software/gitdone)
  What it does: OAuth2 GitHub deadline goals per repo rendered as embeddable widgets; Flask on Elastic Beanstalk/RDS/CloudFront with CodePipeline.
  Kiro usage: "I began by using Amazon Kiro to help brainstorm the project requirements, outline the initial architecture, and break down the development into manageable tasks"; frontend later enhanced "using claude sonnet-4".
  Built with: aws-acm, aws-cloudfront, aws-codepipeline, aws-elastic-beanstalk, aws-rds, css3, flask.
- **Easy-CRM** — "Consolidates leads from csv/excel files into a single DB with genAI" (https://devpost.com/software/easy-crm)
  What it does: Serverless AWS app that standardizes uploaded lead spreadsheets with DeepSeek and offers filtering/export.
  Kiro usage: Not described on the page.
  Built with: acm, amazon-cloudfront-cdn, amazon-cloudwatch, amazon-dynamodb, amazon-web-services, lambda.
- **Melio AI** — "revolutionizing music education by making creativity accessible to everyone. It empowers students to compose, experiment, and learn music through code." (https://devpost.com/software/melio-ai)
  What it does: Write code like beat = "X---X---X---" and hear music instantly, with AI coaching using musical analogies; Gemini/GPT/Ollama.
  Kiro usage: "Kiro Steering Documents (/.kiro/steering/) — AI coaching personality and educational philosophy. Kiro Spec-to-Code Pipeline — systematic feature implementation. Kiro Agent Hooks — automated workflows for quality assurance and optimization"; includes a "Kiro Integration Verification" section pointing to the repo.
  Built with: gemini, gpt, kiro, node.js, ollama, react, vercel-ai, vite, voy.
- **ListGenie - Digital Listing Automation Tool** — "ListGenie handles watermarks, zips, video creation, uploads and drafts" for Etsy sellers (https://devpost.com/software/listgenie)
  What it does: Watermarking, collages, preview videos, ZIP packaging, Google Drive upload and Etsy draft listings via the Etsy API.
  Kiro usage: "Agent hook: Key automations in the project: Code Optimizer Hook: Provides focused suggestions for code improvements (up to 5 at a time)... Auto-commit Hook: Stages changes and" commits.
  Built with: css, etsy-api, github, google, html, javascript, node.js.
- **PyPI MCP Server** — "Breaking the knowledge cutoff: AI Coding agents that truly understand Python dependencies with real-time metadata from PyPI." (https://devpost.com/software/python-package-mcp-server)
  What it does: Python MCP server with tools analyze_project_dependencies, get_package_metadata, check_package_compatibility; local-first with PyPI fallback.
  Kiro usage: "Used Kiro IDE's features such as (spec driven development, steering docs)"; tag spec-driven-development.
  Built with: httpx, kiro, mcp, pypi, python, spec-driven-development.
- **TTV Pipeline** — "Text-To-Video Pipeline that automates generation of long-form video content" (https://devpost.com/software/ttv-pipeline)
  What it does: FastAPI/Hypercorn HTTP/3 job API with sub-250ms acceptance, auto-scaling GPU workers, GCS signed URLs, Prometheus monitoring; image-to-image keyframes added for the hackathon.
  Kiro usage: "rigorous spec-driven development methodology... requirements gathering using EARS format... detailed system architecture with component diagrams, data flow specifications, and interface contracts".
  Built with: angie, docker, fastapi, gemini-api, google-cloud, http/3, hypercorn, pydantic, python, redis.
- **DotaGPT** — "AI learning assistant for Dota 2 built with Gemini 2.5 Flash" (https://devpost.com/software/dotagpt)
  What it does: Chatbot for new Dota 2 players on the five positions, items and gameplay; Steam Web API; Next.js + MongoDB.
  Kiro usage: Not described on the page.
  Built with: mongodb, nextjs, node.js, steamwebapi, tailwind, vercel.
- **Intelligent Meeting Assistant** — "transcribes speech in real-time, detects action items, and generates decision-focused summaries — all built with Kiro AI." (https://devpost.com/software/dasd-209jen)
  What it does: Browser speech recognition over WebSockets to an Express/TypeScript backend that extracts action items and decisions.
  Kiro usage: "Spec-driven development: Kiro generated the entire architecture from specifications. Agent hooks: Automated workflows for testing and deployment".
  Built with: ai, browser, kiro, node.js, speech-recognition, typescript, websockets.
- **Topicowl** — "Your AI Content Marketing Co-Founder." (https://devpost.com/software/content-machine-b1qvad)
  What it does: Autonomous multi-phase content-marketing agents for founders; Next.js, Drizzle, Clerk, Gemini via AI SDK.
  Kiro usage: "basically had conversations about what I wanted instead of spending hours on coding and styling UI components... Kiro generated 40k+ lines of production code from specs. The agent hooks took care of" routine work.
  Built with: ai, aisdk, clerk, drizzle, gemini, kiro, nextjs, vercel.
- **Git sensei** — "Your AI guardian for Git. Translate plain English into safe, context-aware commands" (https://devpost.com/software/git-sensei)
  What it does: Typer CLI layer over Git that intercepts dangerous commands and translates natural language into safe ones.
  Kiro usage: "a powerful hybrid development strategy... Spec-to-Code for the Foundation: For the critical core of the application—the safety features, command execution, and overall architecture—we couldn't improvise"; vibe coding for the rest.
  Built with: git, github, openai, pip, python, typer.
- **Forkscout - AI-Powered GitHub Fork Analysis Tool** — "discovers valuable features across thousands of forks in minutes" (https://devpost.com/software/forklift-ai-powered-github-fork-analysis-tool)
  What it does: Catalogs all public forks of a repo, filters for meaningful divergence, AI-summarizes valuable features for maintainers; Python asyncio/httpx/rich.
  Kiro usage: "Created 21 comprehensive specifications defining every aspect of the system. Developed 150+ detailed tasks with complete requirements traceability. Used EARS format requirements ensuring clarity and testability".
  Built with: asyncio, black, httpx, kiro, kiro.dev, pydantic, python, rich, ruff.
- **Glitch Dimension - Broken Reality** — "A fast, 2D platformer game where shifting dimensions/worlds, tough bosses, and hidden secrets collide" (https://devpost.com/software/glitch-dimension)
  What it does: Godot platformer with dimension shifting, coyote time, jump buffering, bosses, object pooling and save management.
  Kiro usage: "Spec mode: planned the overall structure (movement, enemies, levels, checkpoints). Vibe mode: quickly prototyped mechanics... Hooks: kept the repo clean by auto-removing test scenes."
  Built with: github, godot, kiro, vercel.
- **AI Math Tutor** — "AI + symbolic-math platform delivering step-by-step solutions, interactive lessons, and personalized instruction" (https://devpost.com/software/ai-math-tutor-8ihuok)
  What it does: SymPy/NumPy math engine, Go gRPC/WebSocket gateway, React UI, Flutter mobile, Kubernetes; quizzes with hints, plots, progress tracking.
  Kiro usage: "Spec-driven from day one: Requirements, design, and task breakdowns guided the build; 13 phases and 40+ tasks."
  Built with: fastapi, flutter, go, grpc, jwt, kubernetes, matplotlib, sympy, react.
- **LusiLearnAI** — "AI-enhanced educational platform for personalized learning experiences across K-12, high school, college, and professional development." (https://devpost.com/software/lusilearn-ai)
  What it does: Microservice platform (Next.js 14, Express gateway, Postgres, Socket.io, Jest/Playwright) delivering "the right content at the right time".
  Kiro usage: Not described on the page (architecture-only write-up).
  Built with: next.js-14, express, postgresql, docker, elasticsearch, socket.io.
- **JurisGuide** — "Simplifying Legal Guidance, Anytime, Anywhere and for Anyone." (https://devpost.com/software/jurisguide)
  What it does: AI legal guidance and mediation platform with sign-up/login; Supabase + Node.
  Kiro usage: "We relied entirely on Kiro, an AI IDE, to bring our project to life. We started by giving Kiro the complete idea of our project. Kiro then automatically divided the project into smaller tasks and generated code for each".
  Built with: html, kiro, node.js, sql, supabase.
- **Neural Network Adventure RPG** — "An innovative RPG where players join Alex and their AI companion Tensor on a quest, mastering neural networks step by step" (https://devpost.com/software/neural-network-adventure-rpg)
  What it does: Pygame RPG with 6 progressive levels (neurons, weights, bias, activations, perceptrons) and interactive parameter visualizations; pytest-covered, PyInstaller builds.
  Kiro usage: Not described on the page.
  Built with: git, kiro, macos, matplotlib, numpy, pygame, pygame-gui, pyinstaller, pytest.
- **PersonaPrep** — "AI-Powered Personality Coach that helps you practice conversations, overcome social barriers, and build confidence" (https://devpost.com/software/personaprep)
  What it does: Scenario-based conversation practice (interviews, new school, new company) with Gemini; Spring Boot + React + MongoDB.
  Kiro usage: "leveraging Spec Mode for structured code generation and Steering Docs to align behavior with coaching goals".
  Built with: gemini, kiro, mongodb, springboot.
- **AI-Tutor-AI-Learning-Companion** — "An AI Tutor built from scratch to make learning smarter, interactive, and accessible." (https://devpost.com/software/ai-tutor-ai-learning-companion)
  What it does: Pure-frontend demo with mock AI responses explaining code concepts; Tailwind dark mode.
  Kiro usage: "AI: Kiro AI"; "We also thank Kiro AI developers for providing such a useful tool".
  Built with: ai, css, github, html, javascript, kiro, mock, svg, tailwind.
- **Rapid Report** — "Report emergencies instantly and securely with Rapid Report." (https://devpost.com/software/hulluuu)
  What it does: Real-time emergency reporting with images, location fallbacks, anonymity, tracking; React + Express + MongoDB, JWT.
  Kiro usage: Not described on the page.
  Built with: axios, express.js, jwt, mongodb, node.js, react, shadcn, tailwind, typescript, zustand.
- **WordPress Static Site Guardian** — "Secure your static WordPress sites with enterprise-grade CloudFront signed cookies, seamless Cognito authentication" (https://devpost.com/software/wordpress-static-site-guardian)
  What it does: One-command CloudFormation stack: static WP export in S3 behind CloudFront, path protection via signed cookies, API Gateway + Lambda cookie issuer, KMS/SSM secrets.
  Kiro usage: "The project began with a simple initial prompt for Kiro: generate a CloudFormation stack that can protect static WordPress exports... Later, I used Kiro's specification capabilities to generate structured documents — requirements, design" and tasks.
  Built with: api-gateway, cloudformation, cloudfront, javascript, kms, lambda, python, s3, ssm.
- **SkillMentor AI** — "An AI-powered platform for personalized tutorials, smooth onboarding, skill resources, and user profiles" (https://devpost.com/software/skillmentor-ai-buoewv)
  What it does: PWA with Gemini 1.5 Flash tutorials and onboarding flows; Next.js 14 + Supabase + Zustand.
  Kiro usage: "Google Gemini 1.5 Flash, integrated through Kiro for AI tutorials and onboarding flows".
  Built with: gemini, github, next.js, shadcn/ui, supabase, tailwindcss, vercel, zod, zustand.
- **inventory tracker** — "managing stock effortlessly" (https://devpost.com/software/inventory-tracker-qbs9jk)
  What it does: Basic Node/SQLite inventory app.
  Kiro usage: "vibe coded it, prompt after prompt. it was up and running locally after a few prompts".
  Built with: css, html, javascript, node.js, sqlite.
- **AI-Powered Exam Paper Evaluator with Intelligent Feedback** — "handwritten O-level/A-level/IELTS exam paper evaluator that delivers grades and intelligent feedback in minutes" (https://devpost.com/software/ai-powered-exam-paper-evaluator-question-paper-generation)
  What it does: Gemini grades handwritten exam papers and generates question papers; Supabase + Netlify; university R&D lab project, MIT licensed.
  Kiro usage: "We built it with the assistance of Kiro"; no feature detail.
  Built with: eslint, framermotion, gemini, html2canvas, jspdf, kiro, netlify, supabase.
- **SkillVerse: AI Mentorship & Blockchain Credentials for Devs** — "Unfakeable proof of coding skills. Get instant AI feedback, earn real NFT skill badges" (https://devpost.com/software/kiroverse-ai-mentorship-blockchain-credentials-for-devs)
  What it does: AI "code dojo" that awards ERC-721 skill badges; Firebase + Genkit + Gemini; judges can toggle demo/production modes.
  Kiro usage: "Using Kiro's spec-driven development and agentic automation... see our full .kiro spec/hooks showcase."
  Built with: erc-721, ethers.js, etherscan, firebase-firestore, firebaseauth, gemini, google-genkit.
- **Aivio** — "From image to video—AI makes your ideas move." (https://devpost.com/software/zeebra-ai)
  What it does: Generate images (Hugging Face), turn them into videos with transitions, captions and AI narration, export in social aspect ratios.
  Kiro usage: "Coding style was inspired by the Kiro vibe—fast, clean"; nothing concrete.
  Built with: api, kiro, nextjs, typescript, vercel.
- **AI Commit Buddy** — "An intelligent CLI tool that automates commit message generation" (https://devpost.com/software/kiro-commit-buddy)
  What it does: Python CLI that reads git diffs and writes commit messages with Groq Llama.
  Kiro usage: "Kiro's spec system taught me to define requirements, design first, and break features into smaller tasks."
  Built with: groq, markdown, python.
- **RampForgeAI** — "Turn weeks of developer onboarding into hours. RampForgeAI intelligently transfers project knowledge from departing devs to new hires." (https://devpost.com/software/rampforgeai)
  What it does: FastAPI/LLM tool that extracts project knowledge for onboarding; built in a timed 6-hour sprint.
  Kiro usage: "Starting with Kiro's spec generation changed everything... a complete roadmap with clear requirements, design patterns, and implementation tasks. This eliminated scope creep and made the 6-hour timeline achievable"; hour-by-hour log; "Kiro's agent steering ensuring consistent patterns and automated testing/documentation".
  Built with: agent, aidlc, fastapi, genai, github, javascript, kiro, llm, mcp, playwright.
- **Code Animator** — "creating animated presentations of code snippets with smooth animations" (https://devpost.com/software/code-animator)
  What it does: Paste code, pick lines per slide, choose timing/animation, export for social/tutorials.
  Kiro usage: "I didn't write a single line of code myself. I used the Kiro IDE to build the entire project. My process was more like a project manager... It designed the architecture, set up the project, created tasks, and wrote all the code."
  Built with: kiro, nextjs.
- **Online Ludo Game for Multiplayer** — "Ludo is very famous game in world which is played by minimum 2 or max 4 player." (https://devpost.com/software/online-ludo-game-for-multiplayer)
  What it does: Flask + Socket.IO Ludo with shareable game IDs, up to 4 players.
  Kiro usage: Not described on the page.
  Built with: python-flask, socket.io.
- **NexaFlow** — "Real-time weather + navigation assistant, built for everyday travel" (https://devpost.com/software/nexaflow)
  What it does: Weather forecasting + navigation with text and voice I/O; Next.js + WeatherAPI.
  Kiro usage: "Kiro AI was used to generate much of the base code through structured prompts and specs. Weather Assistant was implemented using Kiro's spec-to-code approach".
  Built with: javascript, kiro, nextjs, tailwindcss, typescript, weatherapi.
- **MindCoach** — "personalized lessons that save time by skipping known topics... Pay per subject" (https://devpost.com/software/mindcoach-y1eohb)
  What it does: Survey-based skill assessment, 10 tailored markdown lessons per subject, pay-per-subject; React + Flask/SQLite.
  Kiro usage: "Using Kiro's Vibe mode, I brainstormed the concept, then used Spec mode to define requirements... Kiro's code generation created the survey UI, and hooks automated folder setup."
  Built with: ai, flask, kiro, python, react, tailwind.
- **Guitar Tuner** — "Real-time guitar tuner web app built with AWS Kiro's AI assistance." (https://devpost.com/software/guitar-tuner-84d3n0)
  What it does: Ad-free browser tuner using mic input and frequency detection.
  Kiro usage: "Kiro helped me structure clear technical specifications: Audio input capture and processing requirements, Frequency detection accuracy thresholds, Visual feedback and UI responsiveness specs, Browser compatibility requirements".
  Built with: github, javascript, kiro.
- **Image Crawler** — "ethically automates bulk image discovery, respecting robots.txt" (https://devpost.com/software/image-crawler)
  What it does: Node/Express + Cheerio crawler that collects site images (robots.txt/nofollow aware), builds collages, bulk download.
  Kiro usage: Section placeholders only ("Step-by-step Kiro development workflow").
  Built with: axios, cheerio, material-ui, node.js/express, typescript.
- **EcoSpire** — "addresses the biggest challenge facing all 7 billion people on Earth: environmental collapse and climate change." (https://devpost.com/software/ecospire-gna60h)
  What it does: 17 browser-based environmental tools (AquaLens water-strip CV, biodiversity via GBIF, CO2 Signal API, Biopython...).
  Kiro usage: "70% of the codebase (10,500+ lines) was generated using Kiro's AI assistance, including complex computer vision pipelines"; spec-driven start.
  Built with: biopython, canvas-api, co2-signal-api, express.js, gbif-api, node.js.
- **TaskBuddy** — "Your AI-Enhanced Task Manager with Smart Hooks powered by Kiro" (https://devpost.com/software/taskbuddy-ezq3f5)
  What it does: Flask task manager with file uploads and custom backgrounds.
  Kiro usage: "comprehensive Kiro hook integration for task lifecycle management, data validation, error handling, and performance monitoring".
  Built with: flask, gunicorn, jinja, javascript, sqlite.
- **StrangEars** — "An anonymous platform connecting people who need to vent with empathetic listeners." (https://devpost.com/software/strangears)
  What it does: Anonymous one-on-one venting chats matched to volunteer listeners; React + Socket.IO + Redis.
  Kiro usage: Not described on the page.
  Built with: express.js, node.js, react, redis, render, socket.io, sql, tailwind, typescript, vercel.
- **KiraPilot - Navigate your day, powered by Kira AI** — "A beautifully designed, native-feeling productivity app with an intelligent AI companion" (https://devpost.com/software/kirapilot-navigate-your-day-powered-by-kira-ai)
  What it does: Tauri desktop app combining tasks, time tracking and an AI assistant that actually manipulates the data; HeroUI + SQLite.
  Kiro usage: Not described on the page.
  Built with: heroui, kiro, react, sqlite, tauri, zod.
- **RWA Yield Optimizer - AI-Powered DeFi Investment Platform** — "analyzes RWA protocols using multi-model predictions and real-time data to optimize DeFi investment portfolios" (https://devpost.com/software/rwa-yield-optimizer-ai-powered-defi-investment-platform)
  What it does: Per tagline only; the project page has no description body or built-with list.
  Kiro usage: Not available.
  Built with: (none listed).
- **Modern Full-Stack Boilerplate with AI Search & Deno Backend** — "boilerplate featuring AI-powered semantic search, Redis vector storage and automated development workflows" (https://devpost.com/software/modern-full-stack-boilerplate-with-ai-search-deno-backend)
  What it does: React + Deno template with semantic search over Redis vectors.
  Kiro usage: "built using a spec-driven development approach with extensive Kiro AI assistance".
  Built with: kiro.
- **QuickPick AI** — "your personal smart shopping assistant - just tell it what you need and it returns AI-curated product picks in seconds." (https://devpost.com/software/blitz-purchase)
  What it does: Natural-language product search (e.g. "Laptop under ₹60,000 with good battery life") with Gemini; FastAPI on AWS Lambda, Auth0, guest fingerprinting.
  Kiro usage: "KIRO.dev generated my MVP specs after a few idea prompts".
  Built with: amazon-web-services, auth0, fastapi, gemini, kiro, postgresql, react, tailwind.
- **Redis AI Vector Search Boilerplate** — "semantic search with Redis vector similarity and Deno serverless backend" (https://devpost.com/software/redis-ai-vector-search-boilerplate)
  What it does: Same author family as above: Google GenAI embeddings, cosine similarity in Redis, Deno Deploy / Cloudflare Pages.
  Kiro usage: "Built using spec-driven development with Kiro AI".
  Built with: kiro.
- **BuddyMate** — "Everyday Companion to Live Confidently and Feel Connected" (https://devpost.com/software/buddymate)
  What it does: React Native health companion for seniors living alone: medications, family connection, wellness; AWS CloudFront.
  Kiro usage: "Phase 1: Starting with Kiro... Rapidly prototype the initial concept, generate foundational code for React Native components... Phase 2: Transitioning" to other tools.
  Built with: amazon-web-services, asyncstorage, cloudfront, react-native.
- **CloudFlare-Deno Boilerplate** — "Modern React+Deno boilerplate with automated CI/CD, edge deployment to Cloudflare Pages & Deno Deploy, shadcn/ui" (https://devpost.com/software/cloudflare-deno-boilerplate)
  What it does: React 19 + Deno 2 template with endpoint auto-detection and CI/CD.
  Kiro usage: Not detailed beyond the kiro tag (same author as the two boilerplates above).
  Built with: kiro.
- **WorryBox** — "A compassionate social platform providing a safe place to store your worries and get them out of your head." (https://devpost.com/software/worrybox)
  What it does: Share worries anonymously/publicly, see how many share them, get tailored tips, track emotional journey; Express + rate limiting.
  Kiro usage: "As a seasoned and experienced developer... I wanted to experiment and see just how far Kiro could go. I gave it full control and tried not to interfere. I began by describing the platform I have considered building for many years... I let Kiro build".
  Built with: axios, bcryptjs, express, express-rate-limit, date-fns.
- **React Kiro Starter - Modern Full-Stack Template** — "Production-ready React template with Vite, TypeScript, Supabase, and shadcn/ui" (https://devpost.com/software/react-kiro-starter-modern-full-stack-template)
  What it does: React 19 + Vite + Supabase starter with error handling and tests.
  Kiro usage: Not detailed; roadmap mentions "AI-powered code generation and documentation features using the Kiro platform".
  Built with: kiro.
- **TutorBot** — "Your AI-Powered Study Coach. Instantly turn any topic into personalized lessons, quizzes, flashcards, and summaries" (https://devpost.com/software/tutorbot-nh5q1l)
  What it does: Next.js 14 app generating lessons, quizzes, flashcards and PDF summaries with GPT-3.5 / Groq.
  Kiro usage: "Kiro was core to development: .kiro/specs/ to define" features; "Kiro's spec-driven AI development gave us the perfect base".
  Built with: groqcloud, kiro, next.js-api-routes, pdf-lib, prismjs, react, tailwind, typescript.

## Synthesis

Counts below come from a regex pass over all 94 project pages (full description text) plus manual reading of the top 19 prize winners.

- **The top 3 were practical, unglamorous products with a clear buyer, not AI showpieces.** 1st: a self-hosted Laravel file-intake service (Upload Drive-In); 2nd: a purchase-decision scorer (Denarii); 3rd: a litter-scanning gamified cleanup app (cleanclik). None is a developer tool; two have obvious non-technical users.
- **Category winners were all "real problem" apps:** healthcare burnout prediction (Productivity), personalized kids' storybooks (Games), satellite-data space education (Education), browser-side ML for scientists (Wildcard). Judges rewarded a domain story over tech novelty.
- **The first-place Kiro write-up was short and honest, not quantified.** Upload Drive-In gives no spec/hook counts; it says "It took several weeks of work with Kiro. It would have taken many months without Kiro" and even admits a mistake ("I should have trashed that version entirely"). Denarii (2nd) is more structured (spec mode, EARS stories, one hook) but still brief. Length did not correlate with placing: top-19 pages average ~4.9k characters, same as the overall average.
- **"Most Innovative Use of Kiro" went to varied-stack projects rather than the most detailed write-ups:** a Flutter GPU roguelike ("Since the spec is the most important thing in Kiro, we used Claude Opus 4"), a Web3 Pixi.js game using "Vibe, Spec, Steering files, and ready-made MCP servers", a SwiftUI crypto app (no Kiro detail on the page), a Firebase journaling PWA (no Kiro detail), and a Unity package with YAML specs and hooks. Breadth of Kiro features and unusual targets (Swift, Unity, Flutter GPU) seem to have mattered more than counts.
- **Feature mention frequency across all 94 pages:** specs/spec-driven 54, hooks 27, vibe 26, steering 20, MCP 9, EARS 4, property-based testing 0; 77 of 94 mention Kiro at all. Specs dominate; steering and MCP are far less common than at Kiroween (PBT did not exist yet, so nobody mentions it).
- **The best-documented Kiro usage is in the Bonus Blog tier, not the top.** GitGovernance ("10 steering files... 17 critical components, a trio of requirements.md, design.md, and tasks.md"), Forkscout ("21 comprehensive specifications... 150+ detailed tasks... EARS format"), Refbase ("5 agent hooks... a massive 27-task implementation" plan for its MCP server), Call Summary AI ("10 major functional areas... 40+ specific implementation tasks" plus a "Change Request Tracker" hook), 2Truths-1Lie ("over 70% of our foundational code... 3x" velocity), EcoSpire ("70% of the codebase (10,500+ lines)"), Topicowl ("40k+ lines of production code from specs").
- **Hooks that won mention tend to be dev-hygiene automations:** auto-update tests/README on model edits (Denarii), auto-commit (ListGenie, cotg-cli), architecture/security review after each file edit (Refbase), remove test scenes (Glitch Dimension), docs generation (WSIC, NetCraft). Same pattern as Kiroween.
- **Spec + vibe hybrid is the recurring recipe:** Git sensei ("Spec-to-Code for the Foundation... we couldn't improvise" then vibe), Glitch Dimension (spec for structure, vibe for prototyping), MindCoach (vibe to brainstorm, spec to define), NetCraft (vibes for skeleton, specs for features). WSIC: "Vibe Mode – My most heavily used feature... overages on the Pro plan".
- **Roughly 42 of 94 pages talk about production, beta, deployed or real users**, and 37 read as solo builds. Several winners are already-live products with domains (Upload Drive-In, LiverTracker.com, Prankix-style sites, Topicowl, ai-protege-style URLs), and three winners are reusable boilerplates by one author (Deno/Redis/Cloudflare templates).
- **Candor about friction appears even among winners:** HackerDen ("I had to restart the project multiple times"), Needu ("learning curve was steep"), BuddyMate (transitioned away from Kiro in phase 2), Upload Drive-In (should have let Kiro rewrite from scratch). Judges did not punish this.
- **Developer tooling was the single biggest cluster among blog winners** (commit assistants x3, MCP servers x2, git safety, fork analysis, boilerplates x4, VS Code extension, IDE-settings migration) but none of these reached the top 3; they clustered in Influencer and Blog tiers.
- **Stacks:** Next.js/React + Tailwind in roughly half; Flutter in 4 of the top 19 (including 3rd place and an Innovative winner); Supabase and Firebase are the default backends; Gemini is the most-cited model API, then Claude/Anthropic, OpenAI, Groq/Llama, Ollama; AWS services appear in only ~9 of 94 despite the AWS sponsorship.
- **Public data/APIs used:** NASA/ESA/ISRO satellite feeds (BlueandCosmos), GBIF/CO2 Signal (EcoSpire), Steam Web API (DotaGPT), Etsy API (ListGenie), Google Photos (Pictia), GitHub API (Forkscout, GitDone, gitcom), PyPI (PyPI MCP), WeatherAPI (NexaFlow). No large datasets; mostly live APIs.
- **Video/demo cues (34 pages mention a video or demo):** SpamRescue-style "UI changed after the video" notes do not appear here, but several entries address judges directly (DoraCodeLens packaging note, SkillVerse demo/production toggle, Melio "Kiro Integration Verification" link to the repo).
- **Buzzword-heavy write-ups still won lower tiers** (NeonQuest's "quantum lighting" and "biometric response", AI Interviewer's "revolutionary"), so judging was not purely on write-up quality; but the top 3 all have plain, concrete language.

## Delta vs Kiroween 2025

What the two winner sets have in common (what judges reward independent of the Halloween theme):

- **Real problem + real users beats novelty at the top.** Kiroween: fax for seniors, Bluesky on flip phones, gesture-control template, design-to-code platform. Code with Kiro: self-hosted file intake, purchase scoring, litter cleanup, burnout prediction, kids' storybooks. In both, the 1st-place project is a developer-facing or business-facing tool that already works end-to-end.
- **Specs are table stakes in both** (47/62 and 54/94 mention them). The differentiators judges evidently liked are the next layer: hooks that do something concrete (docs/tests sync, auto-commit, review-after-edit), steering files that encode house style, and, where present, MCP servers. Steering (32 vs 20) and MCP (20 vs 9) were far more common at Kiroween, suggesting the community learned to showcase more features over time.
- **Quantified Kiro evidence is common but not decisive.** Both events have winners with ".kiro tree shown for judging" write-ups (MairuCLI, GitGovernance, Forkscout, Zombie Blaster), yet both 1st-place winners (InteractionKit, Upload Drive-In) are relatively light on numbers; InteractionKit has a feature table, Upload Drive-In has a few honest sentences. A working product plus a credible story outranks a long Kiro essay.
- **Honesty is safe.** Both sets contain winners who state Kiro's limits (rumorNet "far better at the Frontend", Upload Drive-In's regret, HackerDen's restarts).
- **Spec + vibe hybrid is the dominant workflow in both:** spec for architecture and contracts, vibe for creative or fuzzy parts.
- **Solo and duo builders win regularly in both**, and reusable templates/skeletons get rewarded (InteractionKit, CAPS, Agent Skeleton at Kiroween; Deno/Redis/Cloudflare boilerplates, React Kiro Starter, NetCraft, solobase at Code with Kiro).
- **UI polish was a multiplier, not the prize.** Kiroween's costume-contest entries and Code with Kiro's prettiest dashboards (KiraPilot, Mirae's glass UI) landed in category or blog tiers unless paired with a real mechanic or audience.
- **Where they differ:** Kiroween winners (a later event) mention property-based testing (13 vs 0), MCP and steering far more, and have longer write-ups (~7.9k vs ~4.9k chars); Code with Kiro winners skew to mobile (Flutter/React Native) and to developer-tooling in the blog tier. Theme-specific creativity (horror UI, resurrected tech) only mattered at Kiroween; the shared signal is a shipped product with a clear user and specific, verifiable Kiro artefacts in the repo.
