/**
 * Fictional stand-in used before J Cutta was wired up.
 * To preview it, replace the CONFIG object in index.html with this one.
 * songUrl "" means the page synthesizes a looping beat (no audio file).
 * photos [] and cover "" means the page draws placeholder art.
 * An empty social string is hidden.
 */
const PLACEHOLDER_CONFIG = {
  artist: {
    name: "Kix River",
    songTitle: "Neon Mercy",
    blurb: "Demo mix · synthesized beat",
    style: "After hours",
    city: "Nowhere, USA",
    release: "Placeholder single",
    songUrl: "",
    loop: true,
    cover: "",
    photos: [],
  },
  socials: {
    instagram: "",
    x: "",
    tiktok: "",
    youtube: "",
    spotify: "",
    appleMusic: "",
    soundcloud: "",
    facebook: "",
    website: "",
  },
  theme: {
    cream: "#f6e8c3",
    ink: "#1a1020",
    gold: "#f5c525",
    pink: "#e62078",
    teal: "#14b8a6",
    backgroundImage: "",
    audioReactive: true,
  },
  sfx: { gasUrl: "", trashUrl: "" },
  votes: {
    provider: "abacus",
    namespace: "kix-river-neon-mercy",
    cooldownMs: 1000,
    oneVotePerDevice: false,
    pollMs: 3000,
    certifyMinVotes: 10,
    certifyGasShare: 0.6,
    abacusBase: "https://abacus.jasoncameron.dev",
    firebaseDatabaseUrl: "",
    supabaseUrl: "",
    supabaseAnonKey: "",
  },
  share: {
    text: 'Is {artist} — "{song}" GAS or TRASH? Vote on TrunkBang Sessions. {url}',
    shortUrl: "",
  },
  brand: {
    series: "TrunkBang Sessions",
    show: "Gas or Trash",
    host: "Jovaun Rell Jemison",
    logo: "assets/chrome-stamp/trunkbang-llc-logo.png",
    tapBanner: "assets/brand/banner-tap-fire-ice.jpg",
    iconGas: "assets/brand/icon-gas.webp",
    iconTrash: "assets/brand/icon-trash.webp",
    trunk: "assets/brand/mark-trunk.png",
    certificate: "assets/brand/certificate.jpg",
  },
};
