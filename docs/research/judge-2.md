# Judge research 2

Compiled Dec 3, 2026. Every web source below was fetched on Dec 3, 2026 unless the entry says otherwise. PDFs were downloaded to a temporary folder outside the repository and read with `pdftotext`. Quotes are copied from the source text. Where the source itself contains a typo, the quote keeps it.

## (a) What made past winners win

Inputs read:

- `C:\Hackathons\Kiroween 2026\winner-patterns.md` (winner patterns v2, 23 patterns, built from 42 decided entries as of Nov 13, 2026).
- `C:\Hackathons\Kiroween 2026\winner_patterns.md` (the earlier 12-pattern prompt plus patterns 13 to 22).
- `C:\Hackathons\Kiroween 2026\past_winners_2025.md` (Kiroween 2025, 62 winners, gathered Oct 30, 2026 from the Devpost gallery).
- `C:\Hackathons\Kiroween 2026\past_winners_code_with_kiro_2025.md` (Code with Kiro 2025, 94 winners, gathered Oct 30, 2026 from https://kiro.devpost.com/project-gallery).

Devpost could not be fetched in this session. https://kiroween.devpost.com/project-gallery, https://kiroween-2025.devpost.com/project-gallery, https://kiro.devpost.com/project-gallery, https://codewithkiro.devpost.com/ and https://devpost.com/software/kiro-interactionkit all returned HTTP 403 to the fetch tool, to PowerShell with a browser user agent, and to a Playwright browser (a Cloudflare "Just a moment..." page). So the Devpost project URLs below come from the local notes gathered Oct 30, 2026, not from a fetch today. The one winner page fetched today is the InteractionKit GitHub repository, https://github.com/Harpita-P/Kiro-InteractionKit, whose title reads "Winner of the Kiroween 2025 Grand Prize."

Patterns, with the projects behind them:

1. The top Kiroween 2025 prizes went to working tools, not themed toys. 1st InteractionKit (https://devpost.com/software/kiro-interactionkit), 2nd UnitSet (https://devpost.com/software/unitset), 3rd SpookBnB (https://devpost.com/software/spookbnb-when-dark-mode-gets-truly-dark). Source: `past_winners_2025.md`, Synthesis. Applies to Unghost: yes, it is a tool a stranger can use.
2. Something real happens at the far end. Faxi (https://devpost.com/software/faxi-16iecy) takes a real fax and acts on it; BlueKai (https://devpost.com/software/bluekai-bluesky-on-a-flip-phone) runs on real KaiOS phones. The notes count about 9 of the top 14 Kiroween 2025 winners as doing "something real". Applies: yes. The "Check a real NPI" box sends a real NPI to the federal registry through one Lambda (README, section "Check a real NPI on the page").
3. Social impact framing beat spookiness for category prizes. Faxi (seniors left behind digitally) won Best Resurrection and an Influencer Judges' Choice; rumorNet (https://devpost.com/software/rumornet) won Best Frankenstein on misinformation. Applies: yes. Ghost networks are a consumer harm with official reports behind them (section b).
4. The Kiro write-up was treated as a judged section, with counts. UnitSet "over 21 detailed Kiro Specs"; Faxi "16+ specifications" and "4 agent hooks" and two custom MCP servers; InteractionKit "three custom hooks" and "Seventeen gestures". The GitHub README fetched today confirms InteractionKit ships "3 Hooks in .kiro/hooks/", steering docs and a Context7 MCP connection. Applies: yes. Unghost has specs with numbered properties, hooks and agents in `.kiro/`.
5. Hooks that do a concrete job read better than generic ones. InteractionKit's hooks wire a new gesture into the controller; Faxi's hooks sync docs and translations. Applies: yes. Name what `pbt-failure-to-evidence` and `phi-pii-linter` actually caught.
6. Property-based testing claims that caught real bugs were a credibility move at Kiroween 2025 (13 of 62 pages, per the notes), and none at Code with Kiro 2025. Applies: yes, Unghost's property ids (P1.x, P2.x) and `.kiro/EVIDENCE.md` lines are this pattern.
7. Specs plus vibe coding together was the common recipe (SpookBnB, rumorNet). rumorNet said plainly that Kiro "was far better at the Frontend than the Backend" and still won. Applies: candor about plumbing is safe; candor against the core claim is not (`winner-patterns.md`, Pattern 18).
8. Code with Kiro 2025's top three were plain products with a clear user: Upload Drive-In (https://devpost.com/software/upload-drive-in), Denarii (https://devpost.com/software/denarii), cleanclik (https://devpost.com/software/trashypal). The 1st place Kiro write-up was short and honest. Applies: a plain first line about a person beats an inventory.
9. A live URL plus a repository with `.kiro/` visible was the norm among top entries (`past_winners_2025.md`, "Video/demo style"). Applies: yes, https://usv240.github.io/unghost/ and the repository.
10. Line one is a person and what they lose, and one real run gives the headline number in the user's units (`winner-patterns.md`, Patterns 11 and 15). Applies: partly. Unghost's real run on a live NPI exists, but the headline harm numbers are from official studies, not from Unghost's own run. Say which is which.
11. Refusal wins only after the deed and as a count (`winner-patterns.md`, Pattern 17). Applies: show a Ghost verdict first; "will not guess an NPI" belongs after it, as a measured behaviour.
12. One entry per hackathon (`winner-patterns.md`, Pattern 1: 19 single entries won 4 times, 13 entries in events with 4 or 5 entries won once). Applies: keep Unghost as the only entry.

## (b) Harm facts (official sources only)

### US Senate Finance Committee, May 3, 2023

Source: "Majority Study Findings: Medicare Advantage Plan Directories Haunted by Ghost Networks", Senate Committee on Finance, May 03, 2023. PDF: https://www.finance.senate.gov/wp-content/uploads/media/doc/050323%20Ghost%20Network%20Hearing%20-%20Secret%20Shopper%20Study%20Report.pdf. Press release: https://www.finance.senate.gov/chairmans-news/wyden-calls-for-action-to-get-rid-of-ghost-networks-releases-secret-shopper-study. Both fetched Dec 3, 2026.

- 120 calls, 12 Medicare Advantage plans, 6 states. Quote: "Staff reviewed directories from 12 different plans in a total of 6 states, calling 10 systematically selected providers from each plan, for a total of 120 calls."
- 33 percent dead ends. Quote: "Of the total 120 provider listings contacted by phone, 33% were inaccurate, non-working numbers, or unreturned calls."
- 18 percent got an appointment. Quote: "Staff could only make appointments 18% of the time." The findings give the count: "Staff could only make appointments if the provider was in-network and accepting new patients for 22 (18%) of the listings (Figure 1)."
- Two in ten. Quote: "In other words, for every 10 calls where staff attempted to make an appointment to a listed, in-network mental health provider, only two calls resulted in an possible appointment."
- More than 80 percent ghosts. Quote: "More than 80% of the listed, in-network, mental health providers staff attempted to contact were therefore "ghosts," as they were either unreachable, not accepting new patients, or not in-network."
- Range by state. Quote: "Appointment rates varied by plan and state, ranging from 0% in Oregon to 50% in Colorado."
- Wrong entity at the end of the line. Quote: "Using one plan's directory, mental health specialists listings led staff to a high school student health center, the nursing station at an in-patient psychiatric facility, and a nonprofit organization that manages logistics for peer support groups."
- Limit: a small secret shopper sample in Medicare Advantage only. The report calls it "a brief secret shopper study".

### HHS Office of Inspector General, October 2025, OEI-02-23-00540

Source: "Many Medicare Advantage and Medicaid Managed Care Plans Have Limited Behavioral Health Provider Networks and Inactive Providers", Data Brief, October 2025, OEI-02-23-00540. Page: https://oig.hhs.gov/reports/all/2025/many-medicare-advantage-and-medicaid-managed-care-plans-have-limited-behavioral-health-provider-networks-and-inactive-providers/. PDF: https://oig.hhs.gov/documents/evaluation/11233/OEI-02-23-00540.pdf. Both fetched Dec 3, 2026.

- Scope. Quote: "We focused this review on four Medicare Advantage and two Medicaid managed care plans from 10 selected counties, for a total of 60 plans."
- 55 percent inactive on average in Medicare Advantage. Quote: "On average, in Medicare Advantage, 55 percent of behavioral health providers listed in plans' networks did not provide a single service to enrollees in 2023."
- 28 percent in Medicaid. Quote: "In Medicaid, an average of 28 percent of providers listed in plans' networks did not provide any services to enrollees."
- 3 of 356. Quote: "In one Medicare Advantage plan, only 3 out of 356 network providers actually provided a service to an enrollee from that plan; all of the remaining 353 providers listed in the plan's directory were inactive."
- 18 plans over 60 percent. Quote: "In 18 Medicare Advantage plans and 1 Medicaid plan, more than 60 percent of providers listed in their networks did not provide a single service to enrollees."
- 72 percent should not have been listed. Quote: "On the basis of these providers' responses, we found that 72 percent of the inactive providers should not have been listed as network providers in the plan directories."
- The main reason is the one an address check can partly see. Quote: "Most often, these providers should not have been listed because they no longer worked at any of the locations listed by the plan."
- Update rule. Quote: "In general, plans are required to update their network lists quarterly or within 30 days after being notified of a change."
- Enrollment. Quote: "In 2024, 32.8 million people, or more than half of all Medicare enrollees, were enrolled in a Medicare Advantage plan."
- Status today. The report page lists all three recommendations to CMS as "Open Unimplemented", with update dates of 03/04/2027, 03/12/2027 and 08/05/2027.

### HHS Office of Inspector General, 2025, behavioral health availability

Source: "Availability of Surveyed Behavioral Health Providers to Treat New Patients Enrolled in Medicare and Medicaid", https://oig.hhs.gov/reports/all/2025/availability-of-surveyed-behavioral-health-providers-to-treat-new-patients-enrolled-in-medicare-and-medicaid/, fetched Dec 3, 2026. The fetched text does not show a day and month; the URL and the October 2025 data brief place it in 2025.

- Quote: "Forty-five percent of surveyed behavioral health providers reported that they were not available to treat new patients enrolled in traditional Medicare, Medicare Advantage, and Medicaid managed care."
- Quote: "Among the behavioral health providers who were available to treat new patients enrolled in Medicare or Medicaid, about a quarter reported wait times of more than 30 days for an appointment."

### GAO, March 2022, GAO-22-104597

Source: "Mental Health Care: Access Challenges for Covered Consumers and Relevant Federal Efforts", https://www.gao.gov/products/gao-22-104597, fetched Dec 3, 2026 (the PDF at https://www.gao.gov/assets/gao-22-104597.pdf returned 403). The Senate report dates it March 2022.

- Quote: "Factors contributing to these challenges included low reimbursement rates for mental health services and inaccurate or out-of-date information on provider networks, according to stakeholders and research GAO reviewed."
- Quote: "Such challenges could cause consumers to face higher health care costs, delays in receiving care, or difficulties in finding a provider close to home."
- GAO gives no directory error rate of its own on that page.

### SAMHSA, 2025 NSDUH, released July 2026

Source: "Key Substance Use and Mental Health Indicators in the United States: Results from the 2025 National Survey on Drug Use and Health", HHS Publication No. PEP26-07-010, NSDUH Series H-61. PDF: https://www.samhsa.gov/data/sites/default/files/reports/rpt57150/2025-nsduh-annual-national-report.pdf, fetched Dec 3, 2026. The page footers read "July 2026". The HTML version at samhsa.gov returned 403.

- Adults with any mental illness. Quote: "In 2025, 20.6 percent of adults aged 18 or older (or 54.6 million people) had AMI in the past year."
- Share treated. Quote: "Among the 54.6 million adults aged 18 or older in 2025 with AMI in the past year (Figure 65), 50.9 percent (or 27.8 million people) received any of the types of mental health treatment in the past year that were described previously (Figure 85 and Table A.70B)."
- Not treated. Quote: "Of the 54.6 million adults aged 18 or older in 2025 who had AMI in the past year (Figure 65), slightly less than half (26.9 million people) did not receive mental health treatment in the past year (Table A.76A)."
- Reasons tied to finding a provider, among adults with AMI and a perceived unmet need: "not knowing how or where to get treatment (44.9 percent)" and "not finding a treatment program or a healthcare professional they wanted to go to (43.2 percent)". The report adds: "Percentages for additional reasons were not necessarily significantly different from one another. Therefore, ranking of these reasons should not be assumed."

### CMS, Marketplace 2026 open enrollment

Source: CMS press release, Mar 27, 2026, https://www.cms.gov/newsroom/press-releases/exchange-coverage-remains-near-record-high-23-1-million-enroll-2026-reflecting-continued-strength, fetched Dec 3, 2026.

- Quote: "During the 2026 Open Enrollment Period (OEP), 23.1 million consumers selected or were automatically re-enrolled in coverage through HealthCare.gov and State-Based Exchanges."

### Ranked: the single strongest figure for an ordinary person

1. Senate Finance, May 3, 2023: "Staff could only make appointments 18% of the time." Pair it with the report's own plain version: "for every 10 calls where staff attempted to make an appointment to a listed, in-network mental health provider, only two calls resulted in an possible appointment." It lands because anyone can picture making ten calls. Limit: 120 calls, Medicare Advantage only.
2. HHS OIG, October 2025: "In one Medicare Advantage plan, only 3 out of 356 network providers actually provided a service to an enrollee from that plan; all of the remaining 353 providers listed in the plan's directory were inactive." One concrete directory, nearly empty. Limit: the worst plan in a 60-plan sample.
3. HHS OIG, October 2025: "On average, in Medicare Advantage, 55 percent of behavioral health providers listed in plans' networks did not provide a single service to enrollees in 2023." More than half of the names, on average. It also states "inactive", which is closer to what records can see than a phone test.

### Ranked: how many people face this each year

1. SAMHSA 2025 NSDUH: 26.9 million adults with any mental illness did not receive mental health treatment in 2025 (quote above). It counts people with a need who went without care. It does not say how many of them used a directory.
2. CMS: 23.1 million Marketplace plan selections for 2026 (quote above). This is the population that 42 U.S.C. 300gg-115 covers in the individual market and that Unghost's audit mode is scoped to (ACA Marketplace issuers in the MR-PUF). For Medicare Advantage, OIG gives 32.8 million in 2024, but 300gg-115 does not cover Medicare Advantage (see section c).

### What one check saves

No official source fetched in this session gives a time, money or risk saving per directory check. The closest official text is a legal protection, not a measured saving: 42 U.S.C. 300gg-115(b)(1)(A) caps cost-sharing at the in-network amount when an enrollee relied on directory information (section c). GAO says inaccurate networks "could cause consumers to face higher health care costs", without a figure. Do not publish a "saves X dollars" or "saves X hours" claim.

## (c) Law to verify

uscode.house.gov could not be read: its `view.xhtml` section URLs returned HTTP 404 in this session and the home page is a script redirect. The text below is from the Government Publishing Office edition of the United States Code, 2024 Edition, fetched Dec 3, 2026. Law.cornell.edu answered HTTP 200 for all three sections as a mirror.

### 42 U.S.C. 300gg-115 (Public Health Service Act section 2799A-5)

URL: https://www.govinfo.gov/content/pkg/USCODE-2024-title42/html/USCODE-2024-title42-chap6A-subchapXXV-partD-sec300gg-115.htm (reached from https://www.govinfo.gov/link/uscode/42/300gg-115?link-type=html). Mirror: https://www.law.cornell.edu/uscode/text/42/300gg-115.

- Who it binds, (a)(1): "For plan years beginning on or after January 1, 2022, each group health plan and health insurance issuer offering group or individual health insurance coverage shall". It names group health plans and group or individual coverage. It does not name Medicare Advantage or Medicaid managed care, which the Senate and OIG studies examined.
- 90-day verification, (a)(2)(A): "(A) under which, not less frequently than once every 90 days, such plan or such issuer (as applicable) verifies and updates the provider directory information included on the database described in paragraph (4) of such plan or issuer of each health care provider and health care facility included in such database;"
- Removal, (a)(2)(B): "(B) that establishes a procedure for the removal of such a provider or facility with respect to which such plan or issuer has been unable to verify such information during a period specified by the plan or issuer; and"
- 2 business days, (a)(2)(C): "(C) that provides for the update of such database within 2 business days of such plan or issuer receiving from such a provider or facility information pursuant to section 300gg-139 of this title." (The source writes the section number with an en dash; it is shown here with a hyphen.)
- Response protocol, (a)(3)(A) and (B): "(A) responds to such individual as soon as practicable and in no case later than 1 business day after such call is received, through a written electronic or print (as requested by such individual) communication; and (B) retains such communication in such individual's file for at least 2 years following such response."
- Database, (a)(4): "(A) a list of each health care provider and health care facility with which such plan or such issuer has a direct or indirect contractual relationship for furnishing items and services under such plan or such coverage; and (B) provider directory information with respect to each such provider and facility."
- What counts as directory information, (a)(6): "the name, address, specialty, telephone number, and digital contact information of each health care provider or health care facility with which such plan or such issuer has a contractual relationship for furnishing items and services under such plan or such coverage."
- Cost-sharing protection, (b)(1)(A) and (B): "(A) shall not impose on such participant, beneficiary, or enrollee a cost-sharing amount for such item or service so furnished that is greater than the cost-sharing amount that would apply under such plan or coverage had such item or service been furnished by a participating provider; and (B) shall apply the deductible or out-of-pocket maximum, if any, that would apply if such services were furnished by a participating provider or a participating facility."
- When it applies, (b)(2)(A): "(A) The participant, beneficiary, or enrollee received through a database, provider directory, or response protocol described in subsection (a) information with respect to such item and service to be furnished and such information provided that the provider was a participating provider or facility was a participating facility, with respect to the plan for furnishing such item or service."
- (b)(2)(B) is the second route: the enrollee asked through the response protocol in (a)(3) and was told the provider was participating.
- Source note: "as added Pub. L. 116-260, div. BB, title I, ... Dec. 27, 2020, 134 Stat. 2878." (section symbol omitted).

### 29 U.S.C. 1185i (ERISA) and 26 U.S.C. 9820 (IRC)

Both fetched Dec 3, 2026 from GPO, 2024 Edition, with the same title "Protecting patients and improving the accuracy of provider directory information".

- 29 U.S.C. 1185i: https://www.govinfo.gov/content/pkg/USCODE-2024-title29/html/USCODE-2024-title29-chap18-subchapI-subtitleB-part7-subpartB-sec1185i.htm. (a)(2)(A): "(A) under which, not less frequently than once every 90 days, such plan or such issuer (as applicable) verifies and updates the provider directory information included on the database described in paragraph (4) of such p" (fetch excerpt ends there; the full paragraph matches the PHSA wording). (b)(1)(A): "shall not impose on such participant or beneficiary a cost-sharing amount for such item or service so furnished that is greater than the cost-sharing amount that would apply under such plan or" (excerpt). It covers group health plans and group coverage only.
- 26 U.S.C. 9820: https://www.govinfo.gov/content/pkg/USCODE-2024-title26/html/USCODE-2024-title26-subtitleK-chap100-subchapB-sec9820.htm. (a)(2)(A): "(A) under which, not less frequently than once every 90 days, such plan verifies and updates the provider directory information included on the database described in paragraph (4) of such plan or issuer of each health care provider and health care facility included in such database;" (b)(1)(A): "(A) shall not impose on such participant or beneficiary a cost-sharing amount for such item or service so furnished that is greater than the cost-sharing amount that would apply under such plan had such item or service been furnished by a participating provider; and"

### Where a consumer complains

- Federal: the No Surprises Help Desk, CMS. https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help, fetched Dec 3, 2026: "Call our Help Desk at 1-800-985-3059." The same page says it is open 7 days a week, weekdays 8:00 am to 8:00 pm Eastern Time and weekends 10:00 am to 6:00 pm Eastern Time (paraphrased; the source uses dashes), and "Help you submit a complaint against your provider or facility". Online complaint page: https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help/find-action-plan-your-medical-bill/call-no-surprises-help-desk/submit-complaint, fetched Dec 3, 2026: "Call the Help Desk at 1-800-985-3059 to get help submitting your complaint or to find out your next steps." It says the Help Desk can "Review your complaint to make sure your health insurance company, health care provider, or health care facility followed surprise billing rules." and "Refer your complaint to another applicable federal or state enforcement authority, if necessary." and that the online form resets "after 15 minutes of inactivity".
- State regulator, official federal route: https://www.healthcare.gov/how-can-i-get-consumer-help-if-i-have-insurance/, fetched Dec 3, 2026: "Find links to your state's Consumer Assistance Program. If your state doesn't have one, we provide contact information for your state's Department of Insurance, which may be able to answer your questions." HealthCare.gov keeps a page per state, for example https://www.healthcare.gov/ohio/ (search result text: "Contact your state department of insurance to get consumer help with a health insurance problem or question."; not fetched).
- Job-based plans, same HealthCare.gov page: "If you're covered by a job-based health plan, you can contact the Employee Benefits Security Administration, U.S. Department of Labor, at www.askebsa.dol.gov or 1-866-444-3272."
- NAIC: https://content.naic.org/consumer/how-to-file-complaint and https://content.naic.org/state-insurance-departments returned HTTP 403 in this session. See "Could not verify".

## (d) Best-in-class tools in this space

1. NPPES NPI Registry, CMS (https://npiregistry.cms.hhs.gov/search and the files page https://download.cms.gov/nppes/NPI_Files.html). The search page is a script app and returned no readable text to the fetch tool. The files page was fetched Dec 3, 2026 and lists the "Monthly NPI Deactivation File Version 2 (V.2)" (November 09, 2026, 2,630 KB) and four weekly incremental files. The interaction it does better than a single-page checker: searching when you have no NPI, by name and place, and returning the list of candidates. A judge who has a name from a directory but no number would go there first. The same page also states the limit any NPI check shares: "Please Note: Issuance of an NPI does not ensure or validate that the Health Care Provider is Licensed or Credentialed." Unghost's copy should repeat that limit in its own words.
2. Medicare Care Compare, CMS (https://www.medicare.gov/care-compare/). The tool itself is a script app; its program page https://www.cms.gov/medicare/quality/physician-compare-initiative was fetched Dec 3, 2026: "Medicare patients and caregivers can use the Medicare.gov compare tool to search for and compare clinicians and groups enrolled in Medicare." The interaction it does better: comparing several clinicians side by side on one profile format, including a telehealth indicator and facility affiliations. Its privacy design is worth copying: clinicians who work from home can suppress their street address, and "CMS maintains city, state, and zip code information so that doctors and clinicians can still be included in searches".
3. Psychology Today therapist directory (https://www.psychologytoday.com/us/therapists), fetched Dec 3, 2026. The page lets a visitor browse by state, by city and by concern ("Anxiety", "Depression", "Trauma and PTSD" and others). The interaction it does better: building a shortlist from what the person needs and where they live. Unghost starts from one listing the person already has. Whether its insurance filter works was not confirmed in this session.

## (e) Inventive feature candidates

Constraints honored by all three: no change to verdict, score or reason logic; nothing above the first screen, so the measured first screen (178,168 bytes at e03ed59, `docs/status.md`) does not grow, and the new code loads with `later.js`; no real NPI, name, address or phone in the repository, logs or build output (everything a user types stays in their browser or in a file they download); only the existing NPI forwarder Lambda is used, and only as it works today. Byte sizes are not estimated here because nothing was built.

1. The reliance record (300gg-115(b)(2)(A)). After any check, a "Save what the directory told me" button writes a plain-text file in the browser: today's date (from the injected clock), the plan name and listing fields the user typed, the Unghost result and its reasons word for word, the quoted text of (b)(1)(A) and (b)(2)(A), and the No Surprises Help Desk number. The page computes the file's SHA-256 with Web Crypto and prints it inside the file. Nothing is sent or stored. None of the tools in section d turns a directory lookup into a dated record that matches the exact clause that caps the bill. Raises Potential Impact (it targets the money protection in (b)(1)) and Innovation. Copy must follow `legal.md` and must not promise repricing.
2. Ask the plan in writing, with the clock. One button drafts the request the statute requires a plan to answer, citing (a)(3)(A), and shows the date by which a written answer is due (1 business day, weekends skipped; federal holidays only if a sourced list is added). Under it, one routing card picks the right door by plan type: job-based plan to EBSA (1-866-444-3272), individual or Marketplace plan to the state Consumer Assistance Program or Department of Insurance through HealthCare.gov, a surprise bill to the No Surprises Help Desk (1-800-985-3059). The written answer also opens the second route to the cost-sharing protection, (b)(2)(B). Raises Potential Impact (a next action for every verdict) and Design (one action per card, plain words).
3. "Why should I believe this reason?" Each reason on a card gets a small link that opens the spec requirement it implements (for example `02:3.2`), the property test that guards it (for example `P2.4`) and the CI run that last passed it. A build step generates the map from `design.md` and the property test names, as static JSON with no personal data. A judge sees Kiro's spec and property-test chain on the product itself, not only in the write-up. Raises Kiro implementation and Presentation.

## Could not verify

- Devpost galleries and project pages for Kiroween 2026, Kiroween 2025 and Code with Kiro 2025: every fetch returned HTTP 403 (Cloudflare). Winner names, prizes and quotes in section a come from the local notes dated Oct 30, 2026, except InteractionKit's GitHub title.
- The Kiroween 2026 judging criteria and their weights: https://kiroween.devpost.com/rules returned 403. The five criteria named in the task were not checked against the rules.
- uscode.house.gov text for 42 U.S.C. 300gg-115, 29 U.S.C. 1185i and 26 U.S.C. 9820: section URLs returned HTTP 404. The GPO 2024 Edition was used instead. Whether any later amendment changed these sections after the 2024 Edition was not checked.
- NAIC complaint pages (https://content.naic.org/consumer/how-to-file-complaint, https://content.naic.org/state-insurance-departments, https://content.naic.org/article/how-do-i-file-complaint-against-my-insurance-company): HTTP 403. A search result for the first one reads "Start by contacting the department of insurance in your state to submit a formal complaint." This is a search snippet, not a fetched page.
- GAO-22-104597 PDF and highlights PDF: HTTP 403. Only the product page was read.
- The NSDUH HTML report and the SAMHSA press release of July 2026: HTTP 403. The PDF was read.
- The exact publication date of the OIG report "Availability of Surveyed Behavioral Health Providers to Treat New Patients Enrolled in Medicare and Medicaid": the fetched page text shows no date.
- CMS Medicare Advantage enrollment for 2026: the monthly summary report was not opened. A non-official site quotes 36.02 million for October 2026; not used.
- NPPES Registry search and API pages are script apps and gave no readable text. API limits seen only in search results (200 results per request, skip up to 1,000) are not used as facts.
- Medicare Care Compare tool pages and FindTreatment.gov gave no readable text.
- Psychology Today's insurance filter.
- Any official figure for time, money or risk saved by one directory check. None found. The Health Affairs 2020 study by Busch and Kyanko (https://pubmed.ncbi.nlm.nih.gov/32479225/) links directory errors to surprise bills, but it is academic, not official, and was seen only as a search result.
- Note on this session: one Playwright navigation wrote two files under the gitignored `.taste-skill/playwright/` folder (`page-2026-12-03T17-51-46-774Z.yml` and `console-2026-12-03T17-51-44-784Z.log`). They were left in place, not deleted.
