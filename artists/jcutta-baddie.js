/* One file per artist. Copy this, change the id, and open ?artist=your-id
   (add a script tag for the new file, or let the page load artists/<id>.js). */
window.GOT_ARTISTS = window.GOT_ARTISTS || {};
window.GOT_ARTISTS["jcutta-baddie"] = {
  id: "jcutta-baddie",
  // Abacus tally. Fresh key so the 5 test GAS votes on "jcutta-baddie" are left behind.
  voteKey: "got-jcutta-baddie",
  name: "J Cutta",
  songTitle: "Baddie",
  blurb: "A high-energy ATL record",
  style: "New Wave",
  city: "Atlanta",
  release: "Drops Dec 11, 2026",
  songUrl: "assets/baddie-master.mp3",
  loop: true,
  cover: "assets/baddie-cover.jpg",
  photos: [],
  socials: {
    instagram: "https://instagram.com/datsjcutta",
    x: "",
    tiktok: "",
    youtube: "",
    spotify: "",
    appleMusic: "",
    soundcloud: "",
    facebook: "",
    website: "",
  },
  // 5 cassette (default). 1 chevrons, 2 vinyl, 3 neon stage, 4 trunk glow. ?v= overrides this.
  variation: 5,
  shareText: 'Is {artist} — "{song}" GAS or TRASH? High-energy ATL, out Dec 11. Vote on TrunkBang Sessions. {url}',
  shortUrl: "https://contactmrjemison-dotcom.github.io/gas-or-trash/jcutta",
};
