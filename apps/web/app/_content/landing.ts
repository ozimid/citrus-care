export const landingContent = {
  hero: {
    eyebrow: "A little help for everything you grow",
    title: "Plant care,",
    titleAccent: "one photo at a time.",
    // Problem-first, plain words (friend feedback 2026-07-16: "write it like
    // for dummies — otherwise it's not clear").
    description:
      "Yellowing leaves? A plant that’s looking a little tired? Take a photo to explore likely causes, find your next care step, and follow its progress. All on your phone.",
    primaryCta: { label: "Download for Android", href: "#get-the-app" },
  },
  stats: [
    { value: "On-device", label: "Your photos stay with you" },
    { value: "No account", label: "Just you and your plants" },
    // #6 (2026-08-31): the category's loudest documented complaint is
    // subscription traps — name the difference where it scans.
    { value: "No subscription", label: "Free. No trial. No auto-charge." },
  ],
  workflow: [
    {
      title: "Add your plant",
      description:
        "Tap Add plant, give it a name, and save it. Photos and notes for that plant stay together.",
    },
    {
      title: "Take a clear photo",
      description:
        "Tap Assess, check the plant name, and photograph the affected area in good light. Tap Analyze to see possible causes and care suggestions.",
    },
    {
      title: "Check back in",
      description:
        "AI can be wrong, so compare the suggestions with what you see. Tap Remind me, then assess the same plant again to compare photos over time.",
    },
  ],
  careModes: [
    {
      icon: "leaf",
      title: "Diagnosis that knows your plant",
      description:
        "Causes come back ranked using your plant's own record — when you watered, recent heat and rain, its species — not generic guesses.",
    },
    {
      icon: "scissors",
      title: "Where to prune",
      description:
        "Photograph the plant and get likely cut areas marked on your photo, over pruning rules sourced from university extension services — with the right season window for your hemisphere.",
    },
    {
      icon: "shield",
      title: "Frost, heat and quarantine alerts",
      description:
        "The night before a frost or heat spike, a notification names which plants to bring in or shade. Citrus in an HLB quarantine ZIP gets flagged too.",
    },
    {
      icon: "history",
      title: "Watering, reminders and a Today view",
      description:
        "Each plant gets a forecast-adjusted watering rhythm, smart re-check reminders, and one Today card saying what actually needs doing.",
    },
    // F39 (2026-09-19): the whole-garden pass. There is no OCR — a stake
    // number is typed or picked, a bound QR code is scanned. Keep-awake
    // through a long run is unproven on device, so the copy promises a
    // queue you come back to, never an unattended run.
    {
      icon: "footprints",
      title: "Garden walk",
      description:
        "Shoot every tree or import a whole roll at once, then say which plant each photo belongs to — scan a code you bound to the tree, or pick it by its number. The queue waits until you ask for the analysis.",
    },
  ],
  focusAreas: [
    "Citrus trees",
    "Flowering ornamentals",
    "Indoor plants",
    "Vegetable beds",
    "Cut recovery",
    "Repeat assessments",
  ],
  proof: [
    "A photo history for each plant, from the first concern to the next check-in",
    "Care suggestions informed by your plant’s own record",
    "Questions, watering, and reminders in one place",
  ],
  getApp: {
    title: "Get the app",
    description:
      "Citrus Care is a free Android app. There is no sign-up and no server — your plants, photos, and history live only on your phone.",
    download: {
      label: "Download the APK",
      // Evergreen: releases/latest always points at the newest GitHub Release,
      // so publishing a new release updates this link with no code change.
      href: "https://github.com/ozimid/citrus-care/releases/latest/download/citrus-care.apk",
      // Friend feedback 2026-07-16: "no Play Store? scary to install" — name
      // the warning honestly and let skeptics verify the code themselves.
      note: "Direct download from GitHub. Android may ask you to allow installation from your browser.",
      update: "Already installed? Open the APK and tap Update. Do not uninstall. For future updates, go to Profile and tap Check for updates.",
      source: {
        label: "Explore the source code on GitHub",
        href: "https://github.com/ozimid/citrus-care",
      },
    },
    requirements: [
      "Choose one AI model. The app checks your phone before the download.",
      "LFM2.5-VL-450M: 654 MB download, 900 MB free space needed.",
      "Gemma 4 E2B: 4.4 GB download, 6 GB free space needed.",
    ],
    installSteps: [
      "Download the APK from the button above.",
      "Open the file and tap Install for a new installation or Update for an existing one.",
      "For your first assessment, choose a model in Citrus Care and download it over Wi-Fi.",
    ],
  },
  privacy: {
    title: "Your plants. Your photos. Your business.",
    body:
      "Your photos and plant records stay on your phone. The AI works there too, with no account or cloud uploads. There’s no automatic sync, so export a backup to keep a copy of your garden. Setup downloads the AI model; optional weather lookups use your plant’s location.",
  },
  support: {
    title: "Support the app",
    body: "Citrus Care is free and always on-device. If it helps your garden, you can buy me a coffee.",
    cta: { label: "Buy me a coffee ☕", href: "https://buymeacoffee.com/citruscare" },
    feedback: {
      prompt: "Found a bug or want a feature?",
      label: "Email feedback@citruscare.net",
      href: "mailto:feedback@citruscare.net?subject=Citrus%20Care%20feedback",
    },
  },
} as const;

export type LandingContent = typeof landingContent;
