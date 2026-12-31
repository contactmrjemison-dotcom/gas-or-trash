/* TrunkBang Sessions / Gas or Trash — official locked-in rates and verified links.
   Stripe Payment Link URLs. Empty strings hide that pay button. */
window.GOT_SITE = {
  stripeSubmit10: "https://buy.stripe.com/cNifZhdozaUWeFS5mb4ow09",
  stripeFlyer25: "https://buy.stripe.com/5kQ9ATacnfbcbtG5mb4ow0a",
  stripeClip50: "https://buy.stripe.com/bJe9AT5W77IK2Xa6qf4ow0b",
  stripeRemix75: "https://buy.stripe.com/aFa00jdozaUW8hu3e34ow0c",
  stripeFan199: "https://buy.stripe.com/4gM14nacn7IKfJWdSH4ow0d",
  MERCH_URL: "https://trunkbang-sessions-shop.fourthwall.com",
  PHONE: "+14402539534",
  phoneDisplay: "(440) 253-9534",
  VIDEO_CALL_URL: "https://meet.jit.si/GasOrTrashLive",
  email: "trunkbangsessions@gmail.com",
  emailAlt: "contacttrunkbang@gmail.com",
  facebook: "https://facebook.com/Trunkbangsessions",
  instagram: "https://instagram.com/trunkbangsessions",
  instagramHandle: "@trunkbangsessions",
  youtube: "https://www.youtube.com/@Trunkbang",
  hyperfollow: "https://is.gd/bump2bang",
  sponsors: [
    { name: "DistroKid" },
    { name: "All-Star Appliance LLC" },
    { name: "J-Fadez The Barber" },
    { name: "TRUNKBANG LLC" },
    { name: "Your brand here — become a sponsor", link: "mailto:trunkbangsessions@gmail.com?subject=Gas%20or%20Trash%20Sponsorship" }
  ],
  host: "Jovaun Rell Jemison",
  dj: "DJ Gang An Nem",
  show: "Gas or Trash",
  series: "TrunkBang Sessions",
  videos: {
    bump2bang: "https://youtu.be/MzWlWjWPUPI",
    candyRain: "https://youtu.be/rbLwV2PDV24",
    throw: "https://youtu.be/yl6yhHLNgzA",
    baddie: "https://youtu.be/7EqSYEA7oR4",
    hywi: "https://youtu.be/d_r9FKDNMq0",
    moneyInTheWay: "https://youtu.be/fdqj12VwLvM"
  },
  prices: {
    skipTheLine: "10",
    promoPictures: "25",
    videoSnippets: "50",
    remixes: "75",
    unlimitedPass: "1.99",
    megaVote: "1.99",
    tip: "1.99",
    claimPage: "0.99"
  }
};

window.GOT_SITE.stripeFor = function (key) {
  var map = {
    skipTheLine: "stripeSubmit10",
    promoPictures: "stripeFlyer25",
    videoSnippets: "stripeClip50",
    remixes: "stripeRemix75",
    unlimitedPass: "stripeFan199",
    megaVote: "stripeFan199",
    tip: "stripeFan199",
    stripeSubmit10: "stripeSubmit10",
    stripeFlyer25: "stripeFlyer25",
    stripeClip50: "stripeClip50",
    stripeRemix75: "stripeRemix75",
    stripeFan199: "stripeFan199"
  };
  var field = map[key] || key;
  return String(window.GOT_SITE[field] || "").trim();
};
